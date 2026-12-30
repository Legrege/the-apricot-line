import assert from 'node:assert/strict';
import { loadClassifier } from './model.mjs';
const classify = await loadClassifier();
const checks = [
  ['How did your jam turn out?', 'jar'],
  ['How can I tell if the jam has set?', 'saucer'],
  ['Tell me the story of the train ticket', 'ticket'],
  ['The ticket.', 'ticket'],
  ['Wait, tell me about the blue ticket.', 'ticket'],
  ['What was written on the back of the ticket?', 'message'],
  ['Where is that story written down?', 'source'],
  ['Where did that memory come from?', 'source'],
  ['Where did this memory come from?', 'source'],
  ['Are you really June?', 'identity'],
  ['Is that really you, June?', 'identity'],
  ['What sort of wedding dress did you have?', 'unknown']
];
let failures = 0;
for (const [question, expected] of checks) {
  const start = performance.now();
  const actual = await classify(question);
  console.log(question, actual, Math.round(performance.now() - start) + ' ms');
  if (actual !== expected) failures++;
}
assert.equal(failures, 0, 'Intent regression or held-out question mismatch');
