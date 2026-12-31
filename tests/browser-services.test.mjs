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
        const cardCount = await browser.evaluate(`document.querySelectorAll('.service-card').length`);
        assert.equal(cardCount, 5);
        for (let focus = 0; focus < cardCount; focus++) {
            await browser.evaluate(`(() => {
                const cards = [...document.querySelectorAll('.service-card')];
                cards[${focus}].click();
            })()`);
            const state = await browser.evaluate(readArcState());
            const stage = state.stage;
            assert.ok(stage.height > 300, `${width}px stage has height ${stage.height}`);
            assert.ok(state.scrollWidth <= state.innerWidth + 1, `${width}px page overflows horizontally (${state.scrollWidth} > ${state.innerWidth})`);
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

            for (let i = 0; i < state.cards.length - 1; i++) {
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
    await browser.evaluate(`document.querySelector('footer a[href="#service-automation"]').click()`);
    const readAnchorState = `(() => {
        const navbar = document.querySelector('.navbar');
        const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0;
        const card = document.getElementById('service-automation');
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
        if (result.activeId === 'service-automation' && result.isActive && stable
            && result.cardTop >= result.navbarBottom - 1
            && result.cardTop <= result.navbarBottom + 24) {
            break;
        }
        previous = result;
    }
    assert.equal(result.activeId, 'service-automation');
    assert.equal(result.isActive, true);
    assert.equal(result.activeCount, 1);
    assert.ok(result.cardTop >= result.navbarBottom - 1, `card top ${result.cardTop.toFixed(1)} sits under navbar bottom ${result.navbarBottom.toFixed(1)}`);
    assert.ok(result.cardTop <= result.navbarBottom + 40, `card top ${result.cardTop.toFixed(1)} is too far below navbar bottom ${result.navbarBottom.toFixed(1)}`);
});

test('browser: footer anchor still focuses the service card below 900px in grid fallback', { skip: skipReason }, async () => {
    await browser.setViewport(760, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`document.querySelector('footer a[href="#service-automation"]').click()`);
    const read = `(() => {
        const navbar = document.querySelector('.navbar');
        const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0;
        const card = document.getElementById('service-automation');
        const rect = card.getBoundingClientRect();
        return {
            activeId: document.activeElement ? document.activeElement.id : '',
            navbarBottom,
            cardTop: rect.top,
            scrollY: window.scrollY,
            position: getComputedStyle(card).position
        };
    })()`;
    let state = await browser.evaluate(read);
    let previous = null;
    for (let attempt = 0; attempt < 80; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        state = await browser.evaluate(read);
        const stable = previous
            && Math.abs(state.cardTop - previous.cardTop) < 0.25
            && Math.abs(state.scrollY - previous.scrollY) < 0.25;
        if (state.activeId === 'service-automation' && stable && state.cardTop >= state.navbarBottom - 1) break;
        previous = state;
    }
    assert.equal(state.position, 'relative', 'below 900px the card stays in the grid flow');
    assert.equal(state.activeId, 'service-automation');
    assert.ok(state.cardTop >= state.navbarBottom - 1, `card top ${state.cardTop.toFixed(1)} sits under navbar bottom ${state.navbarBottom.toFixed(1)}`);
});

test('browser: hovering one card lifts only it and brings it above the active card', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`(() => {
        const arc = document.querySelector('.services-arc');
        arc.classList.add('is-instant');
        window.scrollTo({ top: document.getElementById('services').offsetTop + 120, behavior: 'instant' });
        document.querySelectorAll('.service-card')[4].click();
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
    const active = state.cards[4];
    assert.equal(hovered.zIndex, '30', 'hovered card should paint above active card');
    assert.equal(hovered.rotate, '0deg');
    assert.equal(active.zIndex, String(10 - Math.abs(4 - 4)), 'active card yields stacking while another card is hovered');
    assert.equal(active.scale, '1', 'active card lift is suppressed while another card is hovered');
    assert.equal(active.transform, 'none', 'active card transform lift is suppressed while another card is hovered');
    const liftedCount = state.cards.filter(card => card.transform !== 'none').length;
    assert.ok(liftedCount <= 1, `expected at most one lifted card, got ${liftedCount}`);
});

test('browser: keyboard region focus, arrows and controls keep the active card visibly lifted and focused', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`(() => {
        document.querySelector('.services-arc').classList.add('is-instant');
        window.scrollTo({ top: document.getElementById('services').offsetTop + 80, behavior: 'instant' });
    })()`);
    const readFocusState = `(() => {
        const cards = [...document.querySelectorAll('.service-card')];
        const activeIndex = cards.findIndex(card => card.classList.contains('is-active'));
        const active = cards[activeIndex];
        const style = getComputedStyle(active);
        const heading = active.querySelector('h3');
        return {
            activeIndex,
            activeId: active.id,
            focusedId: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : '',
            focusedClass: document.activeElement ? document.activeElement.className : '',
            transform: style.transform,
            scale: style.scale,
            rotate: style.rotate,
            zIndex: style.zIndex,
            lifted: cards.map(card => getComputedStyle(card).transform !== 'none'),
            statusText: document.querySelector('.services-arc-status').textContent,
            expectedStatus: 'Focused service: ' + heading.textContent.trim()
        };
    })()`;
    const press = async key => {
        const code = key === 'ArrowRight' ? 39 : 37;
        await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code });
        await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code });
        await new Promise(resolve => setTimeout(resolve, 80));
    };

    const initial = await browser.evaluate(readFocusState);
    assert.equal(initial.statusText, '', 'initial render should not write the live status');
    assert.equal(initial.activeIndex, 2, 'the middle service starts focused for five cards');
    await browser.evaluate(`document.querySelector('.services-arc').focus()`);
    await press('ArrowRight');
    let state = await browser.evaluate(readFocusState);
    assert.equal(state.activeIndex, 3, 'ArrowRight from the region advances to the next service');
    assert.equal(state.activeId, 'service-consulting');
    assert.equal(state.focusedId, 'service-consulting', 'ArrowRight moves DOM focus to the new active card');
    assert.equal(state.statusText, state.expectedStatus);
    assert.notEqual(state.transform, 'none', 'active card keeps its lift with card focus');
    assert.equal(state.scale, '1.025');
    assert.equal(state.rotate, '0deg');
    assert.equal(state.zIndex, '20');
    assert.equal(state.lifted.filter(Boolean).length, 1, 'only the active card lifts');

    await browser.evaluate(`(() => {
        const next = document.querySelector('[data-arc-step="next"]');
        next.focus();
        next.click();
    })()`);
    await new Promise(resolve => setTimeout(resolve, 80));
    state = await browser.evaluate(readFocusState);
    assert.equal(state.activeIndex, 4, 'next button advances the arc');
    assert.equal(state.activeId, 'service-automation');
    assert.ok(state.focusedClass.includes('services-arc-btn'), 'focus stays on the pressed control');
    assert.notEqual(state.transform, 'none', 'active card stays lifted while the control has focus');
    assert.equal(state.scale, '1.025');
    assert.equal(state.rotate, '0deg');
    assert.equal(state.zIndex, '20');
    assert.equal(state.lifted.filter(Boolean).length, 1, 'only the active card lifts while the control has focus');

    await browser.evaluate(`document.querySelectorAll('.service-card')[1].focus()`);
    await new Promise(resolve => setTimeout(resolve, 60));
    const focusedOther = await browser.evaluate(readFocusState);
    assert.equal(focusedOther.activeIndex, 4);
    assert.equal(focusedOther.transform, 'none', 'active lift yields while a different card has focus');
    assert.equal(focusedOther.lifted.filter(Boolean).length, 1, 'focused other card becomes the only lifted card');

    await press('ArrowRight');
    state = await browser.evaluate(readFocusState);
    assert.equal(state.activeIndex, 0, 'ArrowRight wraps to the first service');
    assert.equal(state.activeId, 'service-websites');
    assert.equal(state.focusedId, 'service-websites', 'ArrowRight moves focus from the previously focused card to the new active card');
    assert.notEqual(state.transform, 'none');
    assert.equal(state.scale, '1.025');
    assert.equal(state.rotate, '0deg');
    assert.equal(state.zIndex, '20');
    assert.equal(state.lifted.filter(Boolean).length, 1, 'the previously focused card no longer lifts');

    const beforeResizeStatus = state.statusText;
    await browser.setViewport(1280, 900);
    await new Promise(resolve => setTimeout(resolve, 150));
    const resized = await browser.evaluate(readFocusState);
    assert.equal(resized.statusText, beforeResizeStatus, 'resize should not rewrite identical live status');
});

