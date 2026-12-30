import test from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage } from '../src/i18n.js';
import { componentName, coverageNote, displayName, storeLabel, term } from '../src/city/catalog-language.js';
import { vehicleRows } from '../src/city/vehicle-rows.js';

test('French catalogue labels preserve names, branch signs, deep-link keys and the English view', () => {
  const car = vehicleRows().find(row => row.kind === 'car');
  assert.equal(displayName(car), 'Berline');
  assert.equal(term(car.role), 'Circulation civile');
  assert.equal(term(car.category), 'Véhicules');
  assert.equal(car.category, 'Vehicles');
  assert.equal(displayName({name:'Building · fp:1', id:'fp:1'}), 'Bâtiment · fp:1');
  assert.equal(displayName({name:'Player car',tenant:'Active'}), 'Active');
  assert.equal(componentName('Tennis court · Parc La Fontaine'), 'Terrain de tennis · Parc La Fontaine');
  assert.equal(storeLabel('ATM · Guichet automatique'), 'Guichet automatique');
  assert.equal(storeLabel('department_store'), 'magasin à rayons');
  assert.equal(term('Drive there'), 'Y aller');
  setLanguage('en');
  try {
    assert.equal(displayName(car), 'Sedan');
    assert.equal(term('Drive there'), 'Drive there');
    assert.equal(storeLabel('department_store'), 'department store');
  } finally { setLanguage('fr'); }
});

test('coverage text keeps changing counts and source notes intact', () => {
  const note = coverageNote('1,200 exterior footprints on 48 tiles. Excludes courtyards, duplicates, built-ins, missing blocks and 14 covered or partly covered outlines.');
  assert.match(note,/1 200 empreintes extérieures sur 48 tuiles.*14 contours/);
  assert.equal(coverageNote('Bibliothèque de Montréal'), 'Bibliothèque de Montréal');
});
