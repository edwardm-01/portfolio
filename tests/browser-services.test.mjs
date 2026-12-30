import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browserAvailable = Boolean(findChromium());
const skipReason = browserAvailable ? false : 'no Chromium binary available for browser tests';

function readArcState() {
    return `(() => {
        const stage = document.querySelector('.services-arc-stage');
        const stageRect = stage.getBoundingClientRect();
        const cards = [...document.querySelectorAll('.service-card')];
        const items = cards.map((card, index) => {
            const rect = card.getBoundingClientRect();
            const style = getComputedStyle(card);
            const heading = card.querySelector('h3');
            return {
                id: card.id,
                title: heading ? heading.textContent.trim() : '',
                index,
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
                layoutWidth: card.offsetWidth,
                layoutHeight: card.offsetHeight,
                slotX: parseFloat(card.style.getPropertyValue('--arc-x')),
                slotY: parseFloat(card.style.getPropertyValue('--arc-y')),
                translate: style.translate,
                rotate: style.rotate,
                scale: style.scale,
                transform: style.transform,
                zIndex: style.zIndex,
                active: card.classList.contains('is-active'),
                ariaCurrent: card.getAttribute('aria-current')
            };
        });
        return {
            stage: { left: stageRect.left, right: stageRect.right, top: stageRect.top, bottom: stageRect.bottom, height: stageRect.height, width: stageRect.width },
            cards: items,
            innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            statusText: document.querySelector('.services-arc-status').textContent,
            guideD: document.querySelector('.services-arc-guide path').getAttribute('d'),
            guideViewBox: document.querySelector('.services-arc-guide').getAttribute('viewBox')
        };
    })()`;
}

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

test('browser: card geometry stays inside stage and viewport across widths and focus states', { skip: skipReason }, async () => {
    const widths = [900, 1024, 1280, 1440, 1920];
    for (const width of widths) {
        await browser.setViewport(width, 1000);
        await browser.navigate(`${url}/`);
        await browser.evaluate(`(() => {
            const arc = document.querySelector('.services-arc');
            arc.classList.add('is-instant');
            window.scrollTo({ top: document.getElementById('services').offsetTop, behavior: 'instant' });
        })()`);
        for (let focus = 0; focus < 4; focus++) {
            await browser.evaluate(`(() => {
                const cards = [...document.querySelectorAll('.service-card')];
                cards[${focus}].click();
            })()`);
            const state = await browser.evaluate(readArcState());
            const stage = state.stage;
            assert.ok(stage.height > 300, `${width}px stage has height ${stage.height}`);
            assert.ok(Math.abs(parseFloat(state.guideViewBox.split(' ')[2]) - stage.width) < 1.5, 'guide viewBox matches stage width');
            assert.match(state.guideD, /^M /);

            for (const card of state.cards) {
                assert.ok(!card.translate.includes('NaN') && !card.rotate.includes('NaN'), `${width}px ${card.id} has NaN transform`);
                assert.ok(card.left >= stage.left - 1, `${width}px ${card.id} left ${card.left.toFixed(1)} < stage ${stage.left.toFixed(1)}`);
                assert.ok(card.right <= stage.right + 1, `${width}px ${card.id} right ${card.right.toFixed(1)} > stage ${stage.right.toFixed(1)}`);
                assert.ok(card.left >= -1, `${width}px ${card.id} overflows viewport left ${card.left.toFixed(1)}`);
                assert.ok(card.right <= state.innerWidth + 1, `${width}px ${card.id} overflows viewport right ${card.right.toFixed(1)}`);
                assert.ok(card.top >= stage.top - 1, `${width}px ${card.id} top ${card.top.toFixed(1)} < stage top ${stage.top.toFixed(1)}`);
                assert.ok(card.bottom <= stage.bottom + 1, `${width}px ${card.id} bottom ${card.bottom.toFixed(1)} > stage bottom ${stage.bottom.toFixed(1)}`);
            }

            const active = state.cards.filter(card => card.active);
            assert.equal(active.length, 1, 'exactly one active card');
            assert.equal(active[0].index, focus);
            assert.equal(active[0].ariaCurrent, 'true');
            assert.equal(active[0].zIndex, '20');
            assert.equal(state.statusText, `Focused service: ${active[0].title}`);

            for (let i = 0; i < 3; i++) {
                const spacing = state.cards[i + 1].slotX - state.cards[i].slotX;
                const overlapRatio = (state.cards[i].layoutWidth - spacing) / state.cards[i].layoutWidth;
                assert.ok(spacing > 0, 'card order preserved');
                assert.ok(overlapRatio <= 0.35, `${width}px cards ${i}-${i + 1} overlap ${(overlapRatio * 100).toFixed(1)}% (> 35%)`);
                assert.ok(overlapRatio >= 0.02, `${width}px cards ${i}-${i + 1} do not overlap (${(overlapRatio * 100).toFixed(1)}%)`);
            }
        }
    }
});