test('browser: late card metric changes re-solve geometry and stage height', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`document.querySelector('.services-arc').classList.add('is-instant')`);
    const before = await browser.evaluate(`(() => {
        const cards = [...document.querySelectorAll('.service-card')];
        const stage = document.querySelector('.services-arc-stage');
        return {
            stageHeight: parseFloat(stage.style.height),
            xs: cards.map(card => card.style.getPropertyValue('--arc-x')).join('|'),
            widths: cards.map(card => card.offsetWidth)
        };
    })()`);
    await browser.evaluate(`(() => {
        const style = document.createElement('style');
        style.id = 'late-metric-change';
        style.textContent = '.services-arc .service-card { width: 220px !important; }';
        document.head.appendChild(style);
    })()`);
    let after = before;
    for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        after = await browser.evaluate(`(() => {
            const cards = [...document.querySelectorAll('.service-card')];
            const stage = document.querySelector('.services-arc-stage');
            const stageRect = stage.getBoundingClientRect();
            return {
                stageHeight: parseFloat(stage.style.height),
                xs: cards.map(card => card.style.getPropertyValue('--arc-x')).join('|'),
                widths: cards.map(card => card.offsetWidth),
                overflow: cards.some(card => {
                    const rect = card.getBoundingClientRect();
                    return rect.left < -1 || rect.right > innerWidth + 1 || rect.top < stageRect.top - 1 || rect.bottom > stageRect.bottom + 1;
                })
            };
        })()`);
        if (after.widths.every(width => width === 220) && after.xs !== before.xs && !after.overflow) break;
    }
    assert.ok(after.widths.every(width => width === 220), `cards should adopt late width change: ${after.widths}`);
    assert.notEqual(after.xs, before.xs, 'late metric change should re-solve card positions');
    assert.ok(!after.overflow, 'cards should stay inside stage and viewport after late re-layout');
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
