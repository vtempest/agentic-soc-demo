import { z } from 'zod';

// Structured verdict the agent must produce. Using a schema (instead of free
// text) means the UI gets typed, renderable, actionable data every time.

export const verdictSchema = z.object({
  classification: z
    .enum(['benign', 'suspicious', 'malicious'])
    .describe('Final triage classification for the alert.'),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Confidence in the classification, 0 to 1.'),
  summary: z
    .string()
    .describe('One or two sentences explaining the verdict.'),
  evidence: z
    .array(z.string())
    .describe('The concrete findings that support the verdict.'),
  recommendedActions: z
    .array(z.string())
    .describe('What a human should authorize or do next.'),
});
