import { streamText, generateObject, stepCountIs } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { socTools } from '@/lib/tools';
import { verdictSchema } from '@/lib/verdict-schema';
import { getMockScript } from '@/lib/mock-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MODEL = process.env.SENTINEL_MODEL || 'anthropic/claude-sonnet-4';
const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1',
});

const SYSTEM_PROMPT = `You are Sentinel, a Tier-1 SOC analyst agent.
Investigate the alert by calling tools to gather evidence BEFORE reaching a verdict.
Think out loud briefly between tool calls so your reasoning is auditable.
Be decisive: gather what you need, then stop. Do not invent data the tools did not return.`;

function line(obj) {
  return JSON.stringify(obj) + '\n';
}

export async function POST(req) {
  const { alert, coaching } = await req.json();
  const hasKey = Boolean(process.env.OPENROUTER_API_KEY);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event) => controller.enqueue(encoder.encode(line(event)));
      send({ type: 'meta', mode: hasKey ? 'live' : 'mock', alertId: alert?.id });

      try {
        if (hasKey) {
          await runAgent({ alert, coaching, send });
        } else {
          await runMock({ alert, send });
        }
      } catch (err) {
        send({ type: 'error', message: err?.message || 'Investigation failed.' });
      } finally {
        send({ type: 'done' });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}

// --- Real agent loop (Vercel AI SDK) --------------------------------------
async function runAgent({ alert, coaching, send }) {
  const system = coaching ? `${SYSTEM_PROMPT}\n\nAnalyst guidance: ${coaching}` : SYSTEM_PROMPT;

  const result = streamText({
    model: openrouter(MODEL),
    system,
    prompt: `Investigate this security alert and reach a verdict.\n\n${JSON.stringify(alert, null, 2)}`,
    tools: socTools,
    stopWhen: stepCountIs(8),
  });

  let step = 0;
  let buffer = '';

  for await (const part of result.fullStream) {
    switch (part.type) {
      case 'text-delta':
        buffer += part.text || '';
        break;
      case 'reasoning-delta':
        buffer += part.text || '';
        break;
      case 'tool-call':
        if (buffer.trim()) {
          send({ type: 'reasoning', text: buffer.trim() });
          buffer = '';
        }
        send({ type: 'tool-call', tool: part.toolName, input: part.input });
        break;
      case 'tool-result':
        send({ type: 'tool-result', tool: part.toolName, output: part.output });
        break;
      case 'tool-error':
        send({ type: 'tool-result', tool: part.toolName, output: { error: String(part.error) } });
        break;
      case 'start-step':
        step += 1;
        send({ type: 'status', step, of: 8, label: 'thinking' });
        break;
      case 'error':
        send({ type: 'error', message: String(part.error) });
        break;
      default:
        break;
    }
  }

  if (buffer.trim()) {
    send({ type: 'reasoning', text: buffer.trim() });
  }

  // Final structured verdict from the accumulated investigation.
  const notes = await result.text;
  const { object } = await generateObject({
    model: openrouter(MODEL),
    schema: verdictSchema,
    prompt:
      `Produce the final triage verdict for this SOC investigation.\n\n` +
      `Alert:\n${JSON.stringify(alert, null, 2)}\n\n` +
      `Investigation notes:\n${notes}`,
  });

  send({ type: 'verdict', verdict: object });
}

// --- Mock loop (no API key) -----------------------------------------------
async function runMock({ alert, send }) {
  const events = getMockScript(alert);
  for (const event of events) {
    // Pace the trace so the "glass box" visibly unfolds.
    const delay = event.type === 'reasoning' ? 650 : event.type === 'tool-result' ? 500 : 350;
    await sleep(delay);
    send(event);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