test('browser: footer anchor scrolls to final card position and moves DOM focus', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`document.querySelector('footer a[href="#service-consulting"]').click()`);
    const readAnchorState = `(() => {
        const navbar = document.querySelector('.navbar');
        const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0;
        const card = document.getElementById('service-consulting');
        const rect = card.getBoundingClientRect();
        return {
            activeId: document.activeElement ? document.activeElement.id : '',
            navbarBottom,
            cardTop: rect.top,
            scrollY: window.scrollY,
            isActive: card.classList.contains('is-active'),
            activeCount: document.querySelectorAll('.service-card.is-active').length
        };
    })()`;
    let result = await browser.evaluate(readAnchorState);
    let previous = null;
    for (let attempt = 0; attempt < 80; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        result = await browser.evaluate(readAnchorState);
        const stable = previous
            && Math.abs(result.cardTop - previous.cardTop) < 0.25
            && Math.abs(result.scrollY - previous.scrollY) < 0.25;
        if (result.activeId === 'service-consulting' && result.isActive && stable
            && result.cardTop >= result.navbarBottom - 1
            && result.cardTop <= result.navbarBottom + 24) {
            break;
        }
        previous = result;
    }
    assert.equal(result.activeId, 'service-consulting');
    assert.equal(result.isActive, true);
    assert.equal(result.activeCount, 1);
    assert.ok(result.cardTop >= result.navbarBottom - 1, `card top ${result.cardTop.toFixed(1)} sits under navbar bottom ${result.navbarBottom.toFixed(1)}`);
    assert.ok(result.cardTop <= result.navbarBottom + 40, `card top ${result.cardTop.toFixed(1)} is too far below navbar bottom ${result.navbarBottom.toFixed(1)}`);
});

