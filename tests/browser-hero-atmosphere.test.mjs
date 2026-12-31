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
    const spotlight = document.querySelector('.hero-spotlight');
    const cta = hero.querySelector('.btn-primary');
    const layers = ['.hero-aurora--one', '.hero-aurora--two', '.hero-aurora--three', '.hero-grid-pattern', '.hero-dot-pattern', '.hero-horizon-glow', '.hero-signal-map', '.hero-spotlight', '.hero-vignette']
        .map(selector => document.querySelector(selector));
    const heroRect = hero.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    const ctaCenterX = ctaRect.left + ctaRect.width / 2;
    const ctaCenterY = ctaRect.top + ctaRect.height / 2;
    const hit = document.elementFromPoint(ctaCenterX, ctaCenterY);
    return {
        layerCount: layers.filter(Boolean).length,
        allPointerNone: layers.every(layer => layer && getComputedStyle(layer).pointerEvents === 'none'),
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        heroRect: { left: heroRect.left, top: heroRect.top, right: heroRect.right, bottom: heroRect.bottom, width: heroRect.width, height: heroRect.height },
        hasPointer: hero.classList.contains('has-pointer'),
        pointerX: getComputedStyle(spotlight).getPropertyValue('--hero-pointer-x').trim(),
        pointerY: getComputedStyle(spotlight).getPropertyValue('--hero-pointer-y').trim(),
        spotlightOpacity: Number.parseFloat(getComputedStyle(spotlight).opacity),
        auroraAnimation: getComputedStyle(document.querySelector('.hero-aurora--one')).animationName,
        ctaHits: Boolean(hit && (hit === cta || cta.contains(hit))),
        ctaVisible: ctaRect.width > 0 && ctaRect.height > 0 && getComputedStyle(cta).visibility !== 'hidden',
        heroText: hero.querySelector('.hero-name').innerText
    };
})()`;

test('browser: hero spotlight follows a fine pointer, clears on leave and never blocks the CTA', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readAtmosphere);
    assert.equal(state.layerCount, 9);
    assert.equal(state.allPointerNone, true);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaHits, true);
    assert.equal(state.hasPointer, false);

    const x = state.heroRect.left + state.heroRect.width * 0.3;
    const y = state.heroRect.top + Math.min(state.heroRect.height * 0.45, state.heroRect.height - 40);
    await browser.mouseMove(x, y);
    await wait(450);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, true);
    const pointerX = Number.parseFloat(state.pointerX);
    const pointerY = Number.parseFloat(state.pointerY);
    assert.ok(pointerX >= 0 && pointerX <= 100, `pointer x out of range: ${state.pointerX}`);
    assert.ok(pointerY >= 0 && pointerY <= 100, `pointer y out of range: ${state.pointerY}`);
    assert.ok(state.spotlightOpacity > 0, `spotlight should be visible, got ${state.spotlightOpacity}`);

    const outsideY = state.heroRect.bottom + 40 < state.viewportHeight ? state.heroRect.bottom + 40 : 10;
    await browser.mouseMove(10, outsideY);
    await wait(200);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, false);
    assert.equal(state.pointerX, '');
    assert.equal(state.pointerY, '');
});

test('browser: mobile hero keeps ambient layers, readable text and no spotlight on touch', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readAtmosphere);
    assert.equal(state.layerCount, 9);
    assert.equal(state.allPointerNone, true);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaVisible, true);
    assert.match(state.heroText, /Help customers find you/);

    await browser.mouseMove(state.heroRect.left + state.heroRect.width * 0.5, state.heroRect.top + 200);
    await wait(200);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, false);
    assert.equal(state.pointerX, '');
});

test('browser: switching to reduced motion live clears spotlight and stops hero, reveal and dialog animation', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readAtmosphere);
    const x = state.heroRect.left + state.heroRect.width * 0.35;
    const y = state.heroRect.top + Math.min(state.heroRect.height * 0.45, state.heroRect.height - 40);
    await browser.mouseMove(x, y);
    await wait(450);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, true, 'spotlight should be active before the preference changes');
    assert.ok(state.spotlightOpacity > 0, 'spotlight should be visible before the preference changes');
    assert.notEqual(state.auroraAnimation, 'none', 'aurora should animate before the preference changes');

    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await wait(300);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, false, 'live reduced motion should clear has-pointer');
    assert.equal(state.pointerX, '');
    assert.equal(state.pointerY, '');
    assert.equal(state.spotlightOpacity, 0, 'live reduced motion should hide the spotlight');
    assert.equal(state.auroraAnimation, 'none', 'live reduced motion should stop aurora drift');

    const extra = await browser.evaluate(`(() => {
        const target = document.querySelector('#work .section-header[data-reveal]');
        const revealStyle = getComputedStyle(target);
        const dialog = document.getElementById('portrait-lightbox');
        const panel = dialog.querySelector('.portrait-lightbox-panel');
        document.querySelector('[data-portrait-open]').click();
        return {
            revealOpacity: Number.parseFloat(revealStyle.opacity),
            revealTransform: revealStyle.transform,
            dialogOpen: dialog.open,
            dialogAnimation: getComputedStyle(dialog).animationName,
            backdropAnimation: getComputedStyle(dialog, '::backdrop').animationName,
            panelAnimation: getComputedStyle(panel).animationName
        };
    })()`);
    assert.equal(extra.dialogOpen, true, 'lightbox should still open with live reduced motion');
    assert.ok(extra.revealOpacity > 0.99, `reveal should become visible, got ${extra.revealOpacity}`);
    assert.equal(extra.revealTransform, 'none', 'reveal transform should be disabled');
    assert.equal(extra.dialogAnimation, 'none', 'dialog animation should be disabled');
    assert.equal(extra.backdropAnimation, 'none', 'dialog backdrop animation should be disabled');
    assert.equal(extra.panelAnimation, 'none', 'dialog panel animation should be disabled');

    await browser.evaluate(`document.querySelector('[data-portrait-close]').click()`);
    await wait(200);
    await resetEmulation();
});

test('browser: reduced motion stops ambient animation and pointer spotlight', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readAtmosphere);
    assert.equal(state.auroraAnimation, 'none');
    assert.equal(state.spotlightOpacity, 0);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.equal(state.ctaVisible, true);

    await browser.mouseMove(state.heroRect.left + state.heroRect.width * 0.4, state.heroRect.top + 260);
    await wait(200);
    state = await browser.evaluate(readAtmosphere);
    assert.equal(state.hasPointer, false);
    assert.equal(state.pointerX, '');
    assert.equal(state.pointerY, '');
    assert.equal(state.spotlightOpacity, 0);
    await resetEmulation();
});
