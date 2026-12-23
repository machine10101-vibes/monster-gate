// Exact totals and unique ordering detect truncated and shifted pages. Reject partial reads.
export async function readPages(query, key) {
  const rows = [];
  const seen = new Set();
  let total;
  do {
    const { data, count, error } = await query().order(key, { ascending: true }).range(rows.length, rows.length + 999);
    if (error || !Array.isArray(data) || !Number.isSafeInteger(count) || count < 0 ||
        (total !== undefined && total !== count) || (!data.length && count > rows.length)) {
      return { rows: [], failed: true };
    }
    total = count;
    for (const row of data) {
      const id = row?.[key];
      if (id == null || seen.has(id)) return { rows: [], failed: true };
      seen.add(id);
      rows.push(row);
    }
  } while (rows.length < total);
  return rows.length === total ? { rows, failed: false } : { rows: [], failed: true };
}
