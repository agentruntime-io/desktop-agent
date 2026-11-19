// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function cursorConfigPath() {
  return path.join(os.homedir(), '.cursor', 'mcp.json');
}

export function claudeConfigPaths() {
  const out = [];
  const roaming = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const classic = path.join(roaming, 'Claude', 'claude_desktop_config.json');
  if (fs.existsSync(path.dirname(classic))) out.push(classic);

  const packages = path.join(process.env.LOCALAPPDATA || '', 'Packages');
  if (fs.existsSync(packages)) {
    for (const name of fs.readdirSync(packages)) {
      if (!name.startsWith('Claude_')) continue;
      const p = path.join(
        packages,
        name,
        'LocalCache',
        'Roaming',
        'Claude',
        'claude_desktop_config.json'
      );
      if (fs.existsSync(path.dirname(p))) out.push(p);
    }
  }
  return [...new Set(out)];
}

export function listTargetPaths({ cursor, claude }) {
  const paths = [];
  if (cursor) paths.push({ label: 'Cursor', path: cursorConfigPath() });
  if (claude) {
    const claudePaths = claudeConfigPaths();
    if (claudePaths.length === 0) {
      const roaming = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
      paths.push({
        label: 'Claude',
        path: path.join(roaming, 'Claude', 'claude_desktop_config.json'),
      });
    } else {
      for (const p of claudePaths) paths.push({ label: 'Claude', path: p });
    }
  }
  return paths;
}
