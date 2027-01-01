#!/usr/bin/env node
// Development-only: PLAYWRIGHT_MODULE points to a temporary install's index.mjs.
import { spawn } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { groups, browserWorkers, runsSuite } from './check-plan.mjs';
import { runPageDataChecks } from '../tests/page-data-interactions.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { runChipConsistencyChecks } from '../tests/chip-consistency-interactions.mjs';
import { runLinkArrowChecks } from '../tests/link-arrow-interactions.mjs';
import { runContactMapLinkChecks } from '../tests/contact-map-links-interactions.mjs';
import { runMemberNavigationChecks } from '../tests/member-navigation-interactions.mjs';
import { runMemberCVChecks } from '../tests/member-cv-interactions.mjs';
import { runMemberCardLayoutChecks } from '../tests/member-card-layout-interactions.mjs';
import { runKoreanLabelChecks } from '../tests/korean-label-interactions.mjs';
import { runNewsLinksChecks, runNewsBadgeChecks } from '../tests/news-links-interactions.mjs';
import { runNewsArchiveChecks } from '../tests/news-archive-interactions.mjs';
import { runLightboxChecks } from '../tests/lightbox-interactions.mjs';
import { runLanguageChecks } from '../tests/language-interactions.mjs';
import { runInfoTypographyChecks } from '../tests/info-typography-interactions.mjs';
import { runMenuChecks } from '../tests/menu-interactions.mjs';
import { runSimKeyboardChecks } from '../tests/sim-keyboard-interactions.mjs';
import { runSimStateChecks } from '../tests/sim-state-interactions.mjs';
import { runPublicationChecks } from '../tests/publication-interactions.mjs';
import { runPublicationLayoutChecks } from '../tests/publication-layout-interactions.mjs';
import { runResearchChecks } from '../tests/research-interactions.mjs';
import { runResearchThreeChecks, runResearchThreeFontChecks } from '../tests/research-three-browser.mjs';
import { runAccessibilityChecks } from '../tests/accessibility-interactions.mjs';
import { runContactMembersLanguageChecks } from '../tests/contact-members-language-interactions.mjs';
import { runContactLayoutChecks } from '../tests/contact-layout-interactions.mjs';
import { runEnlargedLayoutChecks, runNativeEnlargedLayoutChecks } from '../tests/enlarged-layout-interactions.mjs';
import { runNewsNameSearchChecks, runGalleryPreviewChecks, runContactFallbackChecks } from '../tests/site-improvements-interactions.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const python = process.env.PYTHON || 'python3';
const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : 'playwright');
const selected = process.env.CHECK_GROUPS?.split(',') ?? groups;
const worker = process.env.CHECK_WORKER ?? 'all';
if (!selected.includes('basic') || selected.some(group => !groups.includes(group))) {
  throw new Error('Invalid CHECK_GROUPS: use tools/check-plan.mjs or omit it for a full run.');
}
if (worker !== 'all' && !browserWorkers(selected).includes(worker)) throw new Error('Invalid CHECK_WORKER');
const needsLayout = runsSuite(selected, worker, ['layout']);
const axePath = process.env.AXE_SCRIPT;
if (needsLayout && !axePath) throw new Error('Set AXE_SCRIPT for the full layout checks (see tests/README.md).');
const axeSource = needsLayout ? await readFile(axePath, 'utf8') : null;
const controller = new AbortController();
const { signal } = controller;
const interrupt = () => controller.abort(new Error('Browser checks interrupted'));
process.once('SIGINT', interrupt);
process.once('SIGTERM', interrupt);
const budget = selected.includes('layout') && selected.includes('simulator') ? 900 : 600;
let activeSuite = 'startup';
const deadline = setTimeout(() => controller.abort(new Error(`Browser checks exceeded ${budget} seconds in ${activeSuite}`)), budget * 1000);
let browser;
let server;
let serverLog = '';
let serverError;
let serverClosed;

function reportFailure(message) {
  if (!process.env.GITHUB_ACTIONS) return;
  const text = String(message).slice(0, 1600).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.error(`::error title=Browser checks (${worker})::${text}`);
}