test('browser: hovering one card lifts only it and brings it above the active card', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`(() => {
        const arc = document.querySelector('.services-arc');
        arc.classList.add('is-instant');
        window.scrollTo({ top: document.getElementById('services').offsetTop + 120, behavior: 'instant' });
        document.querySelectorAll('.service-card')[3].click();
    })()`);
    await new Promise(resolve => setTimeout(resolve, 150));
    const candidates = await browser.evaluate(`(() => {
        const card = document.querySelectorAll('.service-card')[0];
        const rect = card.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const points = [];
        for (let fy = 0.5; fy >= 0.15; fy -= 0.1) {
            for (let fx = 0.5; fx >= 0.15; fx -= 0.1) {
                for (const sx of [fx, 1 - fx]) {
                    for (const sy of [fy, 1 - fy]) {
                        const x = rect.left + rect.width * sx;
                        const y = rect.top + rect.height * sy;
                        const hit = document.elementFromPoint(x, y);
                        if (hit && (hit === card || card.contains(hit))) {
                            points.push({ x, y, distance: Math.hypot(x - cx, y - cy) });
                        }
                    }
                }
            }
        }
        points.sort((a, b) => a.distance - b.distance);
        return points.slice(0, 8);
    })()`);
    let state;
    for (const target of candidates) {
        await browser.mouseMove(target.x, target.y);
        for (let attempt = 0; attempt < 10; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 40));
            state = await browser.evaluate(readArcState());
            if (state.cards[0].zIndex === '30') break;
        }
        if (state && state.cards[0].zIndex === '30') break;
    }
    assert.ok(state, 'hover candidates existed');
    const hovered = state.cards[0];
    const active = state.cards[3];
    assert.equal(hovered.zIndex, '30', 'hovered card should paint above active card');
    assert.equal(hovered.rotate, '0deg');
    assert.equal(active.zIndex, String(10 - Math.abs(3 - 3)), 'active card yields stacking while another card is hovered');
    assert.equal(active.scale, '1', 'active card lift is suppressed while another card is hovered');
    assert.equal(active.transform, 'none', 'active card transform lift is suppressed while another card is hovered');
    const liftedCount = state.cards.filter(card => card.transform !== 'none').length;
    assert.ok(liftedCount <= 1, `expected at most one lifted card, got ${liftedCount}`);
});

test('browser: reduced motion is instant and follows live preference changes', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.navigate(`${url}/`);
    const reduced = await browser.evaluate(`(() => {
        const arc = document.querySelector('.services-arc');
        const card = document.querySelector('.service-card');
        const style = getComputedStyle(card);
        return {
            isInstant: arc.classList.contains('is-instant'),
            transitionDuration: style.transitionDuration,
            transitionProperty: style.transitionProperty
        };
    })()`);
    assert.equal(reduced.isInstant, true);
    assert.ok(reduced.transitionProperty === 'none' || /^0(\.0+1)?m?s/.test(reduced.transitionDuration), `unexpected reduced transition: ${reduced.transitionProperty} ${reduced.transitionDuration}`);

    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    let live = true;
    for (let attempt = 0; attempt < 20; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        live = await browser.evaluate(`document.querySelector('.services-arc').classList.contains('is-instant')`);
        if (!live) break;
    }
    assert.equal(live, false, 'live preference change should remove .is-instant');
    await browser.send('Emulation.setEmulatedMedia', { features: [] });
});

test('browser: no-JS fallback keeps services as a readable grid and hides inert controls', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = browser.waitForEvent('Page.loadEventFired');
    await browser.send('Page.navigate', { url: `${url}/` });
    await loaded;
    await browser.send('Emulation.setScriptExecutionDisabled', { value: false });
    await browser.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
    const fallback = await browser.evaluate(`(() => {
        const stage = document.querySelector('.services-arc-stage');
        const guide = document.querySelector('.services-arc-guide');
        const controls = document.querySelector('.services-arc-controls');
        const card = document.querySelector('.service-card');
        const grid = getComputedStyle(stage);
        return {
            hasJsClass: document.documentElement.classList.contains('js'),
            stageDisplay: grid.display,
            columns: grid.gridTemplateColumns.split(' ').length,
            cardPosition: getComputedStyle(card).position,
            cardWidth: card.getBoundingClientRect().width,
            guideDisplay: getComputedStyle(guide).display,
            controlsDisplay: getComputedStyle(controls).display
        };
    })()`);
    assert.equal(fallback.hasJsClass, false);
    assert.equal(fallback.stageDisplay, 'grid');
    assert.equal(fallback.columns, 2, 'desktop no-JS fallback should use the 2-column grid');
    assert.equal(fallback.cardPosition, 'relative');
    assert.ok(fallback.cardWidth > 200, `fallback card too narrow: ${fallback.cardWidth}`);
    assert.equal(fallback.guideDisplay, 'none');
    assert.equal(fallback.controlsDisplay, 'none');
});
