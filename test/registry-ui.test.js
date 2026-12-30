import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, results, starter } from '../src/city/registry-filters.js';

const base = {category:'Buildings',address:'5, Place d’Armes', area:'Montréal', name:'Édifice', owner:'', query:'', slug:''};
const rows = [
  {...base, id:'a', status:'In game', slug:'edifice'},
  {...base, id:'b', status:'In game', slug:'edifice',category:'Heritage'},
  {...base, id:'c', status:'Preview only',slug:'other'},
  {...base, id:'d', status:'Claimed',owner:'geoffrey'},
  {...base, id:'e', status:'Research'},
  {...base, id:'f', status:'Ready', query:'Édifice des arts'},
];

test('linked models count once and distinct research leads at the same address remain searchable', () => {
  const {summary,entries,byId} = prepare([...rows,rows[0]]);
  assert.equal(entries.length,5);
  assert.equal(entries[0].status,'Ready');
  assert.deepEqual(summary.models,{game:1,preview:1});
  assert.deepEqual(summary.categories.get('Buildings'),{total:5,game:1,ready:1});
  assert.equal(byId.get('b').slug,'edifice');
  assert.equal(summary.counts.Site,0);
});

test('registry search combines area, category, status, accents, owner and address terms', () => {
  const data = prepare(rows);
  assert.deepEqual(results(data,{ q:'edifice @Geoffrey armes',area:'Montréal',category:'Buildings' }),[rows[3]]);
  assert.deepEqual(results(data,{ q:'arts',status:'Ready' }),[rows[5]]);
  assert.deepEqual(results(data,{q:'arts',status:'Research'}),[]);
  assert.deepEqual(results(data,{category:'Unknown'}),[]);
});

test('starter command quotes apostrophes and shell substitutions', () => {
  assert.equal(starter("L'Anneau $(example)"),"npm run new -- 'L'\\''Anneau $(example)' --dry");
});

test('storefronts and crossings appear in the in-game filter without inflating gallery totals', () => {
  const shops = [{...base,id:'store:a',category:'Storefronts',status:'In game'}];
  const {summary} = prepare([...rows,...shops]);
  assert.equal(summary.counts['In game'],2);
  assert.equal(summary.models.game,1);
  assert.equal(summary.categories.get('Storefronts').game,1);
});
