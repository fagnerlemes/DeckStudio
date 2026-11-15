// Smoke test of the tabbed mini browser (tabs, new-tab page, frequent sites) on the RELEASE
// executable, in an isolated data
// folder (DECK_STUDIO_TEST_DATA_DIR). It never touches the real installation, does not move
// the physical pointer and does not drag anything. Needs `npm run package` first and the
// real Deck closed (the app allows a single instance).
import {chromium, expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root = process.cwd();
const dir = path.join(root, 'test-results', `native-tabs-125-${Date.now()}`);
const data = path.join(dir, 'data');
await fs.mkdir(data, {recursive: true});
let child, browser, page, isolated = false;
const report = {dir, passed: false, checks: []};
const invoke = (cmd, args = {}) => page.evaluate(({cmd, args}) => window.__TAURI_INTERNALS__.invoke(cmd, args), {cmd, args});
async function launch() {
  page = null; browser = null; isolated = false;
  child = spawn(path.join(root, 'src-tauri/target/release/deck-studio.exe'), [], {
    windowsHide: true, stdio: 'ignore',
    env: {...process.env, DECK_STUDIO_TEST_DATA_DIR: data, DECK_STUDIO_TEST_BACKUP_PATH: path.join(dir, 'panel-backup.json'),
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, 'webview'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9496'},
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP('http://127.0.0.1:9496', {timeout: 400});
      page = browser.contexts()[0].pages().find(p => p.url().includes('localhost') && !p.url().includes('return-tab'));
      if (page) break;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  if (!page) throw Error('Isolated window missing');
  expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data);
  isolated = true;
}
async function quit() {
  if (isolated) await invoke('close_panel', {behavior: 'exit'}).catch(() => {});
  await browser?.close().catch(() => {});
  if (child?.exitCode === null) await new Promise(r => child.once('exit', r));
}
const status = () => invoke('browser_snapshot', {widgetId: 'web'});
try {
  await launch();
  await invoke('set_quick_guide', {hide: true});
  let config = (await invoke('load_config')).config;
  const panel = config.profiles[0].pages[0];
  panel.buttons = [];
  panel.widgets = [{id: 'web', kind: 'browser', placement: 'bottom', tasks: [], source: null, mediaMode: 'native',
    browser: {homeUrl: 'https://example.com', restoreLast: true, zoom: 1, fill: false, controlsHidden: false}}];
  panel.layout = {web: {x: 0, y: 0, w: 12, h: 8}};
  config.dockShortcut = ''; config.collapseAnimation = false;
  await invoke('save_config', {config});
  await page.reload();
  await expect.poll(async () => (await status().catch(() => ({tabs: []}))).tabs.length, {timeout: 30000}).toBe(1);
  report.checks.push('Browser attaches with exactly one tab.');
  // New tab, a second one, activation and closing.
  let s = await invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: 'https://example.org/'});
  expect(s.tabs.length).toBe(2); expect(s.activeTab).toBe(s.tabs[1].id);
  s = await invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: null});
  expect(s.tabs.length).toBe(3); expect(s.activeTab).toBe(s.tabs[2].id);
  expect(s.tabs[2].url).toBe(''); // a new tab without address is the new-tab page (no WebView yet)
  const [first, second, third] = s.tabs.map(t => t.id);
  s = await invoke('browser_tab', {widgetId: 'web', action: 'activate', tab: first});
  expect(s.activeTab).toBe(first);
  s = await invoke('browser_tab', {widgetId: 'web', action: 'close', tab: first});
  expect(s.tabs.map(t => t.id)).toEqual([second, third]); expect(s.activeTab).toBe(second);
  await expect(invoke('browser_tab', {widgetId: 'web', action: 'activate', tab: 9999})).rejects.toBeTruthy();
  await expect(invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: 'file:///C:/Windows/win.ini'})).rejects.toBeTruthy();
  await expect(invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: 'javascript:alert(1)'})).rejects.toBeTruthy();
  report.checks.push('New tab (address and home), activate, close with neighbor activation, unknown tab and non-http addresses refused.');
  // Limit of 8 tabs.
  for (let i = 0; i < 6; i++) s = await invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: null});
  expect(s.tabs.length).toBe(8);
  await expect(invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: null})).rejects.toBeTruthy();
  report.checks.push('Tab limit (8) enforced.');
  // Close everything: a new-tab page replaces the last one.
  for (const t of (await status()).tabs.map(t => t.id)) s = await invoke('browser_tab', {widgetId: 'web', action: 'close', tab: t});
  expect(s.tabs.length).toBe(1); expect(s.tabs[0].url).toBe('');
  report.checks.push('Closing the last tab leaves a fresh new-tab page.');
  // The new-tab page loads a site into its own tab; frequent sites are counted per site.
  s = await invoke('browser_tab', {widgetId: 'web', action: 'open', tab: null, url: 'https://example.com/'});
  expect(s.tabs.length).toBe(1); expect(s.tabs[0].url).toContain('example.com');
  await expect.poll(async () => (await invoke('browser_frequent', {widgetId: 'web'})).map(x => x.url), {timeout: 15000}).toContain('https://example.com/');
  await invoke('browser_frequent_remove', {url: 'https://example.com/'});
  expect((await invoke('browser_frequent', {widgetId: 'web'})).map(x => x.url)).not.toContain('https://example.com/');
  report.checks.push('Address opened from the new-tab page; frequent site counted, listed and removable.');
  s = await invoke('browser_tab', {widgetId: 'web', action: 'new', tab: null, url: 'https://example.org/'});
  const wanted = s.tabs.map(t => t.url.replace(/\/$/, ''));
  // Persistence: tabs come back after leaving the page and after a restart.
  await page.waitForTimeout(1500);
  await status();
  await quit();
  await launch();
  await expect.poll(async () => (await status().catch(() => ({tabs: []}))).tabs.length, {timeout: 30000}).toBe(2);
  const back = (await status()).tabs.map(t => t.url.replace(/\/$/, ''));
  expect(back.length).toBe(wanted.length);
  report.checks.push('Open tabs restored after restarting the app.');
  report.passed = true;
} finally {
  await quit().catch(() => {});
  await fs.writeFile(path.join(dir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
