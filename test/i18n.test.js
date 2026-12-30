import test from 'node:test';
import assert from 'node:assert/strict';
import { isFrench, setLanguage, onLanguageChange, t } from '../src/i18n.js';
import { PARAMS } from '../src/params.js';
import { groupsFr, settingsFr } from '../src/params-fr.js';

test('each tuning label, section and hint has a French translation', () => {
  for (const [key, [group,,,,,,hint]] of Object.entries(PARAMS)) {
    assert.ok(groupsFr[group], group);
    assert.ok(settingsFr[key]?.[0], key);
    if (hint) assert.ok(settingsFr[key][1], key);
  }
});

test('language changes work even when storage is unavailable', testrun => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, get() { throw Error(); } });
  testrun.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const labels = [];
  const unsubscribe = onLanguageChange(() => labels.push(t('Controls','Commandes')));
  assert.ok(isFrench());
  setLanguage('en');
  setLanguage('fr');
  unsubscribe();
  setLanguage('fr');
  assert.deepEqual(labels, ['Controls','Commandes']);
});
