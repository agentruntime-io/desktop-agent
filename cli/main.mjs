#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyDesktopServer, readMcpFile, writeMcpFile, MCP_SERVER_KEY } from './mcp.mjs';
import { listTargetPaths } from './hosts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SERVER_MAIN = path.join(REPO_ROOT, 'dist', 'main.js');

function usage() {
  console.log(`desktop-agent — install the desktop MCP server for Cursor / Claude (Windows)

Usage:
  desktop-agent install [options]
  desktop-agent uninstall [options]
  desktop-agent doctor
  desktop-agent paths
  desktop-agent status | windows | shot | click | call <tool> ...   control Windows from a shell (see: desktop-agent help-control)

Options:
  --cursor / --no-cursor    Wire Cursor (~/.cursor/mcp.json)     (default: on)
  --claude / --no-claude    Wire Claude Desktop                  (default: on)
  --read-only               Install WITHOUT enabling mouse/keyboard/clipboard/focus tools
                            (default: they are enabled; see docs/SAFETY.md)
  --port / --cursor-port / --claude-port <n>
                            Accepted for browser-agent compatibility; ignored (no socket: each host
                            spawns its own stdio server, so any number of hosts can be connected)

Examples:
  npx @agentruntime-labs/desktop-agent install
  desktop-agent install --no-claude
  desktop-agent uninstall --claude
`);
}

function parseFlags(argv) {
  const flags = { cursor: true, claude: true, portIgnored: false, readOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cursor') flags.cursor = true;
    else if (a === '--no-cursor') flags.cursor = false;
    else if (a === '--claude') flags.claude = true;
    else if (a === '--no-claude') flags.claude = false;
    else if (a === '--read-only') flags.readOnly = true;
    else if (a === '--port' || a === '--cursor-port' || a === '--claude-port') {
      i++; // value ignored
      flags.portIgnored = true;
    } else if (a === '--help' || a === '-h') return { help: true };
  }
  return flags;
}

function cmdInstall(flags) {
  if (process.platform !== 'win32') {
    console.error('desktop-agent requires Windows (Win32 input).');
    process.exit(1);
  }
  if (!fs.existsSync(SERVER_MAIN)) {
    console.error(`MCP server not built.\n  Missing: ${SERVER_MAIN}\n  Run: npm install && npm run build`);
    process.exit(1);
  }
  const targets = listTargetPaths(flags);
  if (targets.length === 0) {
    console.error('Pick at least one host: --cursor and/or --claude');
    process.exit(1);
  }
  const nodeExe = process.execPath;
  for (const t of targets) {
    const doc = readMcpFile(t.path);
    applyDesktopServer(doc, { nodeExe, mainJs: SERVER_MAIN, remove: false, readOnly: flags.readOnly });
    writeMcpFile(t.path, doc);
    console.log(`Updated ${t.label}: ${t.path}`);
  }
  console.log(
    flags.readOnly
      ? '\nRead-only install: screenshots and window/clipboard reads only. Re-run without --read-only to let agents click and type.'
      : '\nNOTE: mouse, keyboard, clipboard and window-focus tools are ENABLED. An agent in these hosts can control your real desktop.\n      Install with --read-only to disable them, or set DESKTOP_AUTOMATION_BLOCKED_TITLES to protect windows. See docs/SAFETY.md.'
  );
  if (flags.portIgnored) console.log('Note: port flags are ignored — desktop-agent has no socket (every host runs its own server).');
  console.log(`
Next: restart Cursor / Claude Desktop, then try "desktop_get_screen_info" in chat.
Without an MCP host: desktop-agent windows | desktop-agent shot   (see: desktop-agent help-control)
`);
}

function cmdUninstall(flags) {
  const targets = listTargetPaths(flags);
  for (const t of targets) {
    const doc = readMcpFile(t.path);
    applyDesktopServer(doc, { remove: true });
    writeMcpFile(t.path, doc);
    console.log(`Removed ${MCP_SERVER_KEY} from ${t.label}: ${t.path}`);
  }
}

function cmdDoctor() {
  if (process.platform !== 'win32') {
    console.warn('Platform: not Windows — server is Windows-only.');
  }
  const ok = fs.existsSync(SERVER_MAIN);
  console.log(`Repo root:  ${REPO_ROOT}`);
  console.log(`MCP server: ${SERVER_MAIN} ${ok ? 'OK' : 'MISSING (npm run build)'}`);
  console.log(`Node:       ${process.version}`);
  process.exit(ok ? 0 : 1);
}

function cmdPaths() {
  console.log(
    JSON.stringify(
      {
        repoRoot: REPO_ROOT,
        serverMain: SERVER_MAIN,
        targets: listTargetPaths({ cursor: true, claude: true }),
      },
      null,
      2
    )
  );
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'help-control') {
  const { CONTROL_USAGE } = await import('./control.mjs');
  console.log(CONTROL_USAGE);
  process.exit(0);
}
if (!cmd || cmd === '--help' || cmd === '-h') {
  usage();
  process.exit(cmd ? 0 : 1);
}

const CONTROL = new Set([
  'daemon', 'stop', 'status', 'wait', 'tools', 'call', 'info', 'cursor', 'windows', 'snapshot', 'focus', 'rect', 'wait-for',
  'move', 'click', 'dblclick', 'rclick', 'drag', 'scroll', 'probe', 'cell', 'type', 'press', 'shot', 'window', 'clip',
]);
if (CONTROL.has(cmd)) {
  const { control } = await import('./control.mjs');
  try {
    const code = await control(cmd, rest);
    if (code === 'keep-running') {
      // daemon: stay alive; the HTTP server and child process keep the event loop busy.
    } else process.exit(code ?? 0);
  } catch (e) {
    console.error(`desktop-agent ${cmd}: ${e?.message ?? e}`);
    process.exit(1);
  }
} else {
  const flags = parseFlags(rest);
  if (flags.help) {
    usage();
    process.exit(0);
  }
  switch (cmd) {
    case 'install':
      cmdInstall(flags);
      break;
    case 'uninstall':
      cmdUninstall(flags);
      break;
    case 'doctor':
      cmdDoctor();
      break;
    case 'paths':
      cmdPaths();
      break;
    default:
      console.error(`Unknown command: ${cmd}`);
      usage();
      process.exit(1);
  }
}
