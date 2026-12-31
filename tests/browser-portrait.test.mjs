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

async function waitFor(expression, timeout = 2000) {
    const deadline = Date.now() + timeout;
    do {
        if (await browser.evaluate(expression)) return;
        await wait(25);
    } while (Date.now() < deadline);
    throw new Error(`Timed out waiting for: ${expression}`);
}

const closedState = `!document.getElementById('portrait-lightbox').open && !document.documentElement.classList.contains('portrait-lightbox-open')`;

async function openLightbox() {
    await browser.evaluate(`(() => {
        const trigger = document.querySelector('[data-portrait-open]');
        trigger.scrollIntoView({ block: 'center' });
        trigger.click();
    })()`);
    await waitFor(`document.getElementById('portrait-lightbox').open && document.documentElement.classList.contains('portrait-lightbox-open')`);
    await wait(120);
}

async function readLightbox() {
    return browser.evaluate(`(() => {
        const dialog = document.getElementById('portrait-lightbox');
        const trigger = document.querySelector('[data-portrait-open]');
        const close = dialog.querySelector('[data-portrait-close]');
        const panel = dialog.querySelector('.portrait-lightbox-panel');
        const caption = dialog.querySelector('figcaption');
        const dialogRect = dialog.getBoundingClientRect();
        const panelRect = panel ? panel.getBoundingClientRect() : null;
        const closeRect = close ? close.getBoundingClientRect() : null;
        const captionRect = caption ? caption.getBoundingClientRect() : null;
        return {
            open: dialog.open,
            htmlClass: document.documentElement.classList.contains('portrait-lightbox-open'),
            htmlOverflow: getComputedStyle(document.documentElement).overflow,
            htmlOverflowY: getComputedStyle(document.documentElement).overflowY,
            scrollY: window.scrollY,
            activeIsClose: document.activeElement === close,
            activeIsTrigger: document.activeElement === trigger,
            dialogDisplay: getComputedStyle(dialog).display,
            dialogRect: { left: dialogRect.left, top: dialogRect.top, right: dialogRect.right, bottom: dialogRect.bottom },
            panelRect: panelRect ? { left: panelRect.left, top: panelRect.top, right: panelRect.right, bottom: panelRect.bottom, width: panelRect.width, height: panelRect.height } : null,
            closeRect: closeRect ? { left: closeRect.left, top: closeRect.top, right: closeRect.right, bottom: closeRect.bottom, width: closeRect.width, height: closeRect.height } : null,
            captionRect: captionRect ? { left: captionRect.left, top: captionRect.top, right: captionRect.right, bottom: captionRect.bottom, width: captionRect.width, height: captionRect.height } : null,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth
        };
    })()`);
}

async function clickAt(x, y) {
    await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await wait(120);
}

test('browser: portrait opens as a modal lightbox and focuses the close button', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await openLightbox();
    const state = await readLightbox();
    assert.equal(state.open, true);
    assert.equal(state.htmlClass, true);
    assert.equal(state.activeIsClose, true);
    assert.notEqual(state.dialogDisplay, 'none');
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
});

test('browser: close returns focus to the trigger across repeated cycles', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    for (let cycle = 0; cycle < 2; cycle++) {
        await openLightbox();
        let state = await readLightbox();
        assert.equal(state.open, true, `cycle ${cycle}: should open`);
        await browser.evaluate(`document.querySelector('[data-portrait-close]').click()`);
        await waitFor(closedState);
        state = await readLightbox();
        assert.equal(state.open, false, `cycle ${cycle}: should close`);
        assert.equal(state.htmlClass, false, `cycle ${cycle}: should unlock scroll`);
        assert.equal(state.activeIsTrigger, true, `cycle ${cycle}: focus should return to the trigger`);
    }
});

test('browser: backdrop click and Escape close the lightbox and restore focus', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await openLightbox();
    await clickAt(8, 8);
    await waitFor(closedState);
    let state = await readLightbox();
    assert.equal(state.open, false, 'backdrop click should close the lightbox');
    assert.equal(state.htmlClass, false);
    assert.equal(state.activeIsTrigger, true);

    await openLightbox();
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    await waitFor(closedState);
    state = await readLightbox();
    assert.equal(state.open, false, 'Escape should close the lightbox');
    assert.equal(state.htmlClass, false);
    assert.equal(state.activeIsTrigger, true, 'focus should return to the trigger after Escape');
});

async function pressKey(key, code, keyCode, text = '') {
    const base = { key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode };
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(text ? { text } : {}) });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

async function openLightboxWithKeyboard() {
    const scrollBefore = await browser.evaluate(`(() => {
        const trigger = document.querySelector('[data-portrait-open]');
        trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
        trigger.focus();
        return window.scrollY;
    })()`);
    await pressKey('Enter', 'Enter', 13, '\r');
    await waitFor(`document.getElementById('portrait-lightbox').open && document.documentElement.classList.contains('portrait-lightbox-open')`);
    await wait(120);
    return scrollBefore;
}

