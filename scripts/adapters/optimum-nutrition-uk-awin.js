const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync, rmdirSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { TextDecoder } = require('node:util');
const { gunzipSync } = require('node:zlib');
const { parse } = require('csv-parse/sync');
const { readBoundedFeedBody } = require('../lib/bounded-feed-body');

const ADVERTISER_ID = '19863';
const FEED_ID = '118097';
const MAX_BYTES = 5_000_000;
const REQUIRED_COLUMNS = [
  'merchant_id', 'data_feed_id', 'currency', 'merchant_product_id', 'aw_product_id',
  'search_price', 'stock_status', 'stock_quantity', 'in_stock', 'last_updated', 'delivery_cost',
];

function requireFact(condition, code) {
  if (!condition) throw new Error(code);
}

function parseFeedUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('AWIN_FEED_URL_INVALID');
  }
  requireFact(url.origin === 'https://productdata.awin.com' && !url.username && !url.password && !url.hash
    && /^\/datafeed\/download\/apikey\/[^/]+\//.test(url.pathname), 'AWIN_FEED_URL_INVALID');
  const feed = [...url.pathname.matchAll(/\/fid\/([^/]+)/g)];
  requireFact(feed.length === 1 && feed[0][1] === FEED_ID, 'AWIN_FEED_URL_SCOPE_INVALID');
  return url;
}

function exportFormat(bytes) {
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return 'GZIP';
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4) return 'ZIP';
  return 'CSV';
}

function extractSingleCsv(bytes) {
  const directory = mkdtempSync(join(tmpdir(), 'sc-optimum-awin-'));
  const archive = join(directory, 'feed.zip');
  try {
    writeFileSync(archive, bytes, { mode: 0o600 });
    const windows = process.platform === 'win32';
    const command = windows ? 'tar.exe' : 'unzip';
    const listed = spawnSync(command, [windows ? '-tf' : '-Z1', archive], {
      encoding: 'utf8', maxBuffer: 8192, timeout: 10_000, windowsHide: true,
    });
    const names = listed.stdout?.trimEnd().split(/\r?\n/) || [];
    requireFact(listed.status === 0 && names.length === 1 && /^[a-z0-9][a-z0-9_. -]*\.csv$/i.test(names[0]),
      'AWIN_FEED_ZIP_MEMBER_INVALID');
    const result = spawnSync(command, [windows ? '-xOf' : '-p', archive, names[0]], {
      maxBuffer: MAX_BYTES, timeout: 10_000, windowsHide: true,
    });
    requireFact(result.status === 0 && result.stdout.length > 0 && result.stdout.length <= MAX_BYTES,
      'AWIN_FEED_ZIP_CONTENT_INVALID');
    return result.stdout;
  } finally {
    rmSync(archive, { force: true });
    rmdirSync(directory);
  }
}

