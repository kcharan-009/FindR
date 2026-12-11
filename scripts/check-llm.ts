const providers = ['PRIMARY', 'FALLBACK'] as const;

for (const name of providers) {
  const baseUrl = process.env[`LLM_${name}_BASE_URL`];
  const apiKey = process.env[`LLM_${name}_API_KEY`];
  const model = process.env[`LLM_${name}_MODEL`];
  if (!baseUrl || !apiKey) {
    console.log(`${name}: not configured`);
    continue;
  }
  const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };

  if (!model) {
    const res = await fetch(`${baseUrl}/models`, { headers });
    const body = (await res.json()) as { data?: { id: string }[] };
    console.log(`${name}: HTTP ${res.status}; available models:`);
    console.log(body.data?.map((m) => `  ${m.id}`).join('\n') ?? '  none returned');
    continue;
  }

  const started = performance.now();
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with the word ready.' }] }),
  });
  console.log(`${name}: HTTP ${res.status} from ${model} in ${Math.round(performance.now() - started)} ms`);
  console.log((await res.text()).slice(0, 400));
}

export {};
