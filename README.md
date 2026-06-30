# Sentinel — AI SOC analyst (demo)

A compact, runnable demo of an **agentic SOC**: an AI analyst that autonomously
investigates security alerts by calling tools in a multi-step loop, streams every
step into a "glass box" trace, and produces a structured verdict a human can act on.

Built on **Next.js (App Router)** and the **Vercel AI SDK**. The whole thing is the
SDK's tool-calling loop (`streamText` + `stopWhen: stepCountIs(8)`) with six mock-backed
tools and a Zod-typed final verdict.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

It runs immediately in **mock mode** — scripted investigations, no API key, no
network calls — so you can click an alert and watch the loop unfold.

To drive the same UI with a real model, add a key:

```bash
cp .env.example .env.local
# edit .env.local: ANTHROPIC_API_KEY=sk-ant-...
npm run dev
```

The status pill switches from `mock mode` to `live`, and investigations are now
produced by the agent reasoning over the tools in real time.

## How it works

```
app/api/investigate/route.js   The agent loop. streamText({ tools, stopWhen }),
                               iterates fullStream, emits NDJSON events. Falls
                               back to a scripted mock when no API key is set.
lib/tools.js                   6 SDK-native tool() defs (SIEM, IP intel, user
                               activity, file hash, asset context) over fixtures.
lib/verdict-schema.js          Zod schema for the structured verdict.
lib/mock-data.js               Fixtures + per-alert mock investigation scripts.
lib/alerts.js                  The seed alert queue (client-safe).
app/page.js                    Dashboard: reads the NDJSON stream, renders trace.
components/                    AlertQueue, TracePanel (the spine), VerdictCard.
```

The investigation flow:

1. Click an alert → `POST /api/investigate`.
2. The agent decides which tools to call, in what order — it is **not** scripted.
   Each reasoning step, tool call, and tool result streams to the trace panel.
3. After the loop stops, a `generateObject` call emits the typed verdict
   (classification, confidence, evidence, recommended actions).
4. "Coach the agent" appends natural-language context to the system prompt and
   re-runs — the analyst directs, the agent executes.

## Notes for reviewers

- `stopWhen` is set explicitly — each step is a model call, so the loop is capped.
- Tools return structured "not found" results instead of throwing, so the model
  can reason about missing data and continue rather than crash.
- The server streams a plain NDJSON event protocol rather than coupling the client
  to a specific `useChat` parts shape — easy to read, easy to swap models.
- Swap the model with `SENTINEL_MODEL` or change the provider in `route.js`.

## Stack

Next.js 15 · React 19 · Vercel AI SDK 5 (`ai`, `@ai-sdk/anthropic`) · Zod.
