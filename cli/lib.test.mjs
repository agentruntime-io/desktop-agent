// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  argsFrom,
  arHome,
  flatten,
  freePort,
  infoFile,
  listInstances,
  normaliseKey,
  parseArgs,
  parseInfo,
  parsePoint,
  parseRegion,
  scrollDeltas,
  toolName,
} from './lib.mjs';

describe('parseArgs', () => {
  it('splits positionals and flags', () => {
    expect(parseArgs(['640', '400', '--right', '--out', 'a.png', '--grid=100'])).toEqual({
      pos: ['640', '400'],
      flags: { right: true, out: 'a.png', grid: 100 },
    });
  });
  it('treats negative numbers as positionals', () => {
    expect(parseArgs(['click', '-5', '10']).pos).toEqual(['click', '-5', '10']);
  });
  it('keeps = inside inline values', () => {
    expect(parseArgs(['--at=1,2=3']).flags.at).toBe('1,2=3');
  });
});

describe('argsFrom', () => {
  it('parses JSON and key=value', () => {
    expect(argsFrom(['{"x":1}'])).toEqual({ x: 1 });
    expect(argsFrom(['x=640', 'text=hi there', 'double=true'])).toEqual({ x: 640, text: 'hi there', double: true });
  });
  it('rejects garbage', () => {
    expect(() => argsFrom(['nope'])).toThrow(/key=value/);
  });
});

describe('toolName', () => {
  it('adds the prefix once', () => {
    expect(toolName('click')).toBe('desktop_click');
    expect(toolName('desktop_click')).toBe('desktop_click');
  });
});

describe('parsePoint', () => {
  it('accepts "x y", "x,y" and "x, y"', () => {
    expect(parsePoint(['640', '400'])).toEqual({ x: 640, y: 400, rest: [] });
    expect(parsePoint(['640,400'])).toEqual({ x: 640, y: 400, rest: [] });
    expect(parsePoint(['640,', '400'])).toEqual({ x: 640, y: 400, rest: [] });
  });
  it('returns the remaining positionals (drag uses two points)', () => {
    const a = parsePoint(['1', '2', '30', '40']);
    expect(a.rest).toEqual(['30', '40']);
    expect(parsePoint(a.rest)).toMatchObject({ x: 30, y: 40 });
  });
  it('supports negative and fractional coordinates (multi-monitor)', () => {
    expect(parsePoint(['-1920,100.5'])).toMatchObject({ x: -1920, y: 100.5 });
  });
  it('throws on bad input', () => {
    expect(() => parsePoint([])).toThrow();
    expect(() => parsePoint(['10'])).toThrow(/screen coordinates/);
    expect(() => parsePoint(['a', 'b'])).toThrow();
  });
});

describe('parseRegion', () => {
  it('parses l,t,w,h', () => {
    expect(parseRegion('10,20,300,200')).toEqual({ left: 10, top: 20, width: 300, height: 200 });
  });
  it('rejects wrong arity and non-positive size', () => {
    expect(() => parseRegion('1,2,3')).toThrow(/left,top,width,height/);
    expect(() => parseRegion('1,2,0,5')).toThrow(/positive/);
  });
});

describe('scrollDeltas', () => {
  it('uses the server convention (deltaY positive = up)', () => {
    expect(scrollDeltas('up', 2)).toEqual({ deltaY: 2 });
    expect(scrollDeltas('down')).toEqual({ deltaY: -3 });
    expect(scrollDeltas('left', 1)).toEqual({ deltaX: -1 });
    expect(scrollDeltas('right', 4)).toEqual({ deltaX: 4 });
  });
  it('rejects bad direction and amount', () => {
    expect(() => scrollDeltas('sideways')).toThrow();
    expect(() => scrollDeltas('up', 0)).toThrow();
  });
});

describe('normaliseKey', () => {
  it('lower-cases named keys and trims', () => {
    expect(normaliseKey('Ctrl + Shift+T')).toBe('ctrl+shift+T');
    expect(normaliseKey('Enter')).toBe('enter');
    expect(normaliseKey('alt+TAB')).toBe('alt+tab');
  });
  it('rejects empty', () => {
    expect(() => normaliseKey('')).toThrow();
  });
});

describe('daemon info', () => {
  it('parses a valid file', () => {
    const i = parseInfo(JSON.stringify({ pid: 1, httpPort: 18895, token: 'abc' }));
    expect(i?.httpPort).toBe(18895);
  });
  it('returns null for corrupt / incomplete files', () => {
    expect(parseInfo('not json')).toBeNull();
    expect(parseInfo('{}')).toBeNull();
    expect(parseInfo(JSON.stringify({ httpPort: 1, token: '' }))).toBeNull();
    expect(parseInfo(JSON.stringify({ httpPort: 'x', token: 'a' }))).toBeNull();
    expect(parseInfo('null')).toBeNull();
  });
  it('resolves paths from DESKTOP_AUTOMATION_HOME', () => {
    expect(arHome({ DESKTOP_AUTOMATION_HOME: 'C:/x' })).toBe('C:/x');
    expect(path.basename(infoFile({ DESKTOP_AUTOMATION_HOME: 'C:/x' }))).toBe('daemon.json');
  });
});

describe('listInstances', () => {
  it('lists live instances and prunes stale ones', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'da-inst-'));
    fs.writeFileSync(path.join(dir, '10.json'), JSON.stringify({ pid: 10, startedAt: '2026-01-02' }));
    fs.writeFileSync(path.join(dir, '20.json'), JSON.stringify({ pid: 20, startedAt: '2026-01-01' }));
    fs.writeFileSync(path.join(dir, 'bad.json'), 'nope');
    const live = listInstances(dir, (pid) => pid === 10 || pid === 20 ? pid === 10 : false);
    expect(live.map((i) => i.pid)).toEqual([10]);
    expect(fs.existsSync(path.join(dir, '20.json'))).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('returns [] when the directory is missing', () => {
    expect(listInstances(path.join(os.tmpdir(), 'does-not-exist-da'), () => true)).toEqual([]);
  });
});

describe('flatten', () => {
  it('writes images to disk and strips base64 from structured output', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'da-out-'));
    const counter = { n: 0 };
    const b64 = Buffer.from('png-bytes').toString('base64');
    const out = flatten(
      {
        content: [
          { type: 'text', text: '{"ok":1}' },
          { type: 'image', data: b64, mimeType: 'image/png' },
        ],
        structuredContent: { screenshot: { dataBase64: b64, width: 1 } },
      },
      dir,
      counter
    );
    const img = out.content.find((c) => c.type === 'image');
    expect(img.path.endsWith('.png')).toBe(true);
    expect(fs.readFileSync(img.path).toString()).toBe('png-bytes');
    expect(out.structured.screenshot.dataBase64).toMatch(/base64 chars/);
    expect(out.isError).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('preserves isError', () => {
    expect(flatten({ isError: true, content: [{ type: 'text', text: 'x' }] }, os.tmpdir(), { n: 0 }).isError).toBe(true);
  });
});

describe('freePort', () => {
  it('returns a usable port', async () => {
    const p = await freePort(18950);
    expect(p).toBeGreaterThanOrEqual(18950);
  });
});
