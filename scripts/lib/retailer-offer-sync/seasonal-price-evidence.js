const { compareTimestamps, timestampEpochNanoseconds } = require("../canonical-timestamp");
const { migrationBinding } = require("../environment-migrations");
const { fingerprint } = require("./artifacts");
const { qualifySeasonalPricePair, qualifySeasonalPriceQuote } = require("./classifier");

// Match the existing two-capture validator's 15-minute source window.
const CONFIRMED_PRICE_WINDOW_NS = 15n * 60n * 1_000_000_000n;
const RECEIPT_ANCHOR_MIGRATION = "20261214190000_enable_receipt_backed_seasonal_anchors";
const RECEIPT_QUERY_LIMIT = 100;

// Anchor the current exact offer first. An offer ID can outlive a mapping or
// variant change, so an older regular price must belong to the anchored series.
const SEASONAL_PRICE_HISTORY = `
  select o.id::text as offer_id, current.identity_series_id::text,
    current.id::text as current_history_id, current.evidence_status as current_history_status,
    regular.id::text as regular_history_id,
    to_char(regular.checked_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as regular_checked_at
  from jsonb_to_recordset($1::jsonb) as requested(
    offer_id bigint, retailer_product_id bigint, external_product_id text, external_variant_id text,
    last_checked_at timestamptz, shipping_cost numeric, regular_pence bigint, discount_pence bigint, kind text
  )
  join public.offers o on o.id = requested.offer_id and o.retailer_id = $2
    and o.retailer_product_id = requested.retailer_product_id and o.in_stock
    and o.last_checked_at = requested.last_checked_at and o.last_checked_at < $3::timestamptz
    and o.shipping_cost = requested.shipping_cost and o.total_price = o.price + o.shipping_cost
    and 100 * o.price = case requested.kind when 'discount' then requested.regular_pence
      when 'return-to-regular' then requested.discount_pence end
  join public.retailer_products m on m.id = o.retailer_product_id and m.retailer_id = o.retailer_id
    and m.product_id = o.product_id and m.product_variant_id = o.product_variant_id
    and m.external_product_id = requested.external_product_id and m.external_variant_id = requested.external_variant_id
  join lateral (
    select h.id, h.identity_series_id, h.checked_at, h.source_importer, h.source_run_id, h.evidence_status,
      count(*) over (partition by h.checked_at) as matching_anchors
    from public.price_history h
    where h.offer_id = o.id and h.identity_series_id is not null
      and (case when $4::boolean then h.checked_at < o.last_checked_at and h.evidence_status = 'proven'
        and h.checked_at >= date_trunc('day', o.last_checked_at at time zone 'UTC') at time zone 'UTC'
        else h.checked_at = o.last_checked_at end)
      and h.currency = 'GBP' and h.in_stock
      and ((h.evidence_status = 'proven' and h.anomaly_flags in ('{}'::text[], array['PUBLICATION_BLOCKED']::text[]))
        or (requested.kind = 'return-to-regular' and requested.discount_pence * 2 = requested.regular_pence
          and o.shipping_cost = 0 and h.observation_kind = 'delivered_price_changed'
          and h.evidence_status = 'quarantined'
          and h.anomaly_flags in (array['LARGE_PERCENT_CHANGE']::text[], array['LARGE_PERCENT_CHANGE','PUBLICATION_BLOCKED']::text[])))
      and h.price = o.price and h.shipping_cost = o.shipping_cost and h.total_price = o.total_price
    order by h.checked_at desc, h.id desc limit 1
  ) current on current.matching_anchors = 1
  join lateral (
    select h.id, h.checked_at
    from public.price_history h
    where h.identity_series_id = current.identity_series_id and h.offer_id = o.id
      and h.evidence_status = 'proven' and h.currency = 'GBP' and h.in_stock
      and h.anomaly_flags in ('{}'::text[], array['PUBLICATION_BLOCKED']::text[])
      and h.price = requested.regular_pence / 100.0 and h.shipping_cost = o.shipping_cost
      and h.total_price = h.price + h.shipping_cost
      and h.checked_at >= current.checked_at - interval '90 days'
      and (case requested.kind when 'discount' then h.id = current.id
        else h.checked_at < current.checked_at
          and (h.source_importer, h.source_run_id) <> (current.source_importer, current.source_run_id) end)
      -- The recorder flags an exact half-price delivered cost. In that case
      -- require its immediate prior observation to be the proven regular price.
      and (current.evidence_status = 'proven' or h.id = (
        select previous.id from public.price_history previous
        where previous.identity_series_id = current.identity_series_id and previous.offer_id = o.id
          and (previous.checked_at, previous.id) < (current.checked_at, current.id)
        order by previous.checked_at desc, previous.id desc limit 1
      ))
    order by h.checked_at desc, h.id desc limit 1
  ) regular on true
  order by o.id`;

