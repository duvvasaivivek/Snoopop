import { chooseCandidate, parseScenarioRequest, scenarioShortlist, validateScenario, type Candidate, type ScenarioRequest } from '../src/core/scenario.ts';

type Env = Record<string, string | undefined>;
type Provider = (input: ScenarioRequest, choices: readonly Candidate[]) => Promise<unknown>;

class DirectorError extends Error {
  readonly status: number;
  readonly retryAfter: number;

  constructor(status: number, retryAfter = 60) {
    super('Director unavailable');
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function readJson(body: ReadableStream<Uint8Array> | null, limit: number): Promise<unknown> {
  if (!body) throw new DirectorError(400);
  const stream = body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let json = '';
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) {
        void stream.cancel().catch(() => {});
        throw new DirectorError(413);
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } finally {
    stream.releaseLock();
  }
}

function compatibleProvider(env: Env): Provider | undefined {
  const key = env.SNOOPOP_AI_KEY?.trim();
  const model = env.SNOOPOP_AI_MODEL?.trim();
  if (!key || !model) return;
  const endpoint = new URL(env.SNOOPOP_AI_ENDPOINT || 'https://api.groq.com/openai/v1/chat/completions');
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) return;

  return async (input, choices) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(1650),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.85,
        max_completion_tokens: 32,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Pick the most engaging fair morning event based on prep and mode. Return only JSON {"pick":number} using a listed number.' },
          { role: 'user', content: `${input.mode}/${input.difficulty}. Prepared: ${input.preparation.join(',') || 'none'}.\n${choices.map((choice, index) => `${index + 1} ${choice.summary}`).join('\n')}` },
        ],
      }),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (response.status === 429) throw new DirectorError(429, Math.min(300, Math.max(10, Number(response.headers.get('Retry-After')) || 60)));
      throw new DirectorError(502);
    }
    const reply = await readJson(response.body, 16_384) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
    } | null;
    if (env.SNOOPOP_AI_LOG_USAGE === '1' && Number.isSafeInteger(reply?.usage?.prompt_tokens)
      && Number.isSafeInteger(reply?.usage?.completion_tokens)) {
      console.info('Morning Director token usage', { input: reply?.usage?.prompt_tokens, output: reply?.usage?.completion_tokens });
    }
    const content = reply?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.length > 512) throw new DirectorError(502);
    return JSON.parse(content);
  };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export function createDirectorHandler(env: Env, providerOverride?: Provider) {
  let provider = providerOverride;
  try {
    provider ??= compatibleProvider(env);
  } catch {
    // Invalid server configuration uses local gameplay.
  }
  let windowStart = 0;
  let calls = 0;
  let blockedUntil = 0;
  const pending = new Map<string, Promise<Response>>();

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return json({ error: 'unavailable' }, 405, { Allow: 'POST' });
    if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'unavailable' }, 403);
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')) return json({ error: 'invalid' }, 415);
    if (Number(request.headers.get('Content-Length')) > 512) return json({ error: 'invalid' }, 413);
    let input: ScenarioRequest | undefined;
    try {
      input = parseScenarioRequest(await readJson(request.body, 512));
    } catch (error) {
      return json({ error: 'invalid' }, error instanceof DirectorError ? error.status : 400);
    }
    if (!input) return json({ error: 'invalid' }, 400);
    if (!provider) return json({ error: 'unavailable' }, 503);

    const now = Date.now();
    if (now - windowStart >= 60_000) {
      windowStart = now;
      calls = 0;
    }
    if (blockedUntil > now) return json({ error: 'unavailable' }, 429, { 'Retry-After': String(Math.ceil((blockedUntil - now) / 1000)) });
    const key = JSON.stringify(input);
    const running = pending.get(key);
    if (running) return (await running).clone();
    if (calls >= 18 || pending.size >= 2) {
      return json({ error: 'unavailable' }, 429, { 'Retry-After': calls >= 18 ? '60' : '10' });
    }

    calls++;
    const work = (async () => {
      try {
        const choices = scenarioShortlist(input.preparation);
        const pick = await provider(input, choices);
        const scenario = validateScenario(chooseCandidate(pick, choices), input.preparation);
        return scenario ? json(scenario) : json({ error: 'unavailable' }, 502);
      } catch (error) {
        if (error instanceof DirectorError && error.status === 429) {
          blockedUntil = Date.now() + error.retryAfter * 1000;
          return json({ error: 'unavailable' }, 429, { 'Retry-After': String(error.retryAfter) });
        }
        return json({ error: 'unavailable' }, 502);
      }
    })().finally(() => pending.delete(key));
    pending.set(key, work);
    return (await work).clone();
  };
}
