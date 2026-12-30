import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage, t } from '../src/i18n.js';
import { gpsNote, landingError } from '../src/city/gps-text.js';
import { createPlayer } from '../src/city/radio-player.js';

test('GPS translates categories and estimates without changing names or addresses', () => {
  setLanguage('fr');
  assert.equal(gpsNote('Gas station · Shell · 123 Main Street'), 'Station-service · Shell · 123 Main Street');
  assert.equal(gpsNote('Church · Mapped worship'), 'Église · lieu de culte cartographié');
  assert.equal(gpsNote('Closest to 1200'), 'Adresse la plus proche du 1200');
  assert.equal(gpsNote('Hospital site · estimated approach'), 'Hôpital · accès estimé');
  assert.equal(landingError(Error('That point is outside the map.')), 'Ce point est hors de la carte.');
  setLanguage('en');
  assert.equal(gpsNote('Hospital site · estimated approach'), 'Hospital site · estimated approach');
  assert.equal(landingError(Error('That point is outside the map.')), 'That point is outside the map.');
});

test('a radio failure can be read in both languages without retrying playback', () => {
  const audio = {play:async()=>{}, pause(){}, removeAttribute(){}, load(){this.error=null;}};
  const player = createPlayer(audio, () => {}, URL, t);
  player.toggle();
  audio.error = { code:2 };
  audio.onerror();
  setLanguage('fr');
  assert.match(player.error, /Erreur réseau/);
  setLanguage('en');
  assert.match(player.error, /Network error/);
  player.dispose();
});
