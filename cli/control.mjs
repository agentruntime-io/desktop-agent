// SPDX-License-Identifier: Apache-2.0
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDaemon } from './daemon.mjs';
import {
  argsFrom,
  infoFile,
  listInstances,
  normaliseKey,
  parseArgs,
  parsePoint,
  parseRegion,
  readInfo,
  scrollDeltas,
  toolName,
} from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAIN = path.join(__dirname, 'main.mjs');

function request(info, method, urlPath, body, auth = true) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port: info.httpPort,
        path: urlPath,
        method,
        headers: {
          ...(auth ? { authorization: `Bearer ${info.token}` } : {}),
          ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}),
        },
        timeout: 200_000,
      },
      (res) => {
        let buf = '';
        res.on('data', (c) => (buf += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(buf) });
          } catch {
            reject(new Error(`bad response (${res.statusCode}): ${buf.slice(0, 200)}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('daemon request timed out')));
    if (data) req.write(data);
    req.end();
  });
}

async function alive(info) {
  if (!info) return false;
  try {
    const r = await request(info, 'GET', '/health', undefined, false);
    return r.status === 200;
  } catch {
    return false;
  }
}

/** Return daemon info, starting a detached daemon if none is running. */
async function ensureDaemon() {
  let info = readInfo();
  if (await alive(info)) return info;
  const child = spawn(process.execPath, [MAIN, 'daemon', '--detached'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 250));
    info = readInfo();
    if (await alive(info)) return info;
  }
  throw new Error('daemon did not start (run `desktop-agent daemon` to see errors)');
}

export async function callTool(tool, args = {}) {
  const info = await ensureDaemon();
  const r = await request(info, 'POST', '/call', { tool, args });
  if (r.status !== 200) throw new Error(r.json?.error ?? `daemon error ${r.status}`);
  return r.json;
}

// ---- output -----------------------------------------------------------------------------------

function show(out, flags) {
  if (flags.json) {
    console.log(JSON.stringify(out, null, 2));
    return out.isError ? 1 : 0;
  }
  for (const c of out.content) {
    if (c.type === 'image') console.log(`image: ${c.path}`);
    else if (c.type === 'text') {
      try {
        const j = JSON.parse(c.text);
        const { desktopSessionId, humanPaceWarning, ...rest } = j; // server bookkeeping
        console.log(JSON.stringify(rest, null, 2));
      } catch {
        console.log(c.text);
      }
    }
  }
  return out.isError ? 1 : 0;
}

async function run(tool, args, flags) {
  // --focus <title>: focus the target window in the same command (another app can take the foreground between commands).
  if (flags.focus && tool !== 'desktop_focus_window') {
    const f = await callTool('desktop_focus_window', { titleContains: String(flags.focus) });
    if (f.isError || f.structured?.focused === false) {
      console.error(`could not focus a window containing "${flags.focus}"`);
      return show(f, flags) || 1;
    }
  }
  return show(await callTool(tool, args), flags);
}

/** Call a tool and return its structured payload (throws on tool error). */
async function data(tool, args = {}) {
  const out = await callTool(tool, args);
  if (out.isError) {
    throw new Error(out.content.find((c) => c.type === 'text')?.text ?? `${tool} failed`);
  }
  return out.structured ?? {};
}

// ---- commands ---------------------------------------------------------------------------------

export const CONTROL_USAGE = `Control Windows from a shell (no MCP host needed). The first command starts a background daemon
(it moves your REAL cursor and sends REAL keystrokes — test against a scratch window).

  desktop-agent daemon [--http-port n] [--human]    run the daemon in the foreground
  desktop-agent stop                                stop the daemon
  desktop-agent status                              daemon + live MCP server instances (Cursor, Claude, CLI)
  desktop-agent wait [--timeout 60]                 wait until the daemon answers
  desktop-agent tools [--json] [name]               list tools (or show one tool's schema)
  desktop-agent call <tool> [json | key=value ...]  call any tool (desktop_ prefix optional)

Shortcuts (all accept --json and --focus <title> to focus that window first; coordinates are screen pixels, "x y" or "x,y"):
  info | cursor | windows [filter] | snapshot [--shot]
  shot [--out file] [--grid n] [--cursor] [--region l,t,w,h | --window <title> [--restore] | --client <title>]
  focus <title> | window focus <title> | rect [title] | wait-for <title> [--timeout 15]
  move <x> <y> | click <x> <y> [--right|--middle|--double] | dblclick <x> <y> | rclick <x> <y>
  drag <x1> <y1> <x2> <y2> [--right|--middle] | scroll <up|down|left|right> [amount] [--at x,y]
  probe <x> <y> [--shot] | cell <id> --grid n [--origin x,y]
  type <text|-> | press <key>      (press ctrl+s, Enter, alt+tab ...; "-" reads the text from stdin, see README quoting)
  clip read | clip write <text|-> | clip paste
`;

function button(flags) {
  if (flags.right) return 'right';
  if (flags.middle) return 'middle';
  return undefined;
}

/** Text argument: the words joined by spaces, or all of stdin when the only argument is `-` (no shell quoting needed). */
async function textArg(pos) {
  if (pos.length === 1 && pos[0] === '-') {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
  }
  return pos.join(' ');
}

export async function control(cmd, rest) {
  const { pos, flags } = parseArgs(rest);
  switch (cmd) {
    case 'daemon': {
      const info = await runDaemon({
        httpPort: flags['http-port'] ? Number(flags['http-port']) : undefined,
        human: flags.human === true,
      });
      if (!flags.detached) {
        console.log(`desktop-agent daemon: pid ${info.pid}, control port ${info.httpPort}`);
        console.log('Mutating tools are enabled. Ctrl+C to stop.');
      }
      return 'keep-running';
    }
    case 'stop': {
      const info = readInfo();
      if (!(await alive(info))) {
        console.log('daemon is not running');
        return 0;
      }
      await request(info, 'POST', '/stop', {});
      console.log('daemon stopped');
      return 0;
    }
    case 'status': {
      const info = readInfo();
      const running = await alive(info);
      if (!running) console.log('daemon: not running (it starts on the first command)');
      else {
        const out = await callTool('desktop_get_screen_info', {});
        const s = out.structured ?? {};
        console.log(`daemon: running (pid ${info.pid}, control port ${info.httpPort})`);
        console.log(`screen: ${out.isError ? 'ERROR' : `${s.width}x${s.height}, active window: ${s.activeWindowTitle ?? '(none)'}`}`);
        if (out.isError) process.exitCode = 1;
      }
      const instances = listInstances();
      console.log(`mcp servers: ${instances.length} (one per connected host; the daemon runs one itself)`);
      for (const i of instances) {
        const own = info && i.parentPid === info.pid ? ' [daemon]' : '';
        console.log(`  pid ${i.pid}  ${i.client ?? 'unknown client'}${own}  since ${i.startedAt}  mutating=${i.enabled ? 'on' : 'off'}`);
      }
      return running && process.exitCode !== 1 ? 0 : 1;
    }
    case 'wait': {
      const timeout = Number(flags.timeout ?? 60) * 1000;
      const t0 = Date.now();
      let lastErr = 'not started';
      while (Date.now() - t0 < timeout) {
        try {
          const out = await callTool('desktop_get_screen_info', {});
          if (!out.isError) {
            console.log('daemon ready');
            return 0;
          }
        } catch (e) {
          lastErr = String(e?.message ?? e);
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
      console.error(`timed out waiting for the daemon (${lastErr})`);
      return 1;
    }
    case 'tools': {
      const info = await ensureDaemon();
      const r = await request(info, 'GET', '/tools');
      const list = r.json.tools;
      if (pos[0]) {
        const t = list.find((x) => x.name === toolName(pos[0]));
        if (!t) {
          console.error(`no tool "${pos[0]}"`);
          return 1;
        }
        console.log(JSON.stringify(t, null, 2));
        return 0;
      }
      if (flags.json) console.log(JSON.stringify(list, null, 2));
      else for (const t of list) console.log(`${t.name.padEnd(32)} ${(t.description ?? '').split('. ')[0].slice(0, 90)}`);
      return 0;
    }
    case 'call': {
      if (!pos[0]) throw new Error('usage: desktop-agent call <tool> [json | key=value ...]');
      return run(toolName(pos[0]), argsFrom(pos.slice(1)), flags);
    }
    case 'info':
      return run('desktop_get_screen_info', {}, flags);
    case 'cursor':
      return run('desktop_get_cursor', {}, flags);
    case 'windows':
      return run('desktop_list_windows', pos[0] ? { titleContains: pos.join(' ') } : {}, flags);
    case 'snapshot':
      return run('desktop_debug_snapshot', { screenshot: flags.shot === true, ...(pos[0] ? { titleContains: pos.join(' ') } : {}) }, flags);
    case 'focus':
      return run('desktop_focus_window', { titleContains: pos.join(' ') }, flags);
    case 'rect':
      return run('desktop_get_window_client_rect', pos[0] ? { titleContains: pos.join(' ') } : {}, flags);
    case 'wait-for':
      return run('desktop_wait_for', { windowTitleContains: pos.join(' '), timeoutMs: Math.max(500, Number(flags.timeout ?? 15) * 1000) }, flags);
    case 'move': {
      const { x, y } = parsePoint(pos);
      return run('desktop_move_mouse', { x, y }, flags);
    }
    case 'click':
    case 'dblclick':
    case 'rclick': {
      const { x, y } = parsePoint(pos);
      const b = cmd === 'rclick' ? 'right' : button(flags);
      return run('desktop_click', { x, y, ...(b ? { button: b } : {}), ...(cmd === 'dblclick' || flags.double ? { doubleClick: true } : {}) }, flags);
    }
    case 'drag': {
      const a = parsePoint(pos);
      const b = parsePoint(a.rest);
      const btn = button(flags);
      return run('desktop_drag', { fromX: a.x, fromY: a.y, toX: b.x, toY: b.y, ...(btn ? { button: btn } : {}) }, flags);
    }
    case 'scroll': {
      const deltas = scrollDeltas(pos[0], pos[1] ?? 3);
      let at;
      if (flags.at) at = parsePoint([String(flags.at)]);
      else {
        const c = await data('desktop_get_cursor', {});
        at = { x: c.x, y: c.y };
      }
      return run('desktop_scroll', { x: at.x, y: at.y, ...deltas }, flags);
    }
    case 'probe': {
      const { x, y } = parsePoint(pos);
      return run('desktop_probe_click', { x, y, ...(flags.shot ? { screenshot: true } : {}), ...(flags.grid ? { gridStep: Number(flags.grid) } : {}) }, flags);
    }
    case 'cell': {
      if (!pos[0] || !flags.grid) throw new Error('usage: desktop-agent cell <id> --grid <step> [--origin x,y]');
      const o = flags.origin ? parsePoint([String(flags.origin)]) : undefined;
      return run('desktop_resolve_grid_cell', { cellId: pos[0], gridStep: Number(flags.grid), ...(o ? { originX: o.x, originY: o.y } : {}) }, flags);
    }
    case 'type':
      return run('desktop_type_text', { text: await textArg(pos) }, flags);
    case 'press':
      return run('desktop_press_key', { key: normaliseKey(pos.join('+')) }, flags);
    case 'shot': {
      const args = {};
      if (flags.grid) args.gridStep = Number(flags.grid);
      if (flags.cursor) args.showCursor = true;
      if (flags.region) Object.assign(args, parseRegion(String(flags.region)));
      else if (flags.window) {
        // PrintWindow capture: works when the window is covered; minimised windows need --restore.
        args.windowTitleContains = String(flags.window);
        if (flags.restore) args.restoreIfMinimized = true;
      } else if (flags.client) {
        const r = await data('desktop_get_window_client_rect', { titleContains: String(flags.client) });
        if (!r.found || !r.clientRect) throw new Error(`no window with title containing "${flags.client}"`);
        // clientRect is client-relative (left/top 0); the screen origin is clientScreenX/Y.
        Object.assign(args, { left: r.clientScreenX, top: r.clientScreenY, width: r.clientRect.width, height: r.clientRect.height });
      }
      const out = await callTool('desktop_screenshot', args);
      const img = out.content.find((c) => c.type === 'image');
      if (!img) return show(out, flags);
      let file = img.path;
      if (flags.out) {
        fs.copyFileSync(img.path, String(flags.out));
        file = path.resolve(String(flags.out));
      }
      if (flags.json) {
        console.log(JSON.stringify({ ...out, content: out.content.map((c) => (c.type === 'image' ? { ...c, path: file } : c)) }, null, 2));
      } else console.log(`image: ${file}`);
      return 0;
    }
    case 'window':
      if (pos[0] === 'focus') return run('desktop_focus_window', { titleContains: pos.slice(1).join(' ') }, flags);
      if (pos[0] === 'list') return run('desktop_list_windows', pos[1] ? { titleContains: pos.slice(1).join(' ') } : {}, flags);
      throw new Error('usage: desktop-agent window focus <title> | window list [filter]');
    case 'clip':
      if (pos[0] === 'read') return run('desktop_clipboard_get', {}, flags);
      if (pos[0] === 'write') return run('desktop_clipboard_set', { text: await textArg(pos.slice(1)) }, flags);
      if (pos[0] === 'paste') return run('desktop_clipboard_paste', {}, flags);
      throw new Error('usage: desktop-agent clip read | clip write <text> | clip paste');
    default:
      return undefined;
  }
}

export const CONTROL_COMMANDS = new Set([
  'daemon', 'stop', 'status', 'wait', 'tools', 'call', 'info', 'cursor', 'windows', 'snapshot', 'focus', 'rect', 'wait-for',
  'move', 'click', 'dblclick', 'rclick', 'drag', 'scroll', 'probe', 'cell', 'type', 'press', 'shot', 'window', 'clip',
]);

export { infoFile };
