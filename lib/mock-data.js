// Server-only fixtures + scripted mock investigations.
// The tools (lib/tools.js) read from FIXTURES. The mock investigation runner
// replays a believable agent trace per alert when no API key is configured.

export const FIXTURES = {
  ipReputation: {
    '102.89.34.7': { verdict: 'suspicious', categories: ['vpn-exit', 'anonymizer'], maliciousReports: 3, asn: 'AS37148' },
    '73.162.40.11': { verdict: 'benign', categories: ['residential'], maliciousReports: 0, asn: 'AS7922' },
    '185.220.101.45': { verdict: 'malicious', categories: ['tor-exit'], maliciousReports: 41, asn: 'AS205100' },
  },
  userActivity: {
    'j.reyes': { priorTravel90d: 0, usualGeo: ['US-CA'], lastLagosLogin: null, role: 'Finance analyst', activeSessions: 1 },
    'm.okafor': { priorTravel90d: 2, usualGeo: ['US-CA', 'NG'], role: 'Sales lead', activeSessions: 1 },
    's.patel': { priorTravel90d: 0, usualGeo: ['US-WA'], role: 'Server admin', activeSessions: 2 },
    'a.lindqvist': { priorTravel90d: 1, usualGeo: ['SE'], role: 'Designer', activeSessions: 0 },
  },
  fileHash: {
    a3f5c1d9e2b7: { verdict: 'malicious', family: 'Emotet-loader', detections: 47, firstSeen: '2026-05-30' },
  },
  asset: {
    'WIN-SRV-09': { criticality: 'high', owner: 'Platform team', exposure: 'internal', patchLevel: 'current' },
    'LAPTOP-MK22': { criticality: 'low', owner: 'Sales', exposure: 'endpoint', patchLevel: 'current' },
  },
  siemLogs: {
    'j.reyes': [
      { ts: '14:02', event: 'auth.success', ip: '73.162.40.11', geo: 'US-CA' },
      { ts: '14:41', event: 'auth.success', ip: '102.89.34.7', geo: 'NG' },
      { ts: '14:43', event: 'oauth.token.issue', client: 'Outlook', ip: '102.89.34.7' },
    ],
    's.patel': [
      { ts: '09:11', event: 'process.create', name: 'powershell.exe', cmd: '-enc <b64>', parent: 'winword.exe' },
      { ts: '09:11', event: 'net.connect', dest: '185.220.101.45:443' },
    ],
  },
};

// --- Mock investigation scripts -------------------------------------------
// Each entry returns an ordered list of trace events that mimic what the real
// agent loop emits. Timing is added by the runner.

function maliciousTravelScript(alert) {
  return [
    { type: 'status', step: 1, of: 8, label: 'triaging alert' },
    { type: 'reasoning', text: `Two logins for ${alert.user} 39 min apart, SF then Lagos. Physically impossible. Checking the Lagos source IP first.` },
    { type: 'tool-call', tool: 'lookupIpReputation', input: { ip: '102.89.34.7' } },
    { type: 'tool-result', tool: 'lookupIpReputation', output: FIXTURES.ipReputation['102.89.34.7'] },
    { type: 'status', step: 3, of: 8, label: 'enriching' },
    { type: 'reasoning', text: 'Lagos IP is a VPN/anonymizer exit with 3 malicious reports. Pulling this user\u2019s travel baseline.' },
    { type: 'tool-call', tool: 'getUserActivity', input: { user: alert.user } },
    { type: 'tool-result', tool: 'getUserActivity', output: FIXTURES.userActivity['j.reyes'] },
    { type: 'status', step: 5, of: 8, label: 'correlating' },
    { type: 'reasoning', text: 'No prior travel in 90 days and a concurrent active SF session. Checking what the Lagos session did.' },
    { type: 'tool-call', tool: 'querySiemLogs', input: { indicator: alert.user, timeRange: '1h' } },
    { type: 'tool-result', tool: 'querySiemLogs', output: FIXTURES.siemLogs['j.reyes'] },
    { type: 'reasoning', text: 'Lagos session issued an Outlook OAuth token \u2014 consistent with mailbox access after takeover. High confidence this is account compromise.' },
    {
      type: 'verdict',
      verdict: {
        classification: 'malicious',
        confidence: 0.91,
        summary: 'Credential compromise for j.reyes. Login from a flagged VPN exit in Lagos with no travel history, concurrent with an active San Francisco session, followed by an Outlook OAuth token issuance consistent with mailbox takeover.',
        evidence: [
          'Lagos IP 102.89.34.7 flagged as VPN/anonymizer exit, 3 malicious reports',
          'User has 0 travel events in the last 90 days',
          'Concurrent active session from San Francisco (73.162.40.11)',
          'OAuth token issued to Outlook from the Lagos session',
        ],
        recommendedActions: [
          'Suspend active sessions for j.reyes',
          'Force credential reset and re-enroll MFA',
          'Revoke the Outlook OAuth grant',
          'Interview user to confirm no expected VPN use',
        ],
      },
    },
  ];
}

