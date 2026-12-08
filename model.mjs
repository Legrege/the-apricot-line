import { pipeline, env } from '@huggingface/transformers';
import { labels } from './archive.mjs';
env.cacheDir = process.env.MODEL_CACHE || '.cache';
const examples = Object.entries(labels).flatMap(([label, sentences]) => sentences.map(sentence => ({ label, sentence })));
const normalize = text => text.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
const exact = new Map(examples.map(({ sentence, label }) => [normalize(sentence), label]));

export async function loadClassifier() {
  const embed = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 }
  });
  const options = { pooling: 'mean', normalize: true };
  const vectors = (await embed(examples.map(e => e.sentence), options)).tolist();
  return async function classify(text) {
    const known = exact.get(normalize(text));
    if (known) return known;
    const [query] = (await embed(text.slice(0, 1000), options)).tolist();
    const best = new Map();
    for (const [i, vector] of vectors.entries()) {
      const score = vector.reduce((sum, value, j) => sum + value * query[j], 0);
      const label = examples[i].label;
      best.set(label, Math.max(score, best.get(label) ?? -1));
    }
    const [first, second] = [...best].sort((a, b) => b[1] - a[1]);
    return first[1] >= 0.53 && first[1] - second[1] >= 0.045 ? first[0] : 'unknown';
  };
}
