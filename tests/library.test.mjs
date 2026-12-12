import test from 'node:test';
import assert from 'node:assert/strict';
import {words, matches, bucket} from '../web/library/search.mjs';

const meta = {size:6,years:[[0,0],[1899,1],[1900,3],[1920,5]]};
test('cross-language lookup folds accents and ignores one-letter initials',()=>{
  assert.deepEqual(words('R. Montréal ÉTÉ montreal'),['montreal','ete']);
  assert.equal(bucket('bird',128),(31*98+105)%128);
});
test('intersection, inclusive years, unknowns last in both directions',()=>{
  assert.deepEqual(matches(meta,[[0,1,3,5],[1,2,3,5]],1899,1900,true),[3,1]);
  assert.deepEqual(matches(meta,[],0,1899,true),[2,1]);
  assert.deepEqual(matches(meta,[],0,0,false),[1,2,3,4,5,0]);
  assert.deepEqual(matches(meta,[],0,0,true),[5,4,3,2,1,0]);
});