function inspectAwinExport(bytes) {
  const format = exportFormat(bytes);
  let rows;
  try {
    let content = bytes;
    if (format === 'GZIP') content = gunzipSync(bytes, { maxOutputLength: MAX_BYTES });
    if (format === 'ZIP') content = extractSingleCsv(bytes);
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(content);
    const header = decoded.split(/\r?\n/, 1)[0];
    const delimiter = [',', ';', '|', '\t'].find(separator => {
      const names = new Set(header.split(separator).map(name => name.replace(/^"|"$/g, '')));
      return REQUIRED_COLUMNS.every(column => names.has(column));
    });
    requireFact(delimiter, 'AWIN_FEED_COLUMNS_INVALID');
    rows = parse(decoded, {
      delimiter, bom: true, skip_empty_lines: true,
      columns(columns) {
        requireFact(new Set(columns).size === columns.length && REQUIRED_COLUMNS.every(column => columns.includes(column)),
          'AWIN_FEED_COLUMNS_INVALID');
        return columns;
      },
    });
  } catch (error) {
    if (/^AWIN_FEED_(COLUMNS_INVALID|ZIP_MEMBER_INVALID|ZIP_CONTENT_INVALID)$/.test(error.message)) throw error;
    throw new Error('AWIN_FEED_' + format + '_ENCODING_OR_FORMAT_INVALID');
  }
  requireFact(rows.length > 0, 'AWIN_FEED_EMPTY');
  const skus = new Set();
  const awinIds = new Set();
  const counts = {
    rows: rows.length, in_stock: 0, out_of_stock: 0, stock_boolean_conflicts: 0,
    zero_price: 0, missing_delivery: 0, missing_row_update_time: 0,
  };
  for (const row of rows) {
    requireFact(row.merchant_id === ADVERTISER_ID && row.data_feed_id === FEED_ID && row.currency === 'GBP',
      'AWIN_FEED_SCOPE_INVALID');
    requireFact(/^\d+$/.test(row.merchant_product_id) && /^\d+$/.test(row.aw_product_id)
      && !skus.has(row.merchant_product_id) && !awinIds.has(row.aw_product_id), 'AWIN_FEED_IDENTITY_INVALID');
    requireFact(/^\d+(?:\.\d{1,2})?$/.test(row.search_price) && Number.isFinite(Number(row.search_price)),
      'AWIN_FEED_PRICE_INVALID');
    const available = row.stock_status === 'in stock';
    requireFact((available || row.stock_status === 'out of stock') && /^\d+$/.test(row.stock_quantity)
      && (Number(row.stock_quantity) > 0) === available, 'AWIN_FEED_STOCK_CONFLICT');
    skus.add(row.merchant_product_id);
    awinIds.add(row.aw_product_id);
    counts[available ? 'in_stock' : 'out_of_stock'] += 1;
    counts.stock_boolean_conflicts += Number((row.in_stock === '1') !== available);
    counts.zero_price += Number(Number(row.search_price) === 0);
    counts.missing_delivery += Number(row.delivery_cost.trim() === '');
    counts.missing_row_update_time += Number(row.last_updated.trim() === '');
  }
  return counts;
}

async function qualifyAwinFeed(value, { fetchImpl = fetch } = {}) {
  const endpoint = parseFeedUrl(value);
  let response;
  try {
    response = await fetchImpl(endpoint, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(45_000),
      headers: { accept: 'text/csv, application/octet-stream, application/gzip, application/zip' },
    });
  } catch {
    throw new Error('AWIN_FEED_TRANSPORT_FAILED');
  }
  if (response.status !== 200 || response.redirected) {
    await response.body?.cancel().catch(() => {});
    throw new Error(response.redirected ? 'AWIN_FEED_REDIRECT' : 'AWIN_FEED_HTTP_' + response.status);
  }
  const body = await readBoundedFeedBody(response, MAX_BYTES, {
    sizeError: 'AWIN_FEED_SIZE_INVALID', bodyError: 'AWIN_FEED_BODY_INVALID',
  }).catch(() => { throw new Error('AWIN_FEED_BODY_INVALID'); });
  const lastModified = Date.parse(response.headers.get('last-modified'));
  return {
    result: 'PASS', advertiser_id: ADVERTISER_ID, feed_id: FEED_ID, currency: 'GBP',
    observed_at: new Date().toISOString(),
    export_format: exportFormat(body),
    http_last_modified: Number.isFinite(lastModified) ? new Date(lastModified).toISOString() : null,
    ...inspectAwinExport(body), database_writes: 0,
  };
}

if (require.main === module) {
  qualifyAwinFeed(process.env.OPTIMUM_NUTRITION_AWIN_FEED_URL)
    .then(report => console.log(JSON.stringify(report)))
    .catch(error => {
      const safeCode = /^AWIN_FEED_[A-Z0-9_]+$/.test(error.message) ? error.message : 'AWIN_FEED_QUALIFICATION_FAILED';
      console.error(safeCode);
      process.exitCode = 1;
    });
}

module.exports = { inspectAwinExport, qualifyAwinFeed };
