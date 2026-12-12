import {API, searchURL, record, page, localMatches} from './model.mjs';

const $ = id => document.getElementById(id);
const format = n => n.toLocaleString('en-CA');
const date = value => new Date(value).toLocaleDateString('en-CA', {dateStyle:'medium', timeZone:'UTC'});
const cache = new Map();
let local, saved, config, current, busy = false, retryAt = 0;

function node(tag, text, cls) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function link(label, path) {
  const a = node('a',label);
  a.href = path;
  a.referrerPolicy = 'no-referrer';
  return a;
}
function inDrawer(row) {
  const box = node('aside');
  box.append(node('span','Local specimens','eyebrow'));
  if (!local) {
    box.append(node('p','Local index unavailable. Reload to retry.'));
    return box;
  }
  const matches = localMatches(row, local);
  const n = matches.reduce((sum, hit) => sum+hit.count, 0);
  box.append(node('h4',n ? format(n) + (n === 1 ? ' record' : ' records') + ' with this name' :
    row.kingdom ? 'No exact name match' : 'Kingdom missing from classification'));
  box.append(node('small','GBIF sample · ' + date(local.date)));
  if (n) {
    const list = node('ul');
    for (const {city, count, href} of matches) {
      const li = node('li');
      const a = link('', href);
      a.append(node('span',city), node('strong',format(count)+' →'));
      li.append(a);
      list.append(li);
    }
    box.append(list);
  } else {
    box.append(node('p','The drawer samples a few places and dates. Other names and records may exist.'));
  }
  return box;
}
function card(row) {
  const article = node('article');
  const body = node('div');
  body.append(node('span',[row.status,row.rank].filter(Boolean).join(' · '),'eyebrow'),
    node('h3',row.name),node('p',row.author,'author'));
  if (row.accepted) {
    const target = row.accepted;
    const note = node('p',target.status === 'accepted' ? 'Accepted name in this release ' : 'Linked name ');
    note.append(link(target.name, API+row.release+'/nameusage/'+target.id),' '+target.author);
    body.append(note);
  }
  const names = row.common.filter(i => ['eng','fra'].includes(i.language));
  for (const lang of ['eng','fra']) {
    const group = [...new Set(names.filter(i => i.language === lang).map(i => i.name))];
    if (group.length) {
      const text = node('p');
      text.append(node('strong',lang === 'eng' ? 'English ' : 'French '),group.join(' · '));
      body.append(text);
    }
  }
  const others = row.common.filter(i => !names.includes(i));
  if (others.length) {
    const details = node('details');
    details.append(node('summary','More common names ('+others.length+')'),
      node('p',others.map(i => [i.name,i.language].filter(Boolean).join(' · ')).join(', ')));
    body.append(details);
  }
  if (row.path.length) body.append(node('p',row.path.map(i=>i.name).join(' › '),'classification'));
  const links = node('div',null,'links');
  links.append(link('Name record '+row.id+' ↗',API+row.release+'/nameusage/'+row.id));
  if (row.source) links.append(link('Contributing dataset ↗',API+row.source));
  links.append(link('Find in nature library →','../library/#species='+encodeURIComponent(row.name)));
  if (row.accepted) links.append(link('Look up '+row.accepted.name+' →','#'+new URLSearchParams({q:row.accepted.name})));
  body.append(links);
  article.append(body,inDrawer(row));
  return article;
}
function controls() {
  $('search').disabled = busy || !config;
  $('query').readOnly = busy;
  $('mode').disabled = busy;
  for (const button of $('examples').querySelectorAll('button')) {
    button.disabled = busy;
    button.setAttribute('aria-pressed', String(Boolean(current?.sample && button.textContent === current.query)));
  }
  if (!current) return;
  const {total,offset,size,results} = current;
  $('prev').parentElement.hidden = total <= size;
  $('prev').disabled = busy || offset === 0;
  $('next').disabled = busy || offset + results.length >= total;
  $('range').textContent = format(offset+1)+'–'+format(offset+results.length)+' of '+format(total);
}
function show(result, focus=false) {
  const {query, mode, results, release, total, checked, sample} = result;
  const cards = results.map(card);
  current = result;
  $('query').value = query;
  $('mode').value = mode;
  $('matches').hidden = false;
  $('count').textContent = sample ? 'Saved example' :
    format(total) + (total === 1 ? ' result' : ' results') + ' for “'+query+'”';
  const source = $('source');
  source.replaceChildren((sample ? 'Saved ' : 'Checked ') + date(checked)+' UTC · ');
  if (sample) source.append(link(saved.version,'https://doi.org/'+saved.doi),' · Issued '+saved.issued+' · ');
  if (release) source.append(link('Release '+release,API+release),' · ');
  source.append(link('Source response ↗', result.url));
  $('results').replaceChildren(...cards);
  if (!cards.length) $('results').append(node('p','Try a different spelling or choose a broader match type.'));
  $('message').textContent = '';
  controls();
  if (focus) $('count').focus();
}
function prepare() {
  const params = new URLSearchParams(location.hash.slice(1));
  const name = (params.get('q') || '').trim().slice(0,100);
  const mode = ['common','related'].includes(params.get('mode')) ? params.get('mode') : 'exact';
  const example = mode === 'exact' && saved?.examples.find(i=>i.query === name || !name);
  if (example) {
    const row = record(example.hit);
    show({query:example.query, mode, results:[row], release:row.release, total:1,
      checked:saved.checked, sample:true, offset:0, size:1, url:example.url});
  } else {
    current = null;
    $('matches').hidden = true;
    $('query').value = name;
    $('mode').value = mode;
    $('message').textContent = name ? 'Select Search live to check this name in Catalogue of Life.' : 'Enter a name to search.';
    controls();
  }
}
async function lookup(offset=0, prior=null) {
  if (busy) return;
  const query = prior?.query || $('query').value.trim().replace(/\s+/g,' ');
  const mode = prior?.mode || $('mode').value;
  if (query.length < 2) {
    $('message').textContent = 'Enter at least two characters.';
    return;
  }
  const size = config.pageSize;
  const url = searchURL(query,mode,size,offset,prior?.release);
  const ticket = location.href;
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), config.timeoutMs);
  busy = true;
  controls();
  $('message').textContent = 'Searching Catalogue of Life…';
  try {
    let data = cache.get(url);
    if (!data || Date.now()-Date.parse(data.checked)>600000) {
      if (retryAt > Date.now()) throw Error('Busy');
      const response = await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if (response.status === 429) retryAt = Date.now()+60000;
      if (!response.ok) throw Error('Unavailable');
      data = {...page(await response.json(),offset,size,prior?.release), checked:new Date().toISOString()};
      if (cache.size >= 20) cache.delete(cache.keys().next().value);
      cache.set(url,data);
    }
    if (ticket !== location.href) return;
    history.replaceState(null,'','#'+new URLSearchParams({q:query,mode}));
    show({...data,query,mode,url,sample:false},true);
  } catch {
    if (ticket === location.href) {
      $('message').replaceChildren(retryAt>Date.now() ? 'Too many requests. Wait one minute.' : 'The catalogue could not be read. Try again later.',
        current ? ' Previous results are still below. ' : ' ',link('Open source request ↗',url));
    }
  } finally {
    clearTimeout(timer);
    busy = false;
    controls();
  }
}
async function file(name) {
  const response = await fetch('./'+name+'.json');
  if (!response.ok) throw Error('Missing '+name);
  return response.json();
}
$('lookup').addEventListener('submit',event=>{event.preventDefault();if(config) lookup();});
$('prev').addEventListener('click',()=>lookup(Math.max(0,current.offset-current.size),current));
$('next').addEventListener('click',()=>lookup(current.offset+current.results.length,current));
try {
  [config, saved, local] = await Promise.all([file('config'),file('opening').catch(()=>null),file('local').catch(()=>null)]);
  for (const item of saved?.examples || []) {
    const button = node('button',item.query);
    button.type = 'button';
    button.addEventListener('click',()=>{
      history.replaceState(null,'','#'+new URLSearchParams({q:item.query}));
      prepare();
    });
    $('examples').append(button);
    $('examples').hidden = false;
  }
  addEventListener('hashchange',()=>{
    if (['#methods', '#query'].includes(location.hash)) return;
    prepare();
    $('query').focus();
  });
  prepare();
} catch {
  $('message').textContent = 'The search could not be opened. Reload to retry.';
}
