async function readBoundedFeedBody(response, maximumBytes, { sizeError, bodyError }) {
  const length = response.headers.get("content-length");
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes <= 0
    || (length !== null && (!/^\d+$/.test(length) || Number(length) <= 0 || Number(length) > maximumBytes))) {
    await response.body?.cancel().catch(() => {});
    throw new Error(sizeError);
  }
  if (typeof response.body?.getReader !== "function") throw new Error(bodyError);

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new Error(bodyError);
      size += value.byteLength;
      if (size > maximumBytes) throw new Error(sizeError);
      chunks.push(Buffer.from(value));
    }
    if (size === 0) throw new Error(sizeError);
    return Buffer.concat(chunks, size);
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

module.exports = { readBoundedFeedBody };
