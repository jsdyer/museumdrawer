import {words,bucket,matches} from './search.mjs';
const $ = id=>document.getElementById(id);
const fmt = n=>n.toLocaleString('en-CA');
const base = 'https://www.biodiversitylibrary.org/';
const limit = 8;
const cache = new Map();
let meta, names, options, rev=0;

function element(tag,text,cls) {
  const result = document.createElement(tag);
  if (text!=null) result.textContent=text;
  if (cls) result.className=cls;
  return result;
}
function link(text,path) {
  const a=element('a',text);
  a.href=base+path;
  a.referrerPolicy='no-referrer';
  return a;
}
function choice(text,action) {
  const button=element('button',text);
  button.type='button';
  button.addEventListener('click',action);
  return button;
}
async function json(path) {
  const response=await fetch('./'+path+'.json',{referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Unavailable');
  return response.json();
}
function section(part) {
  if (!cache.has(part)) {
    if (cache.size>=24) cache.delete(cache.keys().next().value);
    cache.set(part,json(meta.version+'/'+part).catch(e=>{cache.delete(part);throw e;}));
  }
  return cache.get(part);
}
function record(item) {
  const mention = !Array.isArray(item);
  const [id,year,text,authors,subjects] = mention ? [item.id,item.date,item.title] : item;
  const card=element('article'), body=element('div'), title=element('h3');
  const side=element('aside',year || (mention ? 'See scans' : 'No year'));
  side.append(element('small','BHL '+id));
  title.append(link(text,'bibliography/'+id));
  body.append(title);
  if (mention) {
    body.append(element('p',fmt(item.count)+' matching '+(item.count===1?'page':'pages')+' in this publication. Open a scan below.'));
    const list=element('div',null,'pages');
    for (const [page,,volume] of item.pages) list.append(link([volume,'Scan '+page+' ↗'].filter(Boolean).join(' · '),'page/'+page));
    body.append(list);
  } else {
    if (authors.length) body.append(element('p',authors.slice(0,3).join(' · ')+(authors.length>3?' and others':'')));
    const tags=element('div',null,'sample');
    for (const term of subjects.filter(t=>words(t).length && t.length<=120).slice(0,5)) {
      tags.append(choice(term,()=>navigate({q:term},'search')));
    }
    if (tags.childElementCount) body.append(tags);
  }
  card.append(side,body);
  return card;
}

function navigate(changes,scroll) {
  const params = new URLSearchParams(Object.entries(changes).filter(([,val])=>val));
  history.pushState(null,'','#'+params);
  render(scroll);
}
async function render(scroll) {
  const token=++rev;
  const p = new URLSearchParams(location.hash.slice(1));
  const species=p.has('species');
  options=Object.fromEntries(p);
  $('mentions').setAttribute('aria-pressed',String(species));
  $('catalogue').setAttribute('aria-pressed',String(!species));
  $('species').hidden=!species;
  $('books').hidden=species;
  $('order').parentNode.hidden=species;
  $('query').value=(p.get('q')||'').slice(0,120);
  $('name').value=(p.get('species')||'').slice(0,100);
  for (const field of ['from','to']) $(field).value=/^[1-9]\d{3}$/.test(p.get(field))?p.get(field):'';
  $('order').value=p.get('sort')==='asc'?'asc':'desc';
  $('results').replaceChildren();
  $('note').replaceChildren();
  $('count').textContent='Looking for titles…';
  $('next').parentNode.hidden=true;
  if (scroll) $(scroll).scrollIntoView({block:'start'});
  try {
    let results;
    if (species) {
      const value=$('name').value.trim().replace(/\s+/g,' ');
      if (!/^[\p{L}][\p{L} .-]*$/u.test(value)) {
        $('count').textContent='Enter a scientific name';
        $('note').textContent='Try a genus and species, or select one of the names above.';
        return;
      }
      const name=Object.keys(names).find(v=>v.toLowerCase()===value.toLowerCase()) || value;
      const hit=Object.hasOwn(names,name) ? names[name] : null;
      results=hit?.titles || [];
      $('count').textContent=name;
      const detail=results.length ? 'Showing '+results.length+' of '+fmt(hit.total)+' titles with this name, ranked by matching pages. Up to three scans per title. Checked '+hit.date+' UTC. ' :
        'We have no saved page links for this name. The library may have more. ';
      $('note').append(detail,link('Look up '+name+' at BHL ↗','name/'+encodeURIComponent(name.replaceAll(' ','_'))));
    } else {
      const query=$('query').value.trim(), terms=words(query);
      const start=Number($('from').value), end=Number($('to').value);
      if (start && end && end<start) {
        $('count').textContent='Check the year range';
        $('note').textContent='The first year must be earlier than or equal to the last.';
        return;
      }
      if (query && !terms.length) {
        $('count').textContent='Enter at least two letters or digits';
        return;
      }
      const postings=await Promise.all(terms.map(async word=>{
        const file=await section('w'+bucket(word,meta.buckets));
        return Object.hasOwn(file,word)?file[word]:[];
      }));
      if (token!==rev) return;
      results=matches(meta,postings,start,end,$('order').value==='desc');
      $('count').textContent=fmt(results.length)+(results.length===1?' title':' titles');
      $('note').textContent=results.length?'Open a title at BHL or choose a subject below it to start a new search.':'Try a single word, another spelling or a wider year range. For mentions inside books choose Find species on pages.';
    }
    if (!results.length) return;
    const page=Math.max(0,Math.min(Number.parseInt(p.get('page'),10)||0,Math.ceil(results.length/limit)-1));
    const offset=page*limit;
    const slice=results.slice(offset,offset+limit);
    const entries=species?slice:await Promise.all(slice.map(async pos=>{
      const books=await section('b'+Math.floor(pos/meta.block));
      return books[pos%meta.block];
    }));
    if (token!==rev) return;
    $('results').replaceChildren(...entries.map(record));
    $('range').textContent=fmt(offset+1)+'–'+fmt(offset+entries.length)+' of '+fmt(results.length);
    $('next').parentNode.hidden=results.length<=limit;
    $('prev').disabled=!page;
    $('next').disabled=offset+limit>=results.length;
    $('next').onclick=()=>navigate({...options,page:page+1},'matches');
    $('prev').onclick=()=>navigate({...options,page:page-1},'matches');
  } catch {
    if (token===rev) {
      $('count').textContent='This search could not load';
      $('note').replaceChildren('Refresh the page and try again, or ',link('visit BHL directly ↗',''));
    }
  }
}
async function init() {
  [meta,names]=await Promise.all([json('catalogue'),json('names').catch(()=>({}))]);
  const available=Object.keys(names).filter(name=>names[name].titles.length);
  $('scope').textContent='Search '+fmt(meta.size)+' natural history titles, or trace a species to the page where it appears.';
  $('source').textContent='BHL title catalogue dated '+meta.date+' UTC. Saved page matches for '+available.length+' scientific names from Museum Drawer.';
  for (const name of available) $('suggestions').append(new Option(name,name));
  if (available.length) {
    const select=element('select');
    select.setAttribute('aria-label','Browse saved species');
    select.append(new Option('Browse all '+available.length+' saved names…',''));
    for (const name of available) select.append(new Option(name,name));
    select.onchange=()=>{if (select.value) navigate({species:select.value});select.value='';};
    $('examples').append(select);
  }
  $('catalogue').onclick=()=>navigate({});
  $('mentions').onclick=()=>navigate({species:available[0]||'Corvus corax'});
  $('books').onsubmit=e=>{
    e.preventDefault();
    navigate({q:$('query').value.trim(),from:$('from').value,to:$('to').value,sort:$('order').value});
  };
  $('books').onreset=e=>{e.preventDefault();navigate({});};
  for (const button of document.querySelectorAll('[data-word]')) button.onclick=()=>navigate({q:button.dataset.word});
  $('species').onsubmit=e=>{e.preventDefault();navigate({species:$('name').value.trim()});};
  $('order').onchange=()=>navigate({...options,sort:$('order').value,page:0});
  window.addEventListener('hashchange',()=>render());
  await render();
}
init().catch(()=>{
  $('count').textContent='The catalogue is unavailable';
  $('note').replaceChildren(link('Open the Biodiversity Heritage Library ↗',''));
});