test('browser: keyboard Enter opens the lightbox, locks scroll and closing restores focus and overflow', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    for (let cycle = 0; cycle < 2; cycle++) {
        const scrollBefore = await openLightboxWithKeyboard();
        let state = await readLightbox();
        assert.equal(state.open, true, `cycle ${cycle}: should open from Enter`);
        assert.equal(state.activeIsClose, true, `cycle ${cycle}: close button should receive focus`);
        assert.equal(state.htmlOverflowY, 'hidden', `cycle ${cycle}: scroll should be locked`);
        assert.ok(Math.abs(state.scrollY - scrollBefore) <= 2, `cycle ${cycle}: opening should not jump the page`);

        if (cycle === 0) {
            await pressKey('Enter', 'Enter', 13, '\r');
        } else {
            await pressKey('Escape', 'Escape', 27);
        }
        await waitFor(closedState);
        state = await readLightbox();
        assert.equal(state.open, false, `cycle ${cycle}: should close`);
        assert.notEqual(state.htmlOverflowY, 'hidden', `cycle ${cycle}: scroll lock should be removed`);
        assert.equal(state.activeIsTrigger, true, `cycle ${cycle}: focus should return to the trigger`);
        assert.ok(Math.abs(state.scrollY - scrollBefore) <= 2, `cycle ${cycle}: closing should preserve scroll position`);
    }
});

test('browser: lightbox fits a 320x568 mobile viewport with a reachable close button', { skip: skipReason }, async () => {
    await browser.setViewport(320, 568);
    await browser.navigate(`${url}/`);
    await openLightbox();
    const state = await readLightbox();
    assert.equal(state.open, true);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.ok(state.panelRect, 'panel missing');
    assert.ok(state.panelRect.left >= -1 && state.panelRect.right <= state.viewportWidth + 1, 'panel should fit viewport width');
    assert.ok(state.panelRect.top >= -1 && state.panelRect.bottom <= state.viewportHeight + 1, 'panel should fit viewport height');
    assert.ok(state.closeRect.width >= 40 && state.closeRect.height >= 40, 'close target should be at least 40x40');
    assert.ok(state.closeRect.left >= 0 && state.closeRect.right <= state.viewportWidth && state.closeRect.top >= 0 && state.closeRect.bottom <= state.viewportHeight, 'close button should stay inside the viewport');
});

test('browser: lightbox caption stays inside the panel on short landscape and square viewports', { skip: skipReason }, async () => {
    for (const [width, height] of [[568, 320], [320, 320], [320, 480]]) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/`);
        await openLightbox();
        const state = await readLightbox();
        const label = `${width}x${height}`;
        assert.equal(state.open, true, `${label}: should open`);
        assert.ok(state.panelRect, `${label}: panel missing`);
        assert.ok(state.captionRect, `${label}: caption missing`);
        assert.ok(state.panelRect.top >= -1 && state.panelRect.bottom <= height + 1, `${label}: panel should fit viewport height`);
        assert.ok(state.captionRect.bottom <= state.panelRect.bottom + 1, `${label}: caption bottom ${state.captionRect.bottom} is clipped by panel bottom ${state.panelRect.bottom}`);
        assert.ok(state.captionRect.top >= state.panelRect.top - 1, `${label}: caption should be inside panel top`);
        assert.ok(state.captionRect.bottom <= height + 1, `${label}: caption should be inside viewport`);
        assert.ok(state.captionRect.height > 0, `${label}: caption should be visible`);
        assert.ok(state.closeRect.left >= 0 && state.closeRect.right <= width && state.closeRect.top >= 0 && state.closeRect.bottom <= height, `${label}: close button should stay inside viewport`);
        assert.ok(state.scrollWidth <= state.viewportWidth + 1, `${label}: horizontal overflow`);
    }
});

test('browser: without javascript the portrait links to the image and no dialog opens', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = browser.waitForEvent('Page.loadEventFired');
    await browser.send('Page.navigate', { url: `${url}/` });
    await loaded;
    await browser.send('Emulation.setScriptExecutionDisabled', { value: false });
    const state = await browser.evaluate(`(() => {
        const trigger = document.querySelector('[data-portrait-open]');
        const dialog = document.getElementById('portrait-lightbox');
        const rect = trigger.getBoundingClientRect();
        return {
            href: trigger.getAttribute('href'),
            visible: rect.width > 0 && rect.height > 0 && getComputedStyle(trigger).visibility !== 'hidden',
            open: dialog ? dialog.open : null
        };
    })()`);
    assert.equal(state.href, '/img/head-shot.webp');
    assert.equal(state.visible, true);
    assert.equal(state.open, false);
});
