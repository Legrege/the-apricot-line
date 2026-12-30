import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { passages } from '../archive.mjs';
import { loadAudio } from '../server.mjs';

test('audio preview and phone line share every passage and caption', async () => {
  const text = JSON.parse(await readFile('docs/captions.json', 'utf8'));
  const audio = await loadAudio('docs/audio');
  assert.deepEqual(text, Object.fromEntries(passages().map(p => [p.key, p.text])));
  for (const key of Object.keys(text)) assert.ok(audio.has('/audio/' + key + '.wav'));
});
