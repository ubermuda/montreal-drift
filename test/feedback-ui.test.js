import test from 'node:test';
import assert from 'node:assert/strict';
import { gamePosition, feedbackData, sendFeedback } from '../src/city/feedback-data.js';

const fields = { type:'bug', title:'  Bus   ', details:'  Floats  ', location:' ', website:'' };
const car = { x:200, z:-82, heading:Math.PI*4+.12, speed:90 };

test('feedback excludes driving context until explicitly selected and only includes named fields', () => {
  const context = { position:gamePosition(car,2), street:'Saint-Denis' };
  const expected = { type:'bug', title:'Bus', details:'Floats', website:'' };
  assert.deepEqual(feedbackData({ ...fields, email:'test' },context), expected);
  assert.deepEqual(feedbackData({ ...fields, include:'on' },context),
    { ...expected, location:'Saint-Denis', position:{ x:100, z:-41, heading:.12 } });
  assert.equal(feedbackData({ ...fields, include:'on', location:' Berri ' },context).location,'Berri');
});

test('a site carries its existing ID without attaching an in-game position', () => {
  assert.deepEqual(feedbackData({ ...fields, type:'model' },{ siteId:'model:place-des-arts' }),
    { type:'model', title:'Bus', details:'Floats', website:'', siteId:'model:place-des-arts' });
});

test('submission stays on origin, requires a receipt and leaves retries to the player', async t => {
  const mock = t.mock.method(globalThis,'fetch',async (url, options) => {
    assert.equal(url,'/api/feedback');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.redirect,'error');
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),fields);
    return Response.json({ ok:true,id:'receipt' });
  });
  assert.deepEqual(await sendFeedback(fields), { id:'receipt' });
  for (const status of [400,429]) {
    mock.mock.mockImplementation(async () => Response.json({ok:false},{status}));
    assert.ok((await sendFeedback(fields)).error);
  }
  for (const status of [200,503]) {
    mock.mock.mockImplementation(async () => Response.json({ok:false},{status}));
    await assert.rejects(sendFeedback(fields));
  }
  assert.equal(mock.mock.callCount(),5);
});
