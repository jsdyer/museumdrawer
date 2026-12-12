export const API = 'https://api.checklistbank.org/dataset/';
const idPattern = /^[A-Za-z0-9_-]+$/;
const word = value => typeof value === 'string' ? value.trim() : '';

export function searchURL(query, mode, size, offset = 0, release = '3LR') {
  const q = word(query).replace(/\s+/g, ' ');
  if (q.length < 2 || q.length > 100 || !['common', 'exact', 'related'].includes(mode)
      || !Number.isInteger(size) || size < 1 || size > 25
      || !Number.isInteger(offset) || offset < 0
      || (release !== '3LR' && !(Number.isSafeInteger(release) && release > 0))) {
    throw Error('Invalid search');
  }
  const content = mode === 'common' ? 'VERNACULAR_NAME' : 'SCIENTIFIC_NAME';
  const type = mode === 'exact' ? 'EXACT' : 'STANDARD';
  return API + release + '/nameusage/search?' + new URLSearchParams({q, content, type, limit:size, offset});
}

function nameRecord(usage) {
  if (!idPattern.test(word(usage?.id)) || !word(usage?.name?.scientificName) || !word(usage?.status)) {
    throw Error('Invalid name record');
  }
  return {id:usage.id, name:usage.name.scientificName, author:word(usage.name.authorship),
    rank:word(usage.name.rank), status:usage.status};
}

export function record(hit) {
  const usage = hit?.usage;
  const main = nameRecord(usage);
  const release = usage.datasetKey;
  if (!Number.isSafeInteger(release) || release < 1) throw Error('Missing release');
  const classification = Array.isArray(hit.classification) ? hit.classification : [];
  const ranks = ['kingdom','phylum','class','order','family'];
  const path = classification.filter(i => ranks.includes(i?.rank) && word(i?.name));
  const kingdom = path.find(i => i.rank === 'kingdom')?.name;
  const vernacular = Array.isArray(hit.vernacularNames) ? hit.vernacularNames : [];
  const common = vernacular.filter(i => word(i?.name)).map(i => ({name:i.name, language:word(i.language)}));
  return {...main, release, kingdom, common, path,
    source:Number.isSafeInteger(hit.sectorDatasetKey) ? hit.sectorDatasetKey : null,
    accepted:usage.accepted ? nameRecord(usage.accepted) : null};
}

export function page(data, expectedOffset, size, release) {
  const rows = data?.total === 0 && data.empty === true ? [] : data?.result;
  if (!Number.isSafeInteger(data?.total) || data.total < 0 || data.offset !== expectedOffset
      || data.limit !== size || !Array.isArray(rows)
      || rows.length > size || data.total < rows.length + expectedOffset
      || (!rows.length && data.total)) throw Error('Invalid response');
  const results = rows.map(record);
  const key = release || results[0]?.release;
  if (results.some(i => i.release !== key)) throw Error('Inconsistent release');
  return {results, total:data.total, release:key, offset:expectedOffset, size};
}

export function localMatches(row, local) {
  if (!row.kingdom) return [];
  return local.rows.filter(([name, kingdom]) => name === row.name && kingdom === row.kingdom)
    .map(([name, kingdom, region, count]) => ({
      city:local.cities[region], count,
      href:'../#' + new URLSearchParams({name, kingdom, region, capture:local.archive})
    })).sort((a,b) => b.count-a.count || a.city.localeCompare(b.city));
}
