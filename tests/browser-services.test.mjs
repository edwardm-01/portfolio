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

test('browser: services split renders 5 tabs/panels with no overflow across breakpoints', { skip: skipReason }, async () => {
    for (const [width, height] of [[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,800]]) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/?case=breakpoints-${width}#services`);
        await new Promise(r => setTimeout(r, 400));
        const state = await browser.evaluate(`(() => {
            const tabs = [...document.querySelectorAll('#services .service-tab')];
            const panels = [...document.querySelectorAll('#services .service-panel')];
            const activeTabs = tabs.filter(t => t.classList.contains('is-active'));
            const activePanels = panels.filter(p => p.classList.contains('is-active') && !p.hidden);
            const rects = tabs.map(c => { const r=c.getBoundingClientRect(); return {w:r.width,h:r.height,l:r.left,r:r.right,t:r.top}; });
            return {
                tabCount: tabs.length,
                panelCount: panels.length,
                activeTabCount: activeTabs.length,
                activePanelCount: activePanels.length,
                sw: document.documentElement.scrollWidth,
                vw: window.innerWidth,
                overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
                ids: panels.map(p=>p.id),
                activeId: activePanels[0]?.id || null,
                anyBad: rects.some(r => r.w < 100 || r.l < -2 || r.r > window.innerWidth + 2),
            };
        })()`);
        assert.equal(state.tabCount, 5, `expected 5 tabs at ${width}`);
        assert.equal(state.panelCount, 5, `expected 5 panels at ${width}`);
        assert.equal(state.activeTabCount, 1, `expected 1 active tab at ${width}`);
        assert.equal(state.activePanelCount, 1, `expected 1 active panel at ${width}`);
        assert.deepEqual(state.ids, ['service-websites','service-software','service-support','service-consulting','service-automation']);
        assert.equal(state.activeId, 'service-websites', `first service should be active at ${width}`);
        assert.ok(!state.overflow, `horizontal overflow at ${width}: ${state.sw}>${state.vw}`);
        assert.ok(!state.anyBad, `tab bounds bad at ${width}`);
    }
});

test('browser: clicking a service tab updates the detail panel (desktop)', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/?case=desktop-tabs#services`);
    await new Promise(r => setTimeout(r, 400));
    const before = await browser.evaluate(`(() => ({ active: document.querySelector('.service-tab.is-active')?.dataset.serviceTarget, panel: document.querySelector('.service-panel.is-active')?.id }))()`);
    assert.deepEqual(before, { active: 'service-websites', panel: 'service-websites' });

    await browser.evaluate(`document.querySelector('[data-service-target="service-consulting"]').click()`);
    await new Promise(r => setTimeout(r, 250));
    const after = await browser.evaluate(`(() => {
        const activeTab = document.querySelector('.service-tab.is-active');
        const activePanel = document.querySelector('.service-panel.is-active');
        return {
            active: activeTab?.dataset.serviceTarget,
            panel: activePanel?.id,
            ariaSelected: activeTab?.getAttribute('aria-selected'),
            expanded: activeTab?.getAttribute('aria-expanded'),
            hidden: activePanel?.hidden,
            heading: activePanel?.querySelector('h3')?.textContent.trim(),
            cta: activePanel?.querySelector('a.service-cta')?.getAttribute('href'),
        };
    })()`);
    assert.equal(after.active, 'service-consulting');
    assert.equal(after.panel, 'service-consulting');
    assert.equal(after.ariaSelected, 'true');
    assert.equal(after.expanded, 'true');
    assert.equal(after.hidden, false);
    assert.match(after.heading, /Digital Transformation/);
    assert.equal(after.cta, '#contact');
});

test('browser: mobile accordion shows one expanded service at a time', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/?case=mobile-accordion#services`);
    await new Promise(r => setTimeout(r, 400));
    const initial = await browser.evaluate(`(() => ({
        active: document.querySelector('.service-tab.is-active')?.dataset.serviceTarget,
        visiblePanels: [...document.querySelectorAll('.service-panel')].filter(p => !p.hidden).map(p=>p.id),
    }))()`);
    assert.equal(initial.active, 'service-websites');
    assert.deepEqual(initial.visiblePanels, ['service-websites']);

    await browser.evaluate(`document.querySelector('[data-service-target="service-support"]').click()`);
    await new Promise(r => setTimeout(r, 250));
    const after = await browser.evaluate(`(() => {
        const tabs = [...document.querySelectorAll('.service-tab')].map(t => ({id:t.dataset.serviceTarget, active:t.classList.contains('is-active'), expanded:t.getAttribute('aria-expanded')}));
        const visiblePanels = [...document.querySelectorAll('.service-panel')].filter(p => !p.hidden).map(p=>p.id);
        return { tabs, visiblePanels };
    })()`);
    assert.deepEqual(after.visiblePanels, ['service-support']);
    const support = after.tabs.find(t => t.id === 'service-support');
    const web = after.tabs.find(t => t.id === 'service-websites');
    assert.equal(support.active, true);
    assert.equal(support.expanded, 'true');
    assert.equal(web.active, false);
    assert.equal(web.expanded, 'false');
});

test('browser: service CTAs point to contact and active CTA is visible/clickable', { skip: skipReason }, async () => {
    await browser.setViewport(1280, 900);
    await browser.navigate(`${url}/?case=service-ctas#services`);
    await new Promise(r => setTimeout(r, 300));
    const state = await browser.evaluate(`(() => {
        const panels = [...document.querySelectorAll('#services .service-panel')];
        return panels.map(panel => {
            const a = panel.querySelector('a[href="#contact"]');
            const r = a ? a.getBoundingClientRect() : null;
            return { id: panel.id, hasContact: !!a, text: a?.textContent.trim(), w: r?.width||0, h: r?.height||0, hidden: panel.hidden };
        });
    })()`);
    assert.equal(state.length, 5);
    for (const item of state) {
        assert.equal(item.hasContact, true, `${item.id} missing #contact CTA`);
        assert.ok(item.text.length > 5, `${item.id} CTA missing text`);
    }
    // active panel CTA is actually visible
    const active = state.find(s => s.id === 'service-websites');
    assert.ok(active.w > 40 && active.h > 20, `active CTA too small: ${JSON.stringify(active)}`);
});
