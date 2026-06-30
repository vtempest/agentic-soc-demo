import { tool } from 'ai';
import { z } from 'zod';
import { FIXTURES } from '@/lib/mock-data';

// The investigation toolset. Each tool is a real Vercel AI SDK tool() backed by
// mock fixtures, so the agent loop runs end-to-end with no live integrations.
// In production these execute() bodies would call your SIEM/EDR/intel APIs.
//
// Note: execute() returns structured "not found" results instead of throwing,
// so the model can reason about missing data and continue rather than crash.

export const socTools = {
  querySiemLogs: tool({
    description:
      'Query SIEM logs for events tied to an indicator (user, IP, or host) within a time range.',
    inputSchema: z.object({
      indicator: z.string().describe('A user, IP address, or hostname to search for.'),
      timeRange: z.string().describe('Lookback window, e.g. "1h", "15m", "24h".'),
    }),
    execute: async ({ indicator, timeRange }) => {
      const events = FIXTURES.siemLogs[indicator] || [];
      return { indicator, timeRange, count: events.length, events };
    },
  }),

  lookupIpReputation: tool({
    description: 'Look up threat-intel reputation for an IP address (GreyNoise / Crowdstrike style).',
    inputSchema: z.object({
      ip: z.string().describe('The IPv4/IPv6 address to look up.'),
    }),
    execute: async ({ ip }) => {
      const rep = FIXTURES.ipReputation[ip];
      return rep
        ? { ip, ...rep }
        : { ip, verdict: 'unknown', categories: [], maliciousReports: 0, note: 'No intel on file.' };
    },
  }),

  getUserActivity: tool({
    description: 'Get a user\u2019s recent activity, travel baseline, role, and active session count.',
    inputSchema: z.object({
      user: z.string().describe('The username / principal to profile.'),
    }),
    execute: async ({ user }) => {
      const act = FIXTURES.userActivity[user];
      return act ? { user, ...act } : { user, note: 'No activity baseline on file.' };
    },
  }),

  checkFileHash: tool({
    description: 'Detonate / look up a file hash against malware intel (VirusTotal style).',
    inputSchema: z.object({
      hash: z.string().describe('The file hash (md5/sha1/sha256, truncated ok for demo).'),
    }),
    execute: async ({ hash }) => {
      const fh = FIXTURES.fileHash[hash];
      return fh ? { hash, ...fh } : { hash, verdict: 'unknown', detections: 0, note: 'Hash not seen before.' };
    },
  }),

  getAssetContext: tool({
    description: 'Get business context for a host: criticality, owner, exposure, patch level.',
    inputSchema: z.object({
      host: z.string().describe('The hostname to look up.'),
    }),
    execute: async ({ host }) => {
      const a = FIXTURES.asset[host];
      return a ? { host, ...a } : { host, criticality: 'unknown', note: 'Asset not in inventory.' };
    },
  }),
};
