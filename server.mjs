import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import twilio from 'twilio';
import { WebSocket, WebSocketServer } from 'ws';
import { opening, passages, reply } from './archive.mjs';

export async function createLine({ origin, authToken, classify, audio = new Map() }) {
  const base = new URL(origin);
  const prefix = origin.slice(base.origin.length);
  if (base.protocol !== 'https:' || !origin.startsWith(base.origin) || !/^(?:\/[a-zA-Z0-9_-]+)*$/.test(prefix) || !authToken) throw new Error('Set PUBLIC_ORIGIN to a public HTTPS base URL and supply TWILIO_AUTH_TOKEN.');
  const relayUrl = origin.replace(/^https:/, 'wss:') + '/relay';
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/health') return res.writeHead(200).end('ready');
      if (req.method === 'GET' && audio.has(req.url)) {
        return res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'public, max-age=300' }).end(audio.get(req.url));
      }
      if (req.method !== 'POST' || req.url !== '/voice') return res.writeHead(404).end();
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 32 * 1024) return res.writeHead(413).end();
      }
      const signature = req.headers['x-twilio-signature'] || '';
      const params = Object.fromEntries(new URLSearchParams(body));
      if (!twilio.validateRequest(authToken, signature, origin + '/voice', params)) return res.writeHead(403).end();
      const response = new twilio.twiml.VoiceResponse();
      response.connect().conversationRelay({ url: relayUrl, language: 'en-US', ttsProvider: 'Amazon', voice: 'Joanna-Neural', interruptible: 'any', dtmfDetection: true, hints: 'apricot,saucer,railway ticket' });
      response.hangup();
      return res.writeHead(200, { 'Content-Type': 'text/xml' }).end(response.toString());
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.on('upgrade', (req, socket, head) => {
    const signature = req.headers['x-twilio-signature'] || '';
    const urls = [relayUrl, relayUrl + '/', origin + '/relay', origin + '/relay/'];
    if (req.url !== '/relay' || !urls.some(url => twilio.validateRequest(authToken, signature, url, {}))) {
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
  });
  wss.on('connection', ws => {
    let state = 'waiting';
    let revision = 0;
    let lastId;
    const deadline = setTimeout(endCall, 5 * 60_000);
    ws.once('close', () => clearTimeout(deadline));
    function endCall() {
      clearTimeout(deadline);
      state = 'ended';
      revision++;
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'end' }));
    }
    function speak(answer) {
      const path = '/audio/' + answer.key + '.wav';
      const delivery = audio.has(path)
        ? { type: 'play', source: origin + path, loop: 1 }
        : { type: 'text', token: answer.text, last: true };
      ws.send(JSON.stringify({ ...delivery, interruptible: true, preemptible: true }));
    }
    ws.on('error', () => ws.terminate());
    ws.on('message', async raw => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return ws.close(1007); }
      if (!msg || typeof msg !== 'object') return ws.close(1007);
      if (msg.type === 'setup' && state === 'waiting') {
        state = 'active';
        speak({ key: 'opening', text: opening });
        return;
      }
      if (state !== 'active') return;
      if (msg.type === 'interrupt') { revision++; return; }
      const digit = msg.type === 'dtmf' && { '1': 'jar', '2': 'ticket', '0': 'source', '#': 'end' }[msg.digit];
      if (!digit && !(msg.type === 'prompt' && msg.last === true && typeof msg.voicePrompt === 'string' && msg.voicePrompt.trim())) return;
      const turn = ++revision;
      let intent;
      try { intent = digit || await classify(msg.voicePrompt); } catch { intent = 'unknown'; }
      if (turn !== revision || ws.readyState !== WebSocket.OPEN) return;
      const answer = reply(intent, lastId);
      if (answer.end) return endCall();
      if (answer.id) lastId = answer.id;
      speak(answer);
    });
  });
  return server;
}

export async function loadAudio(directory) {
  const audio = new Map();
  if (!directory) return audio;
  for (const { key } of passages()) {
    const data = await readFile(directory + '/' + key + '.wav');
    if (!isWave(data)) throw new Error('Invalid WAV for ' + key);
    audio.set('/audio/' + key + '.wav', data);
  }
  return audio;
}
export function isWave(data) {
  return data.length >= 44 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE';
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { loadClassifier } = await import('./model.mjs');
  const classify = await loadClassifier();
  const audioDir = process.env.DEMO_SYNTHETIC_AUDIO_DIR || fileURLToPath(new URL('./docs/audio/', import.meta.url));
  const audio = await loadAudio(audioDir === 'stock' ? undefined : audioDir);
  const server = await createLine({ origin: process.env.PUBLIC_ORIGIN, authToken: process.env.TWILIO_AUTH_TOKEN, classify, audio });
  server.listen(Number(process.env.PORT || 8080), process.env.HOST || undefined);
  await once(server, 'listening');
  console.log('The Apricot Line is ready on port ' + server.address().port);
}