function captureWindow(captures, now) {
  const { order, leftCanonical, rightCanonical } = compareTimestamps(captures.first_at, captures.second_at, "seasonal captures");
  const checkedAt = timestampEpochNanoseconds(now, "seasonal evidence clock");
  const expiresAt = timestampEpochNanoseconds(leftCanonical) + CONFIRMED_PRICE_WINDOW_NS;
  if (order !== -1 || checkedAt >= expiresAt || timestampEpochNanoseconds(rightCanonical) > checkedAt) return null;
  if (![captures.first_source_fingerprint, captures.second_source_fingerprint].every(value => /^[a-f0-9]{64}$/.test(value || ""))) return null;
  return { captures: { ...captures, first_at: leftCanonical, second_at: rightCanonical },
    expires_at: new Date(Number(expiresAt / 1_000_000n)).toISOString() };
}

async function confirmReceiptAnchors(client, retailerId, older) {
  const confirmed = [];
  for (let start = 0; start < older.length; start += RECEIPT_QUERY_LIMIT) {
    const page = older.slice(start, start + RECEIPT_QUERY_LIMIT);
    const candidates = page.map(row => ({ offer_id: row.offer_id, history_id: row.current_history_id }));
    const { rows: [response] } = await client.query("select public.validate_retailer_offer_sync_batch_read_only($1::jsonb) result", [
      JSON.stringify({ kind: "seasonal-receipt-continuity-v1", retailer_id: String(retailerId), candidates }),
    ]);
    const anchors = response?.result?.anchors;
    if (response?.result?.kind !== "seasonal-receipt-continuity-v1" || !Array.isArray(anchors)) {
      throw new Error("Invalid seasonal receipt continuity response");
    }
    const byOffer = new Map(anchors.map(row => [row.offer_id, row]));
    const matched = page.flatMap(row => {
      const anchor = byOffer.get(row.offer_id);
      return anchor?.history_id === row.current_history_id && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(anchor.receipt_id)
        ? [{ ...row, receipt_id: anchor.receipt_id }] : [];
    });
    if (matched.length !== anchors.length) throw new Error("Seasonal receipt continuity scope mismatch");
    confirmed.push(...matched);
  }
  return confirmed;
}

async function readSeasonalPriceAnchors(client, retailerId, targets, witnesses, firstAt, allowReceipts = false) {
  if (!witnesses.length) return [];
  const byOffer = new Map(targets.map(target => [target.offer_id, target]));
  const requested = witnesses.map(witness => {
    const target = byOffer.get(witness.offer_id);
    const { retailer_product_id, external_product_id, external_variant_id, last_checked_at, shipping_cost } = target;
    return { ...witness, retailer_product_id, external_product_id, external_variant_id, last_checked_at, shipping_cost };
  });
  const { rows } = await client.query(SEASONAL_PRICE_HISTORY, [JSON.stringify(requested), retailerId, firstAt, false]);
  if (allowReceipts && rows.length < requested.length) {
    const anchored = new Set(rows.map(row => row.offer_id));
    const remaining = requested.filter(row => !anchored.has(row.offer_id));
    const { rows: older } = await client.query(SEASONAL_PRICE_HISTORY, [JSON.stringify(remaining), retailerId, firstAt, true]);
    rows.push(...await confirmReceiptAnchors(client, retailerId, older));
  }
  const byWitness = new Map(requested.map(row => [row.offer_id, row]));
  return rows.map(history => ({ retailer_id: String(retailerId), ...byWitness.get(history.offer_id), ...history }));
}

function sealQualifiedAnchors(anchors, witnesses, window) {
  const byOffer = new Map(witnesses.map(witness => [witness.offer_id, witness]));
  return anchors.filter(anchor => {
    const witness = byOffer.get(anchor.offer_id);
    return witness && witness.quote_sha256 === anchor.quote_sha256 && witness.kind === anchor.kind
      && witness.regular_pence === anchor.regular_pence && witness.discount_pence === anchor.discount_pence;
  }).map(anchor => {
    const observation = { ...anchor, ...window };
    return { ...observation, evidence_sha256: fingerprint(observation) };
  });
}

