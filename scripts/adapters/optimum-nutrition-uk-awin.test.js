const assert = require('node:assert/strict');
const test = require('node:test');
const { gzipSync } = require('node:zlib');
const { inspectAwinExport, qualifyAwinFeed } = require('./optimum-nutrition-uk-awin');

const ENDPOINT = 'https://productdata.awin.com/datafeed/download/apikey/synthetic-key/fid/118097/';
const HEADER = 'merchant_id,data_feed_id,currency,merchant_product_id,aw_product_id,search_price,stock_status,stock_quantity,in_stock,last_updated,delivery_cost';
const AVAILABLE = '19863,118097,GBP,101,201,25.00,in stock,12,1,,';
const UNAVAILABLE = '19863,118097,GBP,102,202,0.00,out of stock,0,1,,';
const body = (...rows) => Buffer.from([HEADER, ...rows].join('\n') + '\n');

test('qualifies exact GBP identity and preserves unknown delivery and update timestamps', () => {
  const counts = inspectAwinExport(gzipSync(body(AVAILABLE, UNAVAILABLE)));
  assert.deepEqual(counts, { rows: 2, in_stock: 1, out_of_stock: 1, stock_boolean_conflicts: 1,
    zero_price: 1, missing_delivery: 2, missing_row_update_time: 2 });
});

test('reads a single CSV archive and a delimited export without changing the row contract', () => {
  const fixture = Buffer.from(
    'UEsDBBQAAAAIAAAgk132hnaMjAAAAMAAAAALAAAAZml4dHVyZS5jc3ZNjTEOwjAMRfeeggNYKC4C2pWFlRtElmNERJuWxAHl9qQFJAYP7+v5/1Ei3yio9Q4cKdmriFuAc4wSuMD4M+Y4ucyrSa9/SkJVqYlngaQT321S0py+8Mj13WsBH+yawEBJbZ7roNRZGfxTYrE8JW2w7w47QOxMf4Tz6QJoENrl9ltjasXmU4EtIEDzBlBLAQIUABQAAAAIAAAgk132hnaMjAAAAMAAAAALAAAAAAAAAAAAAAAAAAAAAABmaXh0dXJlLmNzdlBLBQYAAAAAAQABADkAAAC1AAAAAAA=',
    'base64',
  );
  const plain = inspectAwinExport(body(AVAILABLE));
  assert.deepEqual(inspectAwinExport(fixture), plain);
  assert.deepEqual(inspectAwinExport(Buffer.from(body(AVAILABLE).toString().replaceAll(',', '|'))), plain);
});

test('rejects out-of-scope rows, duplicate identifiers and conflicting stock evidence', () => {
  assert.throws(() => inspectAwinExport(body(AVAILABLE.replace('GBP', 'EUR'))), /AWIN_FEED_SCOPE_INVALID/);
  assert.throws(() => inspectAwinExport(body(AVAILABLE, AVAILABLE)), /AWIN_FEED_IDENTITY_INVALID/);
  assert.throws(() => inspectAwinExport(body(UNAVAILABLE.replace('stock,0', 'stock,4'))), /AWIN_FEED_STOCK_CONFLICT/);
});

test('aborts on a rate limit without retrying or exposing a URL', async () => {
  let attempts = 0;
  await assert.rejects(qualifyAwinFeed(ENDPOINT, { fetchImpl: async () => {
    attempts += 1;
    return new Response('limited', { status: 429 });
  } }), { message: 'AWIN_FEED_HTTP_429' });
  assert.equal(attempts, 1);
  await assert.rejects(qualifyAwinFeed(ENDPOINT, { fetchImpl: async () => {
    throw new Error('request to ' + ENDPOINT + ' failed');
  } }), { message: 'AWIN_FEED_TRANSPORT_FAILED' });
});

test('rejects unexpected origins and reports safe transport metadata only', async () => {
  await assert.rejects(qualifyAwinFeed(ENDPOINT.replace('productdata.awin.com', 'example.com')),
    { message: 'AWIN_FEED_URL_INVALID' });
  await assert.rejects(qualifyAwinFeed(ENDPOINT.replace('118097', '123456')),
    { message: 'AWIN_FEED_URL_SCOPE_INVALID' });
  const report = await qualifyAwinFeed(ENDPOINT, { fetchImpl: async (url, options) => {
    assert.equal(url.href, ENDPOINT);
    assert.equal(options.redirect, 'error');
    return new Response(body(AVAILABLE), { headers: { 'Last-Modified': 'Sat, 19 Dec 2026 04:00:00 GMT' } });
  } });
  assert.equal(report.http_last_modified, '2026-12-19T04:00:00.000Z');
  assert.equal(report.database_writes, 0);
  assert(!JSON.stringify(report).includes('synthetic-key'));
});
