// SPDX-License-Identifier: Apache-2.0
/**
 * Live test of the desktop agent (real OS mouse/keyboard/clipboard/screenshot, Windows).
 * Safe target: a headed managed Chromium window showing a local fixture page, so nothing in the user's
 * own apps is touched. Also verifies the hybrid flow: browser_get_element_screen_rect -> desktop_click.
 *   node scripts/live-desktop-test.mjs
 * NOTE: this moves the real cursor and types for a few seconds — don't touch mouse/keyboard while it runs.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopMain = path.resolve(here, '../dist/main.js');
const browserMain = path.resolve(here, '../../browser-agent/server/dist/main.js');

const PAGE = `<!doctype html><title>AR-DESKTOP-TEST</title>
<body style="margin:0;font:16px sans-serif">
<button id="btn" style="position:absolute;left:40px;top:40px;width:160px;height:50px">Click target</button>
<textarea id="ta" style="position:absolute;left:40px;top:120px;width:420px;height:90px"></textarea>
<div id="box" style="position:absolute;left:40px;top:240px;width:300px;height:100px;overflow:auto;border:1px solid #444"><div style="height:1200px">scroll me</div></div>
<div id="drag" style="position:absolute;left:400px;top:240px;width:200px;height:100px;background:#cde;user-select:none">drag area</div>
<pre id="log" style="position:absolute;left:40px;top:370px"></pre>
<script>
const L=(s)=>{document.getElementById('log').textContent+=s+'\\n'};
const b=document.getElementById('btn');
b.onclick=()=>L('click');
b.ondblclick=()=>L('dblclick');
b.oncontextmenu=(e)=>{e.preventDefault();L('rightclick')};
document.getElementById('box').addEventListener('scroll',e=>L('scrolled:'+(e.target.scrollTop>0)));
const d=document.getElementById('drag');let down=null;
d.onmousedown=e=>{down=[e.clientX,e.clientY]};
document.onmouseup=e=>{if(down){L('drag:'+Math.round(e.clientX-down[0])+','+Math.round(e.clientY-down[1]));down=null}};
document.getElementById('ta').addEventListener('keydown',e=>{if(e.key==='Escape')L('esc')});
</script></body>`;
const server = http.createServer((_, res) => (res.setHeader('content-type', 'text/html'), res.end(PAGE)));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const checks = [];
const touched = new Set();
const check = (name, ok, detail = '') => {
    checks.push({ name, ok });
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? '  — ' + String(detail).replace(/\s+/g, ' ').slice(0, 110) : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect(args, env) {
    const transport = new StdioClientTransport({ command: process.execPath, args, env: { ...process.env, ...env }, stderr: 'pipe' });
    transport.stderr?.on('data', (d) => process.env.LIVE_VERBOSE && process.stderr.write(`  [srv] ${d}`));
    const client = new Client({ name: 'live-desktop', version: '0.0.1' });
    await client.connect(transport);
    const call = async (name, a = {}) => {
        touched.add(name);
        try {
            const res = await client.callTool({ name, arguments: a });
            const text = res.content?.find((c) => c.type === 'text')?.text;
            let data = res.structuredContent;
            if (!data) {
                try {
                    data = JSON.parse(text);
                } catch {
                    data = { raw: text };
                }
            }
            return { ...data, __error: !!res.isError, __text: text, __images: (res.content ?? []).filter((c) => c.type === 'image').length,
                __imageMime: (res.content ?? []).find((c) => c.type === 'image')?.mimeType };
        } catch (e) {
            return { __error: true, __text: String(e) };
        }
    };
    return { client, call };
}

const desk = await connect([desktopMain], { DESKTOP_AUTOMATION_ENABLED: '1', DESKTOP_AUTOMATION_HUMAN_LIKE: '0' });
const br = await connect([browserMain, '--managed'], {
    BROWSER_AUTOMATION_DRIVER: 'managed',
    BROWSER_AUTOMATION_HEADED: '1',
    BROWSER_AUTOMATION_ALLOW_EVAL: '1',
    BROWSER_AUTOMATION_SESSION_LOG: '0'
});
const { tools: deskTools } = await desk.client.listTools();
const d = desk.call;
const b = br.call;
const refOf = (snapshot, re) => {
    const line = snapshot.split('\n').find((l) => re.test(l));
    const m = line && /@(\S+)/.exec(line);
    return m ? m[1] : null;
};
/** Safety: never send real input unless the fixture window is the foreground window. */
async function guardFocus() {
    await d('desktop_focus_window', { titleContains: 'AR-DESKTOP-TEST' });
    await sleep(250);
    const s = await d('desktop_get_screen_info', {});
    if (!String(s.activeWindowTitle ?? '').includes('AR-DESKTOP-TEST')) {
        console.log(`\n!! ABORT: foreground window is "${s.activeWindowTitle}", not the fixture — refusing to send input.`);
        await br.client.close().catch(() => {});
        await desk.client.close().catch(() => {});
        process.exit(2);
    }
}
const pageLog = async () => (await b('browser_evaluate', { expression: "document.getElementById('log').textContent" })).result ?? '';

