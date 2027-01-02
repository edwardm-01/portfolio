import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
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

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function resetEmulation() {
    await browser.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await browser.send('Emulation.setEmulatedMedia', { features: [] });
}

const readAtmosphere = `(() => {
    const hero = document.querySelector('.hero');
    const cta = hero.querySelector('.btn-primary');
    const visual = hero.querySelector('.hero-visual');
    const visualStyle = visual ? getComputedStyle(visual) : null;
    const layers = ['.hero-bloom--one', '.hero-bloom--two', '.hero-bloom--three', '.hero-noise']
        .map(selector => document.querySelector(selector));
    const heroRect = hero.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    const ctaCenterX = ctaRect.left + ctaRect.width / 2;
    const ctaCenterY = ctaRect.top + ctaRect.height / 2;
    const hit = document.elementFromPoint(ctaCenterX, ctaCenterY);
    return {
        layerCount: layers.filter(Boolean).length,
        gridPresent: Boolean(document.querySelector('.hero-grid-pattern')),
        allPointerNone: layers.every(layer => layer && getComputedStyle(layer).pointerEvents === 'none'),
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        heroRect: { left: heroRect.left, top: heroRect.top, right: heroRect.right, bottom: heroRect.bottom, width: heroRect.width, height: heroRect.height },
        bloomAnimation: getComputedStyle(document.querySelector('.hero-bloom--one')).animationName,
        visualDisplay: visualStyle ? visualStyle.display : 'missing',
        visualVisible: Boolean(visual && visualStyle.display !== 'none' && visual.getBoundingClientRect().width > 0),
        ctaHits: Boolean(hit && (hit === cta || cta.contains(hit))),
        ctaVisible: ctaRect.width > 0 && ctaRect.height > 0 && getComputedStyle(cta).visibility !== 'hidden',
        heroText: hero.querySelector('.hero-name').innerText,
        rotator: hero.querySelector('.hero-rotator')?.textContent.trim() || '',
        floatCount: hero.querySelectorAll('.hero-float-card').length
    };
})()`;

test('browser: hero ambient layers render, stay decorative, and never block the CTA', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readAtmosphere);
    assert.equal(state.layerCount, 4);
    assert.equal(state.gridPresent, false);
    assert.equal(state.allPointerNone, true);
    assert.equal(state.visualVisible, true, 'hero system visual should show on desktop');
    assert.equal(state.floatCount, 4, 'hero should show four floating cards');
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaHits, true);
    assert.match(state.heroText, /Technology that helps your business/);
    assert.match(state.rotator, /get found|run smoother|save hours|stay online/);
});

test('browser: mobile hero keeps ambient layers, hides decorative visual, readable text and no overflow', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readAtmosphere);
    assert.equal(state.layerCount, 4);
    assert.equal(state.gridPresent, false);
    assert.equal(state.allPointerNone, true);
    assert.equal(state.visualVisible, false, 'decorative hero visual should stay hidden on mobile');
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaVisible, true);
    assert.match(state.heroText, /Technology that helps your business/);
});

test('browser: narrow 320px hero has no overflow and keeps the primary CTA visible', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(320, 720);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readAtmosphere);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaVisible, true);
    assert.equal(state.visualVisible, false);
});

test('browser: reduced motion stops hero ambient animation', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readAtmosphere);
    assert.equal(state.bloomAnimation, 'none');
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaVisible, true);
    await resetEmulation();
});
