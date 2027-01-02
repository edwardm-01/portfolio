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
    await browser.send('Emulation.setEmulatedMedia', { features: [] });
}

const readProgress = `(() => {
    const bar = document.querySelector('.scroll-progress');
    const style = getComputedStyle(bar);
    const value = Number.parseFloat(getComputedStyle(bar).getPropertyValue('--scroll-progress') || '0');
    const scale = new DOMMatrixReadOnly(style.transform).a;
    return {
        value,
        scale,
        transitionDuration: style.transitionDuration,
        opacity: Number.parseFloat(style.opacity),
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight
    };
})()`;

test('browser: scroll progress tracks scroll position from top to bottom', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readProgress);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.ok(state.value <= 0.01, `progress at top should be ~0, got ${state.value}`);
    assert.ok(state.scale <= 0.01, `scale at top should be ~0, got ${state.scale}`);

    await browser.evaluate(`(async () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: max * 0.5, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })()`);
    await wait(120);
    state = await browser.evaluate(readProgress);
    assert.ok(state.value >= 0.25 && state.value <= 0.85, `progress near middle out of range: ${state.value}`);
    assert.ok(Math.abs(state.value - state.scale) < 0.02, `scale ${state.scale} should match progress ${state.value}`);

    await browser.evaluate(`(async () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: max, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })()`);
    await wait(120);
    state = await browser.evaluate(readProgress);
    assert.ok(state.value >= 0.98 && state.value <= 1.0001, `progress at bottom out of range: ${state.value}`);
    assert.ok(Math.abs(state.value - state.scale) < 0.02, `scale ${state.scale} should match progress ${state.value}`);
});

test('browser: below-fold reveal enters with the refined settle and resolves to identity', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    let before = await browser.evaluate(`(() => {
        const target = document.querySelector('#work .section-header[data-reveal]');
        return { revealed: target.classList.contains('is-revealed'), top: target.getBoundingClientRect().top, viewportHeight: window.innerHeight };
    })()`);
    assert.equal(before.revealed, false, 'work header should start unrevealed below the fold');
    assert.ok(before.top > before.viewportHeight, 'work header should be below the fold');

    await browser.evaluate(`(() => {
        const target = document.querySelector('#work .section-header[data-reveal]');
        target.scrollIntoView({ block: 'center', behavior: 'instant' });
    })()`);
    const readAfter = `(() => {
        const target = document.querySelector('#work .section-header[data-reveal]');
        const style = getComputedStyle(target);
        const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? 'matrix(1,0,0,1,0,0)' : style.transform);
        return {
            revealed: target.classList.contains('is-revealed'),
            opacity: Number.parseFloat(style.opacity),
            a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d, e: matrix.e, f: matrix.f
        };
    })()`;
    let after = await browser.evaluate(readAfter);
    for (let attempt = 0; attempt < 50; attempt++) {
        const settled = after.revealed
            && after.opacity > 0.99
            && Math.abs(after.a - 1) < 0.01 && Math.abs(after.d - 1) < 0.01
            && Math.abs(after.b) < 0.01 && Math.abs(after.c) < 0.01 && Math.abs(after.e) < 0.5 && Math.abs(after.f) < 0.5;
        if (settled) break;
        await wait(100);
        after = await browser.evaluate(readAfter);
    }
    assert.equal(after.revealed, true);
    assert.ok(after.opacity > 0.99, `revealed opacity should be 1, got ${after.opacity}`);
    assert.ok(Math.abs(after.a - 1) < 0.01 && Math.abs(after.d - 1) < 0.01, `reveal scale should settle to 1: a=${after.a}, d=${after.d}`);
    assert.ok(Math.abs(after.b) < 0.01 && Math.abs(after.c) < 0.01 && Math.abs(after.e) < 0.5 && Math.abs(after.f) < 0.5, 'reveal transform should settle near identity');
});

test('browser: without javascript the progress bar is hidden and content remains visible', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.setViewport(390, 844);
    await browser.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = browser.waitForEvent('Page.loadEventFired');
    await browser.send('Page.navigate', { url: `${url}/` });
    await loaded;
    await browser.send('Emulation.setScriptExecutionDisabled', { value: false });
    await wait(1100);
    const state = await browser.evaluate(`(() => {
        const bar = document.querySelector('.scroll-progress');
        const hero = document.querySelector('.hero');
        const primary = hero.querySelector('.btn-primary');
        const heading = hero.querySelector('h1');
        const headingStyle = getComputedStyle(heading);
        const rect = primary.getBoundingClientRect();
        return {
            barOpacity: Number.parseFloat(getComputedStyle(bar).opacity),
            headingOpacity: Number.parseFloat(headingStyle.opacity),
            headingVisible: heading.getBoundingClientRect().height > 0,
            ctaVisible: rect.width > 0 && rect.height > 0,
            scrollWidth: document.documentElement.scrollWidth,
            viewportWidth: window.innerWidth
        };
    })()`);
    assert.equal(state.barOpacity, 0);
    assert.ok(state.headingOpacity > 0.99 && state.headingVisible);
    assert.equal(state.ctaVisible, true);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
});

test('browser: reduced motion keeps reveals visible while progress still updates', { skip: skipReason }, async () => {
    await resetEmulation();
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(`(() => {
        const bar = document.querySelector('.scroll-progress');
        const barStyle = getComputedStyle(bar);
        const target = document.querySelector('#work .section-header[data-reveal]');
        const style = getComputedStyle(target);
        const durations = barStyle.transitionDuration.split(',').map(value => Number.parseFloat(value));
        return {
            maxTransition: Math.max(...durations),
            revealed: target.classList.contains('is-revealed'),
            opacity: Number.parseFloat(style.opacity),
            transform: style.transform,
            scrollWidth: document.documentElement.scrollWidth,
            viewportWidth: window.innerWidth
        };
    })()`);
    assert.ok(state.maxTransition < 0.01, `progress transition should be disabled, got ${state.maxTransition}s`);
    assert.equal(state.revealed, true);
    assert.ok(state.opacity > 0.99, `reduced-motion reveal opacity should be 1, got ${state.opacity}`);
    assert.equal(state.transform, 'none');
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);

    await browser.evaluate(`(async () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: max, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })()`);
    await wait(120);
    const progress = await browser.evaluate(readProgress);
    assert.ok(progress.value >= 0.98 && progress.value <= 1.0001, `progress at bottom out of range: ${progress.value}`);
    await resetEmulation();
});
