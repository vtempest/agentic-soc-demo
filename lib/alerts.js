// Seed alerts that populate the queue. Pure data, safe to import on the client.
// Each alert carries enough context for the agent (or the mock script) to
// reason about it using the tools in lib/tools.js.

export const SEED_ALERTS = [
  {
    id: 'ALT-4471',
    title: 'Impossible travel',
    source: 'Okta',
    severity: 'high',
    user: 'j.reyes',
    indicators: {
      logins: [
        { ip: '73.162.40.11', city: 'San Francisco', time: '14:02 PT' },
        { ip: '102.89.34.7', city: 'Lagos', time: '14:41 PT' },
      ],
    },
    detail: 'Two successful logins for j.reyes 39 minutes apart from San Francisco and Lagos.',
  },
  {
    id: 'ALT-4472',
    title: 'Phishing link click',
    source: 'Proofpoint',
    severity: 'medium',
    user: 'm.okafor',
    indicators: {
      url: 'hxxp://account-verify-mailbox.app/login',
      host: 'LAPTOP-MK22',
    },
    detail: 'User m.okafor clicked a flagged URL in a quarantined email that was later released.',
  },
  {
    id: 'ALT-4473',
    title: 'Suspicious process spawn',
    source: 'SentinelOne',
    severity: 'medium',
    user: 's.patel',
    indicators: {
      host: 'WIN-SRV-09',
      hash: 'a3f5c1d9e2b7',
      process: 'powershell.exe -enc',
    },
    detail: 'Encoded PowerShell spawned by office macro on WIN-SRV-09.',
  },
  {
    id: 'ALT-4474',
    title: 'MFA fatigue attempts',
    source: 'Okta',
    severity: 'low',
    user: 'a.lindqvist',
    indicators: {
      ip: '73.162.40.11',
      pushCount: 9,
    },
    detail: 'Nine MFA push prompts in 4 minutes for a.lindqvist, all denied, then idle.',
  },
];

export const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };
