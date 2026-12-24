// Exact acpx and adapter versions pinned for each isSWF release. tooling/host-tests mirrors them in package.json and its lockfile.
export const ACPX_PINS = {
  acpx: { name: 'acpx', version: '0.27.4', bin: 'acpx' },
  adapters: {
    claude: { name: '@agentclientprotocol/claude-agent-acp', version: '0.119.2', bin: 'claude-agent-acp' },
    pi: { name: 'pi-acp', version: '0.0.36', bin: 'pi-acp' },
    codex: { name: '@agentclientprotocol/codex-acp', version: '2.17.0', bin: 'codex-acp' },
  },
};