function phishingScript(alert) {
  return [
    { type: 'status', step: 1, of: 8, label: 'triaging alert' },
    { type: 'reasoning', text: `${alert.user} clicked a flagged URL that was released from quarantine. Checking the endpoint criticality and user baseline.` },
    { type: 'tool-call', tool: 'getAssetContext', input: { host: 'LAPTOP-MK22' } },
    { type: 'tool-result', tool: 'getAssetContext', output: FIXTURES.asset['LAPTOP-MK22'] },
    { type: 'status', step: 3, of: 8, label: 'enriching' },
    { type: 'reasoning', text: 'Low-criticality sales endpoint, patched. Checking whether any credentials were submitted or processes spawned post-click.' },
    { type: 'tool-call', tool: 'getUserActivity', input: { user: alert.user } },
    { type: 'tool-result', tool: 'getUserActivity', output: FIXTURES.userActivity['m.okafor'] },
    { type: 'reasoning', text: 'No follow-on auth anomalies and no process activity tied to the click. Credentials do not appear submitted. Treat as suspicious pending user confirmation rather than confirmed compromise.' },
    {
      type: 'verdict',
      verdict: {
        classification: 'suspicious',
        confidence: 0.58,
        summary: 'Phishing link click by m.okafor on a low-criticality, patched endpoint. No credential submission or follow-on activity observed, but the released-from-quarantine URL warrants user confirmation.',
        evidence: [
          'Clicked URL was a credential-harvest lookalike domain',
          'Endpoint LAPTOP-MK22 is low criticality and current on patches',
          'No post-click authentication anomalies for the user',
        ],
        recommendedActions: [
          'Confirm with user whether credentials were entered',
          'Reset password as a precaution',
          'Re-quarantine the sender and sweep mailboxes for the same URL',
        ],
      },
    },
  ];
}

function processScript(alert) {
  return [
    { type: 'status', step: 1, of: 8, label: 'triaging alert' },
    { type: 'reasoning', text: 'Encoded PowerShell spawned by a Word macro on a server. Classic loader pattern. Detonating the hash first.' },
    { type: 'tool-call', tool: 'checkFileHash', input: { hash: 'a3f5c1d9e2b7' } },
    { type: 'tool-result', tool: 'checkFileHash', output: FIXTURES.fileHash.a3f5c1d9e2b7 },
    { type: 'status', step: 3, of: 8, label: 'enriching' },
    { type: 'reasoning', text: 'Hash matches a known Emotet loader with 47 detections. Checking asset criticality and any outbound connections.' },
    { type: 'tool-call', tool: 'getAssetContext', input: { host: 'WIN-SRV-09' } },
    { type: 'tool-result', tool: 'getAssetContext', output: FIXTURES.asset['WIN-SRV-09'] },
    { type: 'tool-call', tool: 'querySiemLogs', input: { indicator: alert.user, timeRange: '15m' } },
    { type: 'tool-result', tool: 'querySiemLogs', output: FIXTURES.siemLogs['s.patel'] },
    { type: 'reasoning', text: 'High-criticality server beaconing to a Tor exit (185.220.101.45) right after the macro. Active malware execution on a critical asset.' },
    {
      type: 'verdict',
      verdict: {
        classification: 'malicious',
        confidence: 0.95,
        summary: 'Active malware execution on high-criticality server WIN-SRV-09. A Word macro spawned encoded PowerShell matching a known Emotet loader, followed by an outbound connection to a Tor exit node.',
        evidence: [
          'File hash a3f5c1d9e2b7 matches Emotet-loader (47 detections)',
          'WIN-SRV-09 is a high-criticality internal server',
          'Outbound connection to Tor exit 185.220.101.45 immediately after spawn',
        ],
        recommendedActions: [
          'Isolate WIN-SRV-09 from the network immediately',
          'Kill the powershell.exe process tree and capture memory',
          'Block 185.220.101.45 at the egress firewall',
          'Begin host forensics and check for lateral movement',
        ],
      },
    },
  ];
}

function benignMfaScript(alert) {
  return [
    { type: 'status', step: 1, of: 8, label: 'triaging alert' },
    { type: 'reasoning', text: `Nine denied MFA pushes for ${alert.user} then idle. Could be fatigue attack or a misbehaving device. Checking the source IP.` },
    { type: 'tool-call', tool: 'lookupIpReputation', input: { ip: '73.162.40.11' } },
    { type: 'tool-result', tool: 'lookupIpReputation', output: FIXTURES.ipReputation['73.162.40.11'] },
    { type: 'reasoning', text: 'Pushes came from the user\u2019s usual residential IP, all denied, no successful auth. Looks like a synced device looping, not an attacker. Confirming no accepted prompt.' },
    { type: 'tool-call', tool: 'getUserActivity', input: { user: alert.user } },
    { type: 'tool-result', tool: 'getUserActivity', output: FIXTURES.userActivity['a.lindqvist'] },
    {
      type: 'verdict',
      verdict: {
        classification: 'benign',
        confidence: 0.82,
        summary: 'MFA push prompts for a.lindqvist originated from the user\u2019s normal residential IP, were all denied, and produced no successful authentication. Pattern is consistent with a looping enrolled device rather than a push-fatigue attack.',
        evidence: [
          'All prompts from the user\u2019s usual residential IP (benign reputation)',
          'Zero successful authentications during the window',
          'No active sessions established',
        ],
        recommendedActions: [
          'Notify user to re-pair or remove the looping authenticator device',
          'No containment required; monitor for any accepted prompt',
        ],
      },
    },
  ];
}

const SCRIPTS = {
  'ALT-4471': maliciousTravelScript,
  'ALT-4472': phishingScript,
  'ALT-4473': processScript,
  'ALT-4474': benignMfaScript,
};

export function getMockScript(alert) {
  const builder = SCRIPTS[alert?.id] || maliciousTravelScript;
  return builder(alert);
}
