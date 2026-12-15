function requirePriceHistoryCount(count) {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error("Exact price history count unavailable");
  }
  return count;
}

async function readPostgrestPriceHistoryCount(client) {
  const { count, error } = await client.from("price_history")
    .select("id", { count: "exact", head: true })
    .abortSignal(AbortSignal.timeout(30_000));
  if (error) throw error;
  return requirePriceHistoryCount(count);
}

async function readPostgresPriceHistoryCount(client) {
  const { rows: [row] } = await client.query("select count(*)::text as count from public.price_history");
  const count = /^\d+$/.test(row?.count) ? Number(row.count) : NaN;
  return requirePriceHistoryCount(count);
}

module.exports = { readPostgresPriceHistoryCount, readPostgrestPriceHistoryCount };
