// Match the Python builder's Unicode normalization and two-character buckets.
export function words(query) {
  const folded = query.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'');
  return [...new Set(folded.match(/[\p{L}\p{N}]{2,}/gu) || [])];
}
export function bucket(word, count) {
  const [a,b] = [...word];
  return (31*a.codePointAt(0)+b.codePointAt(0)) % count;
}
export function matches(meta, lists, from, to, descending) {
  const start = meta.years.find(([year])=>year >= (from || (to ? 1 : 0)))?.[1] ?? meta.size;
  const end = meta.years.find(([year])=>year > (to || Infinity))?.[1] ?? meta.size;
  const firstDated = meta.years.find(([year])=>year > 0)?.[1] ?? meta.size;
  lists.sort((a,b)=>a.length-b.length);
  let rows = lists.length ? lists[0].filter(pos=>pos>=start && pos<end)
                          : Array.from({length:end-start}, (_,i)=>i+start);
  for (const list of lists.slice(1)) {
    const valid = new Set(list);
    rows = rows.filter(pos=>valid.has(pos));
  }
  if (descending) return rows.reverse();
  const split = rows.findIndex(pos=>pos>=firstDated);
  return split>0 ? [...rows.slice(split),...rows.slice(0,split)] : rows;
}
