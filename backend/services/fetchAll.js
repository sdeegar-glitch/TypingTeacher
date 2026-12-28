// Supabase returns at most one page of rows (1000 by default) per request and
// truncates silently. Anything that totals or lists a whole table pages
// through it with .range() instead.
//
// `buildQuery` must return a fresh query each call, with a stable order.
export async function fetchAll(buildQuery, pageSize = 1000) {
  const rows = [];
  for (;;) {
    const { data, error } = await buildQuery().range(rows.length, rows.length + pageSize - 1);
    if (error) return { data: null, error };
    // Stop on an empty page, not a short one: the server's row cap may be
    // lower than pageSize.
    if (!data?.length) return { data: rows, error: null };
    rows.push(...data);
  }
}
