import test from 'node:test';
import assert from 'node:assert/strict';
import { gameState, prepare, results, starter } from '../src/city/registry-filters.js';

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
  assert.deepEqual(summary.categories.get('Buildings'),{total:5,game:1,ready:1,present:0,procedural:0});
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

test('presence and workflow are independent of whole-object fidelity and component confidence', () => {
  const component = { id:'spire', name:'Hauteur', confidence:'Confirmed', fidelity:'Verified',
    contributors:[{name:'author-a', role:'Survey'}] };
  const object = { ...base, id:'model:tower', status:'Ready', presence:'In game', fidelity:'Procedural',
    contributors:[{name:'author-b',role:'Textures'}], components:[component,{ ...component, id:'base', confidence:'Estimated' }] };
  const data = prepare([object]);
  for (const confidence of ['Estimated','Confirmed']) {
    assert.deepEqual(results(data,{ status:'Ready', presence:'In game', fidelity:'Procedural', confidence }),[object]);
  }
  assert.deepEqual(results(data,{ fidelity:'Verified' }),[]);
  assert.deepEqual(results(data,{ status:'In game' }),[]);
  assert.deepEqual(results(data,{ q:'auteur survey textures' }),[object]);
  assert.deepEqual(results(data,{ q:'author-a' }),[object]);
  assert.equal(data.summary.counts.Ready,1);
  const category = data.summary.categories.get('Buildings');
  assert.equal(category.present,1);
  assert.equal(category.procedural,1);
  assert.equal(category.game,0);
});

test('business tenants, game aliases, BIXI numbers and signed IDs are searchable without hash collisions', () => {
  const store = { ...base,id:'store:test',status:'Research',name:'Fiction',tenant:'Marché',storeType:'office',businessType:'Office' };
  const station = { ...base,id:'bixi:42',status:'Site',category:'BIXI',provenance:{short_name:'9700'} };
  const id = 'fp:-6_10:1r6bixi';
  const block = { ...base,id,query:id,name:'Building · '+id,status:'Ready' };
  const data = prepare([store,station,block,{...block,id:'fp:6_10:1r6bixi',name:'Other',query:''}]);
  assert.deepEqual(data.summary.businesses,['Office']);
  assert.deepEqual(results(data,{q:'marche fiction office',business:'Office'}),[store]);
  assert.deepEqual(results(data,{business:'Industrial'}),[]);
  assert.deepEqual(results(data,{q:'bixi'}),[station]);
  assert.deepEqual(results(data,{q:'9700'}),[station]);
  assert.deepEqual(results(data,{q:id}),[block]);
});

test('appearance follows rendered objects independently of claims and measurement evidence', () => {
  const plain = { ...base, presence:'In game', fidelity:'Procedural', components:[{id:'door',name:'Door',confidence:'Confirmed'}] };
  const data = prepare([
    {...plain,id:'a',status:'Ready'},
    {...plain,id:'b',status:'Site'},
    {...plain,id:'c',status:'Claimed',customModel:true},
    {...plain,id:'d',status:'In game',fidelity:'Hand-modelled'},
  ]);
  assert.deepEqual(data.summary.states,{Procedural:2,Modelled:2});
  assert.deepEqual(results(data,{render:'Modelled',fidelity:'Procedural'}).map(r=>r.id),['c']);
  assert.deepEqual(results(data,{render:'Procedural',status:'Site',presence:'In game'}).map(r=>r.id),['b']);
  assert.equal(gameState({...plain,status:'Preview only'}),'Preview only');
  assert.equal(gameState({...plain,customModel:true,presence:'Absent'}),'Not in game');
  assert.equal(gameState({...plain,presence:'Unknown'}),'Unconfirmed');
});
