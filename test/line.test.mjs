import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import twilio from 'twilio';
import { WebSocket } from 'ws';
import { createLine } from '../server.mjs';
import { memories, opening, passages, reply } from '../archive.mjs';

test('every passage is unique and follow-ups keep the source of the last memory', () => {
  const keys = passages().map(p => p.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(reply('next', 'jar').id, 'saucer');
  assert.equal(reply('next', 'ticket').id, 'message');
  assert.match(reply('source', 'message').text, /handwritten/);
  assert.equal(reply('unknown', 'jar').key, 'unknown');
});

test('signed webhook and relay handle barge-in, missing facts, keypad and prerecorded audio', async t => {
  const origin = 'https://line.example';
  const token = 'local-test-fixture';
  let delayed;
  const started = Promise.withResolvers();
  const classify = async text => {
    if (text === 'slow lookup') {
      started.resolve();
      return new Promise(resolve => { delayed = resolve; });
    }
    return text === 'repeat' ? 'repeat' : 'unknown';
  };
  const audio = new Map([['/audio/ticket.wav', Buffer.from('local fixture')]]);
  const server = await createLine({ origin, authToken: token, classify, audio });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const localhost = 'http://127.0.0.1:' + server.address().port;
  const form = { CallSid: 'CAfixture' };
  const post = sig => fetch(localhost + '/voice', { method: 'POST', headers: { 'X-Twilio-Signature': sig }, body: new URLSearchParams(form) });
  assert.equal((await post('invalid')).status, 403);
  const xml = await (await post(twilio.getExpectedTwilioSignature(token, origin + '/voice', form))).text();
  assert.match(xml, /ConversationRelay/);
  assert.match(xml, /wss:\/\/line.example\/relay/);
  const sig = twilio.getExpectedTwilioSignature(token, 'wss://line.example/relay', {});
  const ws = new WebSocket(localhost.replace('http:', 'ws:') + '/relay', { headers: { 'X-Twilio-Signature': sig } });
  t.after(() => ws.terminate());
  await once(ws, 'open');
  const send = msg => ws.send(JSON.stringify(msg));
  async function exchange(msg) {
    const received = once(ws, 'message');
    send(msg);
    return JSON.parse((await received)[0]);
  }
  assert.equal((await exchange({ type: 'setup' })).token, opening);
  assert.equal((await exchange({ type: 'dtmf', digit: '1' })).token, memories[0].text);
  send({ type: 'prompt', voicePrompt: 'slow lookup', last: true });
  await started.promise;
  send({ type: 'interrupt' });
  assert.equal((await exchange({ type: 'dtmf', digit: '2' })).source, origin + '/audio/ticket.wav');
  delayed('jar');
  assert.match((await exchange({ type: 'dtmf', digit: '0' })).token, /blue railway ticket/i);
  assert.match((await exchange({ type: 'prompt', last: true, voicePrompt: 'off topic' })).token, /didn't leave a memory/);
  assert.equal((await exchange({ type: 'dtmf', digit: '#' })).type, 'end');
});
