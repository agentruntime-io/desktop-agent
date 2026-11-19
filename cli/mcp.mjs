// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';

export function readMcpFile(filePath) {
  if (!fs.existsSync(filePath)) return { mcpServers: {} };
  const raw = fs.readFileSync(filePath, 'utf8');
  if (!raw.trim()) return { mcpServers: {} };
  const doc = JSON.parse(raw);
  return doc?.mcpServers ? { mcpServers: { ...doc.mcpServers } } : { mcpServers: {} };
}

export function writeMcpFile(filePath, doc) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (fs.existsSync(filePath)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15);
    fs.copyFileSync(filePath, `${filePath}.bak-${stamp}`);
  }
  fs.writeFileSync(filePath, `${JSON.stringify({ mcpServers: doc.mcpServers }, null, 2)}\n`, 'utf8');
}

export const MCP_SERVER_KEY = 'desktop-automation';

/**
 * Host entry for the MCP server. By default mutating tools (mouse, keyboard, clipboard, focus) are ENABLED so the
 * agent can actually act; readOnly omits DESKTOP_AUTOMATION_ENABLED, leaving only the read-only tools.
 */
export function serverEntry(nodeExe, mainJs, { readOnly = false } = {}) {
  const env = readOnly
    ? { DESKTOP_AUTOMATION_HUMAN_LIKE: '1' }
    : { DESKTOP_AUTOMATION_ENABLED: '1', DESKTOP_AUTOMATION_HUMAN_LIKE: '1' };
  return { command: nodeExe, args: [path.normalize(mainJs)], env };
}

export function applyDesktopServer(doc, { nodeExe, mainJs, remove, readOnly }) {
  if (remove) {
    delete doc.mcpServers[MCP_SERVER_KEY];
  } else {
    doc.mcpServers[MCP_SERVER_KEY] = serverEntry(nodeExe, mainJs, { readOnly });
  }
  return doc;
}