function bindSeasonalPriceEvidence(anchors, witnesses, captures, now = new Date()) {
  const window = captureWindow(captures, now);
  return window ? sealQualifiedAnchors(anchors, witnesses, window) : [];
}

async function readSeasonalPriceEvidence(client, retailerId, targets, witnesses, captures, now = new Date(), allowReceipts = false) {
  if (!witnesses.length) return [];
  const window = captureWindow(captures, now);
  if (!window) return [];
  const anchors = await readSeasonalPriceAnchors(client, retailerId, targets, witnesses, window.captures.first_at, allowReceipts);
  return sealQualifiedAnchors(anchors, witnesses, window);
}

async function prepareSeasonalPriceConfirmation({
  snapshot, rows, readQuotes, readHistory, retailerId, needsConfirmation, nativeIdentity = false,
  allowReceipts = migrationBinding("PRODUCTION").versions.includes(RECEIPT_ANCHOR_MIGRATION),
}) {
  if (!rows.length) return null;
  const firstQuotes = new Map((await readQuotes(snapshot, rows)).map(quote => [quote.external_variant_id, quote]));
  const targets = rows.flatMap(({ target, source }) => {
    const quote = firstQuotes.get(target.external_variant_id);
    if (!quote || Number(source.price) !== Number(quote.price)) return [];
    return [nativeIdentity ? { ...target, source_identity_sha256: quote.identity_sha256 } : target];
  });
  const provisional = targets.map(target => qualifySeasonalPriceQuote(target, firstQuotes.get(target.external_variant_id))).filter(Boolean);
  if (!provisional.length) return null;
  const classified = new Set(provisional.map(candidate => candidate.offer_id));
  const eligible = targets.filter(row => classified.has(String(row.offer_id)));
  const anchors = needsConfirmation ? null : await readHistory(client =>
    readSeasonalPriceAnchors(client, retailerId, eligible, provisional, snapshot.captured_at, allowReceipts));
  return { snapshot, rows, targets: eligible, firstQuotes, anchors, readQuotes, readHistory, retailerId, allowReceipts };
}

async function confirmSeasonalPrices(prepared, secondSnapshot, secondSourceVariants) {
  if (!prepared) return { witnesses: [], evidence: [] };
  const { snapshot, rows, targets, firstQuotes, anchors, readQuotes, readHistory, retailerId, allowReceipts } = prepared;
  const anchorIds = new Set((anchors || []).map(anchor => anchor.offer_id));
  const eligible = anchors ? targets.filter(target => anchorIds.has(String(target.offer_id))) : targets;
  if (!eligible.length) return { witnesses: [], evidence: [] };
  const offerIds = new Set(eligible.map(target => String(target.offer_id)));
  const byVariant = new Map(secondSourceVariants.map(row => [String(row.external_variant_id),row]));
  const secondRows = rows.filter(row => offerIds.has(String(row.offer_id)) && byVariant.has(row.target.external_variant_id))
    .map(row => ({ target:row.target,source:byVariant.get(row.target.external_variant_id) }));
  const secondQuotes = new Map((await readQuotes(secondSnapshot, secondRows)).map(quote => [quote.external_variant_id, quote]));
  const witnesses = eligible.map(target =>
    qualifySeasonalPricePair(target, firstQuotes.get(target.external_variant_id), secondQuotes.get(target.external_variant_id))).filter(Boolean);
  const captures = {
    first_at: snapshot.captured_at, second_at: secondSnapshot.captured_at,
    first_source_fingerprint: snapshot.semantic_source_fingerprint, second_source_fingerprint: secondSnapshot.semantic_source_fingerprint,
  };
  const evidence = anchors ? bindSeasonalPriceEvidence(anchors, witnesses, captures)
    : witnesses.length ? await readHistory(client => readSeasonalPriceEvidence(client, retailerId, eligible, witnesses, captures, undefined, allowReceipts)) : [];
  return { witnesses, evidence };
}

module.exports = { bindSeasonalPriceEvidence, confirmSeasonalPrices, prepareSeasonalPriceConfirmation, readSeasonalPriceAnchors, readSeasonalPriceEvidence };