console.log(`\n== Desktop agent live test (${deskTools.length} tools registered) ==`);

console.log('\n[session + screen + cursor]');
let r = await d('desktop_session_open', { label: 'live' });
const sid = r.desktopSessionId;
check('session_open', !!sid, sid);
r = await d('desktop_session_resume', { desktopSessionId: sid });
check('session_resume', !r.__error, r.__text);
r = await d('desktop_get_screen_info', {});
console.log('    ', JSON.stringify(r).slice(0, 200));
check('get_screen_info has dimensions', !r.__error && /\d{3,}/.test(r.__text ?? ''), r.__text);
const screenW = r.width ?? r.screenWidth ?? r.primary?.width ?? 1920;
r = await d('desktop_get_cursor', {});
check('get_cursor', typeof r.x === 'number' && typeof r.y === 'number', `${r.x},${r.y}`);
r = await d('desktop_move_mouse', { x: 300, y: 300 });
const c2 = await d('desktop_get_cursor', {});
check('move_mouse moves real cursor', Math.abs(c2.x - 300) <= 2 && Math.abs(c2.y - 300) <= 2, `${c2.x},${c2.y}`);

console.log('\n[open the safe target window]');
await b('browser_navigate', { url: base });
await sleep(500);
r = await d('desktop_list_windows', { titleContains: 'AR-DESKTOP-TEST' });
check('list_windows finds the fixture window', !r.__error && /AR-DESKTOP-TEST/.test(r.__text ?? ''), r.__text);
r = await d('desktop_focus_window', { titleContains: 'AR-DESKTOP-TEST' });
check('focus_window', !r.__error && r.focused === true, r.__text);
r = await d('desktop_wait_for', { windowTitleContains: 'AR-DESKTOP-TEST', timeoutMs: 5000, pollMs: 200 });
check('wait_for window title (foreground)', r.matched === true, r.__text);
r = await d('desktop_get_window_client_rect', { titleContains: 'AR-DESKTOP-TEST' });
check('get_window_client_rect', !r.__error && /\d/.test(r.__text ?? ''), r.__text);
const client = r;

console.log('\n[hybrid: browser rect -> desktop click]');
const snap = await b('browser_snapshot', {});
const btn = refOf(snap.snapshot, /Click target/);
const ta = refOf(snap.snapshot, /textbox|textarea/i);
let rect = await b('browser_get_element_screen_rect', { ref: btn });
check('browser_get_element_screen_rect (headed)', typeof rect.centerX === 'number', `${rect.centerX},${rect.centerY}`);
await guardFocus();
rect = await b('browser_get_element_screen_rect', { ref: btn });
r = await d('desktop_click', { x: rect.centerX, y: rect.centerY });
await sleep(300);
check('desktop_click hits browser button', /\bclick\b/.test(await pageLog()), (await pageLog()).trim());
r = await d('desktop_click', { x: rect.centerX, y: rect.centerY, doubleClick: true });
await sleep(300);
check('double click', /dblclick/.test(await pageLog()));
r = await d('desktop_click', { x: rect.centerX, y: rect.centerY, button: 'right' });
await sleep(300);
check('right click', /rightclick/.test(await pageLog()));
await d('desktop_press_key', { key: 'Escape' });

console.log('\n[keyboard + clipboard]');
await guardFocus();
const taRect = await b('browser_get_element_screen_rect', { ref: ta });
await d('desktop_click', { x: taRect.centerX, y: taRect.centerY });
await d('desktop_type_text', { text: 'Hello Desktop é世界' });
await sleep(200);
let v = (await b('browser_evaluate', { expression: "document.getElementById('ta').value" })).result;
check('type_text incl. unicode', v === 'Hello Desktop é世界', JSON.stringify(v));
await d('desktop_press_key', { key: 'ctrl+a' });
await d('desktop_press_key', { key: 'ctrl+c' });
await sleep(200);
r = await d('desktop_clipboard_get', {});
check('ctrl+a/ctrl+c -> clipboard_get', (r.text ?? '') === 'Hello Desktop é世界', JSON.stringify(r.text ?? r.__text));
r = await d('desktop_clipboard_set', { text: 'PASTED-VIA-CLIPBOARD' });
check('clipboard_set', !r.__error);
await d('desktop_press_key', { key: 'ctrl+a' });
r = await d('desktop_clipboard_paste', {});
await sleep(300);
v = (await b('browser_evaluate', { expression: "document.getElementById('ta').value" })).result;
check('clipboard_paste', v === 'PASTED-VIA-CLIPBOARD', JSON.stringify(v));
await d('desktop_press_key', { key: 'Escape' });
await sleep(150);
check('press_key Escape reaches page', /esc/.test(await pageLog()));
await d('desktop_press_key', { key: 'ctrl+a' });
await d('desktop_press_key', { key: 'Delete' });
await d('desktop_press_key', { key: 'shift+h' });
v = (await b('browser_evaluate', { expression: "document.getElementById('ta').value" })).result;
check('press_key combos (Delete, shift+h)', v === 'H', JSON.stringify(v));

