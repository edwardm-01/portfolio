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

const readHero = `(() => {
    const hero = document.querySelector('.hero');
    const heading = hero.querySelector('.hero-name');
    const primary = hero.querySelector('.btn-primary');
    const facts = [...hero.querySelectorAll('.fact')].map(fact => {
        const rect = fact.getBoundingClientRect();
        return { top: rect.top, width: rect.width, text: fact.innerText };
    });
    const heroRect = hero.getBoundingClientRect();
    return {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        heroHeight: heroRect.height,
        heroBottom: heroRect.bottom,
        headingTop: heading.getBoundingClientRect().top,
        headingBottom: heading.getBoundingClientRect().bottom,
        primaryTop: primary.getBoundingClientRect().top,
        primaryBottom: primary.getBoundingClientRect().bottom,
        primaryHref: primary.getAttribute('href'),
        headingText: heading.innerText,
        facts,
        hasProfileCard: Boolean(document.querySelector('[data-profile-swing], .profile-card')),
        hasPortraitInHero: Boolean(hero.querySelector('img'))
    };
})()`;

test('browser: hero stays readable and proof facts fit one row on desktop', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readHero);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.ok(state.headingTop >= 0 && state.headingBottom <= state.viewportHeight);
    assert.ok(state.primaryTop >= 0 && state.primaryBottom <= state.viewportHeight, 'primary CTA should sit above the fold');
    assert.equal(state.primaryHref, '#contact');
    assert.equal(state.hasProfileCard, false);
    assert.equal(state.hasPortraitInHero, false);
    assert.equal(state.facts.length, 3);
    assert.ok(Math.max(...state.facts.map(fact => fact.top)) - Math.min(...state.facts.map(fact => fact.top)) < 2, 'facts should share one row');
    assert.match(state.headingText, /Technology that helps your business/);
});

test('browser: compact mobile hero gets to the challenge section quickly without overflow', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readHero);
    assert.ok(state.scrollWidth <= state.viewportWidth + 1, `horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
    assert.ok(state.primaryTop >= 0 && state.primaryBottom <= state.viewportHeight, 'primary CTA should sit above the fold');
    assert.equal(state.hasProfileCard, false);
    assert.equal(state.facts.length, 3);
    assert.ok(state.facts.every(fact => fact.width > 60), 'facts should remain readable');
    assert.match(state.headingText, /Technology that helps your business/);
    assert.ok(state.heroHeight < 1100, `mobile hero is too tall: ${Math.round(state.heroHeight)}px`);
});

test('browser: hero copy and CTAs remain available without javascript', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = browser.waitForEvent('Page.loadEventFired');
    await browser.send('Page.navigate', { url: `${url}/` });
    await loaded;
    await browser.send('Emulation.setScriptExecutionDisabled', { value: false });
    const state = await browser.evaluate(`(() => {
        const hero = document.querySelector('.hero');
        const primary = hero.querySelector('a.btn-primary');
        const secondary = hero.querySelector('a.btn-outline');
        return {
            heading: hero.querySelector('h1').innerText,
            primaryText: primary.innerText.trim(),
            primaryHref: primary.getAttribute('href'),
            secondaryText: secondary.innerText.trim(),
            secondaryHref: secondary.getAttribute('href'),
            factsText: hero.querySelector('.hero-facts').innerText
        };
    })()`);
    assert.match(state.heading, /Technology that helps your business/);
    assert.match(state.heading, /get found/);
    assert.match(state.primaryText, /Tell me what’s slowing you down|Tell me what's slowing you down/);
    assert.equal(state.primaryHref, '#contact');
    assert.equal(state.secondaryText, 'See live projects');
    assert.equal(state.secondaryHref, '#work');
    assert.match(state.factsText, /150\+/);
});
