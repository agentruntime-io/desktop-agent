// SPDX-License-Identifier: Apache-2.0
// Pure helpers shared by the CLI (arg parsing, daemon info, coordinates, output flattening). No side effects on import.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

// ---- paths ------------------------------------------------------------------------------------

export function arHome(env = process.env) {
  return env.DESKTOP_AUTOMATION_HOME || path.join(os.homedir(), '.ar_desktop');
}
export function infoFile(env = process.env) {
  return path.join(arHome(env), 'daemon.json');
}
export function outDir(env = process.env) {
  return path.join(arHome(env), 'cli-out');
}
export function instancesDir(env = process.env) {
  return path.join(arHome(env), 'instances');
}

// ---- arg parsing ------------------------------------------------------------------------------

export function parseValue(v) {
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}

/** Split argv into positionals and --flags (--flag value, --flag=value, --bool). A bare negative number is a value. */
export function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
      if (inline !== undefined) flags[k] = parseValue(inline);
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[k] = parseValue(argv[++i]);
      else flags[k] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

/** `{"a":1}` or key=value pairs -> object. */
export function argsFrom(rest) {
  if (rest.length === 1 && rest[0].trim().startsWith('{')) return JSON.parse(rest[0]);
  const o = {};
  for (const r of rest) {
    const i = r.indexOf('=');
    if (i < 1) throw new Error(`expected key=value or a JSON object, got "${r}"`);
    o[r.slice(0, i)] = parseValue(r.slice(i + 1));
  }
  return o;
}

/** Tool name with the desktop_ prefix. */
export function toolName(name) {
  return name.startsWith('desktop_') ? name : `desktop_${name}`;
}

// ---- coordinates & keys -----------------------------------------------------------------------

/**
 * Parse screen coordinates from positionals: ["640","400"], ["640,400"] or ["640,","400"].
 * Returns { x, y, rest } where rest is the remaining positionals.
 */
export function parsePoint(pos) {
  if (pos.length === 0) throw new Error('expected screen coordinates: <x> <y> or <x,y>');
  const first = String(pos[0]);
  const m = /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/.exec(first);
  if (m) return { x: Number(m[1]), y: Number(m[2]), rest: pos.slice(1) };
  const x = Number(first.replace(/,$/, ''));
  const y = Number(pos[1]);
  if (pos.length < 2 || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`expected screen coordinates: <x> <y> or <x,y>, got "${pos.slice(0, 2).join(' ')}"`);
  }
  return { x, y, rest: pos.slice(2) };
}

/** "left,top,width,height" -> { left, top, width, height } */
export function parseRegion(s) {
  const parts = String(s).split(/[,x\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`region must be left,top,width,height (got "${s}")`);
  }
  const [left, top, width, height] = parts;
  if (width <= 0 || height <= 0) throw new Error('region width and height must be positive');
  return { left, top, width, height };
}

/** Wheel deltas for `scroll <dir> [amount]`. deltaY positive = up, deltaX positive = right (server convention). */
export function scrollDeltas(direction, amount = 3) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`scroll amount must be a positive number (got "${amount}")`);
  switch (String(direction ?? 'down').toLowerCase()) {
    case 'up': return { deltaY: n };
    case 'down': return { deltaY: -n };
    case 'left': return { deltaX: -n };
    case 'right': return { deltaX: n };
    default: throw new Error(`scroll direction must be up|down|left|right (got "${direction}")`);
  }
}

/** Normalise a key combo like "Ctrl + Shift+T" -> "ctrl+shift+t". Single characters keep their case. */
export function normaliseKey(key) {
  const parts = String(key).split('+').map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 0) throw new Error('key is required');
  return parts.map((p) => (p.length === 1 ? p : p.toLowerCase())).join('+');
}

// ---- daemon info ------------------------------------------------------------------------------

/** Parse + validate daemon.json contents; null when missing/corrupt/incomplete. */
export function parseInfo(raw) {
  try {
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object') return null;
    if (!Number.isInteger(j.httpPort) || j.httpPort <= 0) return null;
    if (typeof j.token !== 'string' || j.token.length === 0) return null;
    return j;
  } catch {
    return null;
  }
}

export function readInfo(file = infoFile()) {
  try {
    return parseInfo(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** True if a process with this pid exists (signal 0 probe). */
export function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === 'EPERM';
  }
}

/** Live MCP server instances registered by src/instances.ts; stale files are pruned. */
export function listInstances(dir = instancesDir(), alive = pidAlive) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.json')) continue;
    const f = path.join(dir, n);
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (alive(j.pid)) out.push(j);
      else fs.unlinkSync(f);
    } catch {
      /* unreadable or already gone */
    }
  }
  return out.sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
}

/** First free TCP port at or above `start` on 127.0.0.1. */
export async function freePort(start, span = 40) {
  const tryPort = (p) =>
    new Promise((resolve) => {
      const s = net.createServer();
      s.once('error', () => resolve(false));
      s.once('listening', () => s.close(() => resolve(true)));
      s.listen(p, '127.0.0.1');
    });
  for (let p = start; p < start + span; p++) {
    if (await tryPort(p)) return p;
  }
  throw new Error(`no free port in ${start}-${start + span - 1}`);
}

// ---- output -----------------------------------------------------------------------------------

/** Turn an MCP tool result into JSON-friendly output; images are written to `dir` and replaced by a path. */
export function flatten(result, dir, counter) {
  const out = { isError: result.isError === true, content: [] };
  for (const c of result.content ?? []) {
    if (c.type === 'image') {
      const ext = c.mimeType === 'image/png' ? 'png' : 'jpg';
      const file = path.join(dir, `shot-${Date.now()}-${counter.n++}.${ext}`);
      fs.writeFileSync(file, Buffer.from(c.data, 'base64'));
      out.content.push({ type: 'image', path: file });
    } else if (c.type === 'text') {
      out.content.push({ type: 'text', text: c.text });
    }
  }
  if (result.structuredContent) {
    out.structured = JSON.parse(
      JSON.stringify(result.structuredContent, (k, v) =>
        k === 'dataBase64' && typeof v === 'string' ? `<${v.length} base64 chars, see image path>` : v
      )
    );
  }
  return out;
}
