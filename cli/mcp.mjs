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

export function serverEntry(nodeExe, mainJs) {
  return {
    command: nodeExe,
    args: [path.normalize(mainJs)],
    env: {
      DESKTOP_AUTOMATION_ENABLED: '1',
      DESKTOP_AUTOMATION_HUMAN_LIKE: '1',
    },
  };
}

export function applyDesktopServer(doc, { nodeExe, mainJs, remove }) {
  if (remove) {
    delete doc.mcpServers[MCP_SERVER_KEY];
  } else {
    doc.mcpServers[MCP_SERVER_KEY] = serverEntry(nodeExe, mainJs);
  }
  return doc;
}
