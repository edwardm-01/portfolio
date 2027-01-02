import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');
const themeInit = readFileSync(join(root, 'js/theme-init.js'), 'utf8');

test('theme toggle controller wires #themeToggle, storage, icon, label and meta theme-color', () => {
    assert.match(themeInit, /setAttribute\('data-theme', theme\)/);
    assert.match(js, /getElementById\('themeToggle'\)/);
    assert.match(js, /setAttribute\('data-theme', theme\)/);
    assert.match(js, /localStorage\.setItem\('theme', theme\)/);
    assert.match(js, /classList\.toggle\('fa-sun'/);
    assert.match(js, /classList\.toggle\('fa-moon'/);
    assert.match(js, /Switch to light mode/);
    assert.match(js, /Switch to dark mode/);
    assert.match(js, /meta\[name="theme-color"\]/);
});

const browserAvailable = Boolean(findChromium());
const skipReason = browserAvailable ? false : 'no Chromium binary available for browser tests';

let browser;
let server;
let url;

test.before(async () => {
    if (!browserAvailable) return;
    server = await startStaticServer(root);
    url = server.url;
    browser = await launchBrowser();
});

test.after(async () => {
    if (browser) await browser.close();
    if (server) await server.close();
});

const readThemeState = `(() => {
    const root = document.documentElement;
    const btn = document.getElementById('themeToggle');
    const icon = btn ? btn.querySelector('i') : null;
    const meta = document.querySelector('meta[name="theme-color"]');
    return {
        theme: root.getAttribute('data-theme'),
        ariaLabel: btn ? btn.getAttribute('aria-label') : null,
        sun: icon ? icon.classList.contains('fa-sun') : false,
        moon: icon ? icon.classList.contains('fa-moon') : false,
        stored: (() => { try { return localStorage.getItem('theme'); } catch { return null; } })(),
        metaColor: meta ? meta.getAttribute('content') : null,
        bodyBg: getComputedStyle(document.body).backgroundColor
    };
})()`;

test('browser: theme toggle switches light/dark, updates icon and persists across reload', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`(() => { try { localStorage.removeItem('theme'); } catch {} })()`);
    await browser.navigate(`${url}/?fresh=1`);

    const initial = await browser.evaluate(readThemeState);
    assert.equal(initial.theme, 'light');
    assert.equal(initial.moon, true);
    assert.equal(initial.ariaLabel, 'Switch to dark mode');
    const lightBg = initial.bodyBg;

    await browser.evaluate(`document.getElementById('themeToggle').click()`);
    const dark = await browser.evaluate(readThemeState);
    assert.equal(dark.theme, 'dark');
    assert.equal(dark.sun, true);
    assert.equal(dark.moon, false);
    assert.equal(dark.ariaLabel, 'Switch to light mode');
    assert.equal(dark.stored, 'dark');
    assert.notEqual(dark.bodyBg, lightBg, 'page background should change in dark mode');

    await browser.navigate(`${url}/?persist=dark`);
    const persisted = await browser.evaluate(readThemeState);
    assert.equal(persisted.theme, 'dark', 'dark theme should persist after reload');
    assert.equal(persisted.sun, true);

    await browser.evaluate(`document.getElementById('themeToggle').click()`);
    const backToLight = await browser.evaluate(readThemeState);
    assert.equal(backToLight.theme, 'light');
    assert.equal(backToLight.moon, true);
    assert.equal(backToLight.stored, 'light');
});

test('browser: theme toggle works on mobile and blog page', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/?mobile=1`);
    await browser.evaluate(`(() => { try { localStorage.removeItem('theme'); } catch {} })()`);
    await browser.evaluate(`document.getElementById('themeToggle').click()`);
    assert.equal((await browser.evaluate(readThemeState)).theme, 'dark');

    await browser.navigate(`${url}/blog/index.html?mobile=1`);
    assert.equal((await browser.evaluate(readThemeState)).theme, 'dark', 'saved theme applies on blog');
    await browser.evaluate(`document.getElementById('themeToggle').click()`);
    assert.equal((await browser.evaluate(readThemeState)).theme, 'light', 'theme toggle works on blog');
});
