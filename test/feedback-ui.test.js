import test from 'node:test';
import assert from 'node:assert/strict';
import { gamePosition, feedbackData, sendFeedback } from '../src/city/feedback-data.js';

const fields = { type:'bug', title:'  Bus   ', details:'  Floats  ', location:' ', website:'' };
const car = { x:200, z:-82, heading:Math.PI*4+.12, speed:90 };

const context = { page:'city', position:gamePosition(car,2), street:'Saint-Denis',
  screenshot:'data:image/jpeg;base64,example', trace:{samples:[],events:[]} };
const expected = { type:'bug', title:'Bus', details:'Floats', website:'' };

test('city reports only include reviewed evidence and named report fields', () => {
  assert.deepEqual(feedbackData({ ...fields,email:'test' },{ ...context, device:'test' }),
    { ...expected, page:'city', location:'Saint-Denis', position:{ x:100,z:-41,heading:.12 },
      screenshot:context.screenshot, trace:context.trace });
  assert.equal(feedbackData({ ...fields, location:' Berri ' },context).location,'Berri');
});

test('basic reports and model requests omit all game evidence', () => {
  for (const page of ['gallery','compendium']) {
    assert.deepEqual(feedbackData(fields,{ ...context, page }), { ...expected, page, basic:true });
  }
  assert.deepEqual(feedbackData({ ...fields, type:'model' },{ ...context, siteId:'model:place-des-arts' }),
    { ...expected, type:'model', siteId:'model:place-des-arts' });
});

test('submission stays on origin, requires a receipt and leaves retries to the player', async t => {
  const submission = { ...fields, id:'receipt' };
  const mock = t.mock.method(globalThis,'fetch',async (url, options) => {
    assert.equal(url,'/api/feedback');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.redirect,'error');
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),submission);
    return Response.json({ ok:true,id:'receipt' },{status:202});
  });
  assert.deepEqual(await sendFeedback(submission), { id:'receipt' });
  for (const status of [400,429]) {
    mock.mock.mockImplementation(async () => Response.json({ok:false},{status}));
    assert.ok((await sendFeedback(submission)).error);
  }
  for (const status of [200,202,503]) {
    mock.mock.mockImplementation(async () => Response.json({ok:false},{status}));
    await assert.rejects(sendFeedback(submission));
  }
  assert.equal(mock.mock.callCount(),6);
});

test('signed reports use only the reviewed account and never retry as the project', async t => {
  const report = { ...fields, id:'signed', githubLogin:'example' };
  let status = 201;
  const mock = t.mock.method(globalThis,'fetch',async (url, options) => {
    assert.equal(url,'/api/feedback');
    assert.equal(options.credentials,'same-origin');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),report);
    return Response.json({ok:true,id:'signed',issue:42},{status});
  });
  assert.deepEqual(await sendFeedback(report),{id:'signed',issue:42});
  for (status of [401,403,409]) {
    const result = await sendFeedback(report);
    assert.ok(result.error);
    assert.equal(!!result.checkAccount,status === 401);
  }
  status = 202;
  await assert.rejects(sendFeedback(report));
  assert.equal(mock.mock.callCount(),5);
});
