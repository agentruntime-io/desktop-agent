// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { applyDesktopServer, MCP_SERVER_KEY, serverEntry } from './mcp.mjs';

describe('host entry', () => {
  it('enables mutating tools by default', () => {
    const e = serverEntry('node.exe', 'C:/x/dist/main.js');
    expect(e.env.DESKTOP_AUTOMATION_ENABLED).toBe('1');
    expect(e.command).toBe('node.exe');
  });
  it('--read-only omits the enable flag', () => {
    const e = serverEntry('node.exe', 'C:/x/dist/main.js', { readOnly: true });
    expect(e.env.DESKTOP_AUTOMATION_ENABLED).toBeUndefined();
  });
  it('applies and removes the server key, keeping other servers', () => {
    const doc = { mcpServers: { other: { command: 'x' } } };
    applyDesktopServer(doc, { nodeExe: 'n', mainJs: 'm', readOnly: true });
    expect(Object.keys(doc.mcpServers).sort()).toEqual(['other', MCP_SERVER_KEY].sort());
    applyDesktopServer(doc, { remove: true });
    expect(doc.mcpServers).toEqual({ other: { command: 'x' } });
  });
});
