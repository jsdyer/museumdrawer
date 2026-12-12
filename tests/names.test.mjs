import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {record, page, searchURL, localMatches} from '../web/names/model.mjs';
import {filterRecords} from '../web/model.mjs';

const examples = JSON.parse(readFileSync(new URL('../web/names/opening.json', import.meta.url))).examples;
const hit = examples[0].hit;
test('anonymous exact, common and keyword searches use distinct parameters',()=>{
  const common = new URL(searchURL('  étoile  & forte  ','common',9,0));
  assert.equal(common.origin,'https://api.checklistbank.org');
  assert.equal(common.searchParams.get('q'),'étoile & forte');
  assert.equal(common.searchParams.get('type'),'STANDARD');
  assert.equal(common.searchParams.get('content'),'VERNACULAR_NAME');
  assert.match(searchURL('Canada','related',8,8,317052),/317052\/nameusage\/search.*SCIENTIFIC_NAME&type=STANDARD&limit=8&offset=8/);
  assert.match(searchURL('Puma concolor','exact',8),/3LR\/nameusage\/search.*type=EXACT/);
  assert.throws(()=>searchURL('Bad','exact',8,0,'../../'));
  assert.throws(()=>searchURL('   ','exact',8));
});
test('accepted links come from the supplied usage, never neighbours in a classification',()=>{
  const original = {...hit,usage:{...hit.usage,accepted:{id:'4QHKG',status:'accepted',name:{scientificName:'Puma concolor'}}}};
  assert.equal(record(original).accepted.name,'Puma concolor');
  assert.throws(()=>record({...hit,usage:{...hit.usage,id:'../bad'}}));
  for(const example of examples) assert.equal(record(example.hit).name,example.query);
});
test('distinguishes empty searches, missing records and cross-release results',()=>{
  assert.deepEqual(page({offset:0,limit:8,total:0,empty:true},0,8).results,[]);
  assert.throws(()=>page({offset:0,limit:8,total:1},0,8));
  assert.throws(()=>page({offset:0,limit:8,total:1,result:[hit]},0,8,hit.usage.datasetKey+1));
  assert.equal(page({offset:0,limit:8,total:1,result:[hit]},0,8).results.length,1);
});
test('local counts match exact name and kingdom with a dated capture',()=>{
  const name = 'Puma concolor';
  const local = {archive:'snapshots/01.json',cities:{test:'Town'},rows:[
    [name,'Animalia','test',2],[name,'Plantae','test',12],[name+' minor','Animalia','test',4]]};
  const matches = localMatches({name,kingdom:'Animalia'},local);
  assert.deepEqual(matches.map(m=>m.count),[2]);
  assert.match(matches[0].href,/capture=snapshots%2F01.json/);
  const rows = local.rows.map(([name,kingdom])=>({name,kingdom}));
  assert.equal(filterRecords(rows,{query:name,kingdom:'Animalia',exactName:true}).length,1);
  assert.equal(filterRecords(rows,{query:name,kingdom:'Animalia'}).length,2);
  assert.deepEqual(localMatches({name},local),[]);
});
