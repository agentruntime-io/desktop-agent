// SPDX-License-Identifier: Apache-2.0
import { randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { arHome, flatten, freePort, infoFile, outDir } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_MAIN = path.resolve(__dirname, '..', 'dist', 'main.js');

export async function runDaemon(opts = {}) {
  if (process.platform !== 'win32') throw new Error('desktop-agent requires Windows (Win32 input).');
  if (!fs.existsSync(SERVER_MAIN)) {
    throw new Error(`Server not built: ${SERVER_MAIN} (run npm run build)`);
  }
  const httpPort = opts.httpPort ?? (await freePort(18895));
  const dir = opts.out ?? outDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(arHome(), { recursive: true });
  const token = randomBytes(16).toString('hex');

  // Typing a CLI command is the explicit opt-in for mutating tools; human-like pacing is opt-in via --human.
  const env = { ...process.env, DESKTOP_AUTOMATION_ENABLED: '1', DESKTOP_AUTOMATION_CLIENT: 'desktop-agent-cli' };
  if (opts.human) env.DESKTOP_AUTOMATION_HUMAN_LIKE = '1';
  else if (env.DESKTOP_AUTOMATION_HUMAN_LIKE === undefined) env.DESKTOP_AUTOMATION_HUMAN_LIKE = '0';
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER_MAIN],
    env,
    stderr: 'ignore',
  });
  const client = new Client({ name: 'desktop-agent-cli', version: '0.3.0' });
  await client.connect(transport);
  const { tools } = await client.listTools();

  const counter = { n: 0 };
  const server = http.createServer(async (req, res) => {
    const send = (code, obj) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (req.method === 'GET' && req.url === '/health') {
      return send(200, { ok: true, pid: process.pid, tools: tools.length });
    }
    const want = Buffer.from(`Bearer ${token}`);
    const got = Buffer.from(String(req.headers.authorization ?? ''));
    if (got.length !== want.length || !timingSafeEqual(got, want)) {
      return send(401, { error: 'unauthorized' });
    }
    if (req.method === 'GET' && req.url === '/tools') {
      return send(200, {
        tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
      });
    }
    if (req.method === 'POST' && req.url === '/stop') {
      send(200, { ok: true });
      setTimeout(shutdown, 50);
      return;
    }
    if (req.method === 'POST' && req.url === '/call') {
      let body = '';
      for await (const chunk of req) body += chunk;
      try {
        const { tool, args } = JSON.parse(body);
        const r = await client.callTool({ name: tool, arguments: args ?? {} }, undefined, { timeout: 180_000 });
        return send(200, flatten(r, dir, counter));
      } catch (e) {
        return send(500, { error: String(e?.message ?? e) });
      }
    }
    send(404, { error: 'not found' });
  });
  await new Promise((resolve) => server.listen(httpPort, '127.0.0.1', resolve));

  const info = { pid: process.pid, httpPort, token, outDir: dir, startedAt: new Date().toISOString() };
  fs.writeFileSync(infoFile(), JSON.stringify(info, null, 2), { mode: 0o600 });

  async function shutdown() {
    try {
      fs.unlinkSync(infoFile());
    } catch {
      /* already gone */
    }
    await client.close().catch(() => undefined);
    server.close();
    process.exit(0);
  }
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, shutdown);
  return info;
}