async function run() {
  // Bind port 0 in Python itself: no free-port probe/rebind race or fixed-port collision.
  server = spawn(python, ['-u', '-c', [
    'from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler',
    "server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)",
    "print('READY_PORT=' + str(server.server_port), flush=True)",
    'server.serve_forever()',
  ].join('\n')], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  serverClosed = new Promise(resolve => server.once('close', resolve));
  server.on('error', error => { serverError = error; });
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', chunk => { serverLog = (serverLog + chunk).slice(-32_768); });
  }
  const startupDeadline = Date.now() + 10_000;
  let base;
  while (!base) {
    signal.throwIfAborted();
    if (serverError) throw serverError;
    if (server.exitCode !== null || server.signalCode !== null) throw new Error('HTTP server exited before readiness');
    if (Date.now() > startupDeadline) throw new Error('HTTP server was not ready within 10 seconds');
    const match = serverLog.match(/^READY_PORT=(\d+)$/m);
    if (match) {
      const candidate = `http://127.0.0.1:${match[1]}`;
      const response = await fetch(`${candidate}/tests/browser-checks.html`, { signal });
      if (!response.ok) throw new Error(`Harness readiness returned HTTP ${response.status}`);
      await response.text();
      base = candidate;
    } else {
      await delay(50, undefined, { signal });
    }
  }
  console.log(`Serving browser harness at ${base}/tests/browser-checks.html`);
  browser = await chromium.launch({ headless: true, timeout: 20_000,
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
  signal.throwIfAborted();
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    // Only this repository's own console errors are this repository's problem.
    // The contact page embeds a map, which is the site's one request to
    // somewhere else, and a five hundred from that somewhere else says
    // nothing about the code here -- but it used to fail the run, because
    // the response listener below skips other origins and this one did not.
    // A message with no location keeps counting: that is our own script.
    const from = message.location()?.url || '';
    if (from && !from.startsWith(base + '/')) return;
    errors.push(`console: ${message.text()}`);
  });
  page.on('response', response => {
    if (response.url().startsWith(base + '/') && response.status() >= 400) {
      errors.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  async function runFrameChecks() {
    const response = await page.goto(`${base}/tests/browser-checks.html`, { waitUntil: 'load', timeout: 20_000 });
    if (!response?.ok()) throw new Error('Browser could not load the test harness');
    await page.waitForFunction(() => window.testsDone === true, {}, { timeout: 60_000 });
    return page.evaluate(() => window.testResults);
  }
  const researchFonts = () => runResearchThreeFontChecks(chromium, base);
  const accessibility = () => runAccessibilityChecks(browser, base, axeSource);
  const standardLayout = () => runEnlargedLayoutChecks(browser, base, { fontSizes: [16] });
  const enlargedLayout = () => runNativeEnlargedLayoutChecks(chromium, base);
  const suites = [
    [['basic'], runPageDataChecks, runMenuChecks],
    [['layout', 'gallery'], runFrameChecks, runChipConsistencyChecks],
    [['members', 'contact'], runKoreanLabelChecks, runContactMembersLanguageChecks],
    [['members'], runMemberCardLayoutChecks, runMemberCVChecks, runMemberNavigationChecks],
    [['contact'], runContactMapLinkChecks, runContactFallbackChecks],
    [['layout', 'members', 'contact', 'news'], runLinkArrowChecks],
    [['news'], runNewsLinksChecks, runNewsBadgeChecks, runNewsArchiveChecks],
    [['gallery'], runLightboxChecks, runGalleryPreviewChecks],
    [['layout', 'teaching', 'gallery', 'research'], runLanguageChecks],
    [['teaching', 'research'], runInfoTypographyChecks],
    [['publications'], runPublicationChecks, runPublicationLayoutChecks, runNewsNameSearchChecks],
    [['research'], runResearchChecks],
    [['simulator'], runSimKeyboardChecks, runSimStateChecks, runResearchThreeChecks, researchFonts],
    [['layout'], accessibility, runContactLayoutChecks, standardLayout, enlargedLayout],
  ];
  console.log(`Worker: ${worker}; groups: ${selected.join(', ')}`);
  const failed = [];
  let total = 0;
  for (const [names, ...checks] of suites) {
    if (!runsSuite(selected, worker, names)) continue;
    for (const check of checks) {
      signal.throwIfAborted();
      const label = check.name;
      activeSuite = label;
      const results = await check(browser, base);
      if (!Array.isArray(results) || !results.length) throw new Error(`${label} returned no test results`);
      total += results.length;
      const failures = results.filter(result => result?.pass !== true);
      console.log(`${label}: ${results.length - failures.length}/${results.length}`);
      for (const result of failures) {
        const reason = result?.error || result?.elements?.join(', ') || 'assertion failed';
        const detail = `FAIL ${label}: ${result?.name}: ${reason}`;
        failed.push(detail);
        console.error(detail);
        reportFailure(detail);
      }
    }
  }
  if (!total) throw new Error(`No checks for ${worker}`);
  const summary = `Browser checks: ${total - failed.length}/${total} passed; ${errors.length} browser errors`;
  console.log(summary);
  if (errors.length) {
    console.error(errors.join('\n'));
    reportFailure(errors.join('\n'));
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const details = [...failed, ...errors].join('\n').slice(0, 12000).replace(/^/gm, '    ');
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `### ${summary}\n\n${details}\n`);
  }
  if (failed.length || errors.length) process.exitCode = 1;
}

const task = run();
try {
  const interrupted = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  await Promise.race([task, interrupted]);
} catch (error) {
  console.error(error.stack || String(error));
  reportFailure(`${activeSuite}: ${error}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const message = String(error).slice(0, 2000).replace(/^/gm, '    ');
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Browser checks stopped: ${activeSuite}\n\n${message}\n`);
  }
  if (serverLog) console.error(serverLog.split('\n').filter(line => /HTTP\/\S+" [45]\d\d /.test(line)).slice(-10).join('\n'));
  process.exitCode = 1;
} finally {
  clearTimeout(deadline);
  // Always stop Python, even when browser launch, readiness, or assertions fail.
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill('SIGTERM');
    const forceKill = setTimeout(() => server.kill('SIGKILL'), 2_000);
    await serverClosed;
    clearTimeout(forceKill);
  }
  await browser?.close();
  await task.catch(() => {});
  // A launch already in flight during interruption must also be cleaned up.
  await browser?.close();
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
