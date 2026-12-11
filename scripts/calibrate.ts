import { getEmbeddings } from '../src/server/providers/embedding';

// Prints how similar questions are to a passage, to help choose RETRIEVAL_MIN_SCORE.
const passages = [
  'Refunds are paid within 14 days of the request.',
  'The notice period for cancelling the contract is 30 days.',
  'Plan | Price\nBasic | 10 USD per month\nPro | 25 USD per month',
  'Employees are entitled to 24 days of paid annual leave each year. Unused leave may be carried over for up to three months.',
];
const related = [
  'How long do refunds take?', 'What is the notice period?', 'How much does the Pro plan cost?',
  'How many holiday days do I get?', 'Can I carry over unused leave?', 'when do i get my money back',
];
const unrelated = [
  'What is the capital of France?', 'Who won the football world cup?', 'How do I bake bread?',
  'Explain quantum computing', 'What is the weather in London today?', 'Write me a poem about the sea',
];
const embeddings = getEmbeddings();
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);
const p = await embeddings.embed(passages);
const best = async (qs: string[]) =>
  (await embeddings.embed(qs)).map((q, i) => ({ q: qs[i]!, score: Math.max(...p.map((x) => dot(q, x))) }));
for (const [name, qs] of [['RELATED', related], ['UNRELATED', unrelated]] as const) {
  console.log(name);
  for (const r of await best(qs)) console.log(`  ${r.score.toFixed(3)}  ${r.q}`);
}
