#!/usr/bin/env node
// Saves a 1280x800 screenshot of a page, for gallery sites that can't be shown
// live (Claude Artifacts, Google Sites). Uses the Chrome installed on this
// computer, run headless; no other dependencies (Node 22+).
//
//   node capture-screenshot.mjs <url> screenshots/<group_id>.jpg [seconds-to-wait]
//
// Set CHROME to Chrome's path if it isn't in the usual macOS place.
// claude.ai shows a "verify you are human" check to headless Chrome, so for a
// Claude Artifact take the screenshot by hand instead: open it in a browser
// window about 1280x800, screenshot the page, and save it under the same name.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, wait = '8'] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: node capture-screenshot.mjs <url> <out.jpg> [seconds-to-wait]');
  process.exit(1);
}
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9400 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'gallery-shot-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=1280,800', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let ws;
  for (let i = 0; i < 50 && !ws; i++) {
    try {
      const targets = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    } catch { await sleep(200); }
  }
  if (!ws) throw new Error('Could not start Chrome at ' + CHROME);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(Number(wait) * 1000);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('Saved ' + out + '. Look at it before committing: a sign-in or "verify you are human" page means it needs to be taken by hand.');
  ws.close();
} finally {
  // Wait for Chrome to exit before removing its temporary profile.
  const exited = new Promise((r) => chrome.once('exit', r));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