console.log('\n[scroll + drag]');
const boxSnapRect = (await b('browser_evaluate', {
    expression: "(()=>{const r=document.getElementById('box').getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height})})()"
})).result;
const bx = JSON.parse(boxSnapRect);
// map a viewport point to screen using the button as an anchor (same transform)
const btnVp = JSON.parse((await b('browser_evaluate', {
    expression: "(()=>{const r=document.getElementById('btn').getBoundingClientRect();return JSON.stringify({cx:r.x+r.width/2,cy:r.y+r.height/2})})()"
})).result);
const toScreen = (vx, vy) => ({ x: rect.centerX + (vx - btnVp.cx), y: rect.centerY + (vy - btnVp.cy) });
const bc = toScreen(bx.x + bx.w / 2, bx.y + bx.h / 2);
await guardFocus();
await d('desktop_scroll', { x: bc.x, y: bc.y, deltaY: -600 });
await sleep(400);
check('scroll wheel scrolls the box', /scrolled:true/.test(await pageLog()), (await pageLog()).trim().split('\n').pop());
const dr = toScreen(450, 290);
await d('desktop_drag', { fromX: dr.x, fromY: dr.y, toX: dr.x + 80, toY: dr.y + 30 });
await sleep(300);
check('drag moves with button held', /drag:\d+,\d+/.test(await pageLog()) && /drag:(7\d|8\d|9\d),(2\d|3\d|4\d)/.test(await pageLog()), (await pageLog()).trim().split('\n').pop());

console.log('\n[screenshots + grid + probe + debug]');
r = await d('desktop_screenshot', {});
check('screenshot returns an MCP image block (png)', r.__images > 0 && r.__imageMime === 'image/png', `${r.__images} image(s)`);
check('screenshot text block has no base64', (r.__text ?? '').length < 2000, `text ${(r.__text ?? '').length} chars`);
check('screenshot structuredContent keeps dataBase64', (r.screenshot?.dataBase64?.length ?? 0) > 1000);
r = await d('desktop_screenshot', { gridStep: 100, showCursor: true, left: client.left ?? 0, top: client.top ?? 0, width: 600, height: 400 });
check('screenshot with grid + region', !r.__error && (r.screenshot?.dataBase64?.length ?? 0) > 500 && !!r.grid, JSON.stringify(r.region ?? r.grid).slice(0, 80));
r = await d('desktop_resolve_grid_cell', { cellId: 'B3', gridStep: 100, originX: 0, originY: 0 });
check('resolve_grid_cell B3 -> centre of cell', !r.__error && /\d/.test(r.__text ?? ''), r.__text);
r = await d('desktop_probe_click', { x: rect.centerX, y: rect.centerY, screenshot: false });
check('probe_click (no click, reports target)', !r.__error, r.__text?.slice(0, 100));
r = await d('desktop_debug_snapshot', { screenshot: true, titleContains: 'AR-DESKTOP-TEST' });
check('debug_snapshot bundles state + image block', !r.__error && !!r.screen && r.__images > 0 && (r.screenshot?.dataBase64?.length ?? 0) > 500, Object.keys(r).filter(k=>!k.startsWith('__')).join(','));

console.log('\n[safety]');
const guard = await connect([desktopMain], { DESKTOP_AUTOMATION_ENABLED: '0' });
r = await guard.call('desktop_click', { x: 10, y: 10 });
check('mutating tools refused when DESKTOP_AUTOMATION_ENABLED is off', r.__error, r.__text?.slice(0, 80));
r = await guard.call('desktop_get_screen_info', {});
check('read-only tools still work when disabled', !r.__error);
await guard.client.close().catch(() => {});

console.log('\n[registry coverage]');
const untested = deskTools.map((t) => t.name).filter((n) => !touched.has(n));
check('every desktop tool exercised', untested.length === 0, untested.join(', ') || 'all');

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length) console.log('FAILED:\n  ' + failed.map((f) => f.name).join('\n  '));
await br.client.close().catch(() => {});
await desk.client.close().catch(() => {});
server.close();
process.exit(failed.length ? 1 : 0);
