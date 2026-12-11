import { LocalEmbeddingProvider } from '../src/server/providers/embedding/local';

const provider = new LocalEmbeddingProvider();
const cosine = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0);

let started = performance.now();
const [question, related, unrelated] = await provider.embed([
  'How many days of annual leave do employees get?',
  'Staff are entitled to 24 days of paid holiday each year.',
  'The server room must be kept below 22 degrees Celsius.',
]);
console.log(`load + first batch: ${Math.round(performance.now() - started)} ms`);

started = performance.now();
await provider.embed(Array.from({ length: 16 }, (_, i) => `Sample chunk number ${i}. `.repeat(30)));
console.log(`batch of 16 chunks: ${Math.round(performance.now() - started)} ms`);

console.log(`dimensions: ${question!.length}`);
console.log(`related score: ${cosine(question!, related!).toFixed(3)}`);
console.log(`unrelated score: ${cosine(question!, unrelated!).toFixed(3)}`);
console.log(`process memory: ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
