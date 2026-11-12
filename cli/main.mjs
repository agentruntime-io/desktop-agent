#!/usr/bin/env node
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

Options:
  --cursor / --no-cursor    (default: cursor on)
  --claude / --no-claude    (default: claude on)

Examples:
  npx @agentruntime-labs/desktop-agent install
  desktop-agent install --cursor
`);
}

function parseFlags(argv) {
  const flags = { cursor: true, claude: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cursor') flags.cursor = true;
    else if (a === '--no-cursor') flags.cursor = false;
    else if (a === '--claude') flags.claude = true;
    else if (a === '--no-claude') flags.claude = false;
    else if (a === '--help' || a === '-h') return { help: true };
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
    applyDesktopServer(doc, { nodeExe, mainJs: SERVER_MAIN, remove: false });
    writeMcpFile(t.path, doc);
    console.log(`Updated ${t.label}: ${t.path}`);
  }
  console.log(`
Next: restart Cursor / Claude Desktop, then try "desktop_get_screen_info" in chat.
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
  process.exit(ok ? 0 : 1);
}

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === '--help' || cmd === '-h') {
  usage();
  process.exit(cmd ? 0 : 1);
}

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
  default:
    console.error(`Unknown command: ${cmd}`);
    usage();
    process.exit(1);
}
