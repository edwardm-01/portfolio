import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/animations.js'), 'utf8');

function processSection() {
    const processStart = html.indexOf('id="process"');
    const sectionStart = html.lastIndexOf('<section', processStart);
    assert.notEqual(sectionStart, -1, 'process section missing');
    return html.slice(sectionStart, html.indexOf('</section>', processStart));
}

test('process has exactly 4 stages in required order with required copy', () => {
    const section = processSection();
    const headings = [...section.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m => m[1]);
    assert.deepEqual(headings, [
        'Map the real problem',
        'Define the right solution',
        'Make the solution practical',
        'Support and improve over time'
    ]);
    const kickers = [...section.matchAll(/<p class="process-step-kicker">[\s\S]*?<\/span>\s*([^<]+)<\/p>/g)].map(m => m[1].trim());
    assert.deepEqual(kickers, ['Understand', 'Plan', 'Build', 'Improve']);
    assert.match(section, /discuss what is happening, who it affects, the current challenges, and what needs to improve/i);
    assert.match(section, /agree on the approach, scope, priorities, tools, deliverables, and expected outcome before implementation/i);
    assert.match(section, /design, develop, configure, and test the agreed website, software, automation, network, or IT solution/i);
    assert.match(section, /hand over documentation and guidance, address issues, and help improve the solution as business needs evolve/i);
    assert.equal((section.match(/class="process-step /g) ?? []).length, 4);
});

test('process uses one continuous S SVG path connecting 4 markers on desktop and mobile', () => {
    const section = processSection();
    assert.match(section, /id="processPathDesktop"[\s\S]*?d="M[^"]*C[^"]*C[^"]*C[^"]*"/);
    assert.match(section, /id="processPathMobile"[\s\S]*?d="M[^"]*C[^"]*C[^"]*C[^"]*"/);
    assert.match(section, /id="processDotDesktop"/);
    assert.match(section, /id="processDotMobile"/);
    // 4 marker groups per svg = 8 total
    assert.equal((section.match(/class="process-marker"/g) ?? []).length, 8);
    assert.equal((section.match(/class="process-s-node-label"[^>]*>0[1-4]</g) ?? []).length, 8);
    // alternating desktop positions
    assert.match(section, /process-step--left process-step--1/);
    assert.match(section, /process-step--right process-step--2/);
    assert.match(section, /process-step--left process-step--3/);
    assert.match(section, /process-step--right process-step--4/);
});

test('process CSS uses 3-column desktop grid and mobile left-timeline layout', () => {
    assert.match(css, /\.process-layout\s*\{[^}]*display:\s*grid/s);
    // 3-column structure: left cards, center svg timeline, right cards
    assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*minmax\([^)]+\)\s*minmax\(0,\s*1fr\)/);
    assert.match(css, /\.process-roadmap--s \.process-step--1\s*\{[^}]*grid-column:\s*1/s);
    assert.match(css, /\.process-roadmap--s \.process-step--2\s*\{[^}]*grid-column:\s*3/s);
    assert.match(css, /\.process-roadmap--s \.process-step--3\s*\{[^}]*grid-column:\s*1/s);
    assert.match(css, /\.process-roadmap--s \.process-step--4\s*\{[^}]*grid-column:\s*3/s);
    // mobile: path left, cards right
    assert.match(css, /@media \(max-width: 1023px\)\s*\{[\s\S]*?\.process-layout\s*\{[^}]*padding-left:/s);
    assert.match(css, /@media \(max-width: 1023px\)\s*\{[\s\S]*?\.process-s-svg--mobile\s*\{[^}]*position:\s*absolute/s);
});

test('process animation JS uses path length/progress and respects reduced motion', () => {
    assert.match(js, /getTotalLength/);
    assert.match(js, /getPointAtLength/);
    assert.match(js, /strokeDashoffset/);
    assert.match(js, /prefers-reduced-motion/);
    assert.match(js, /setProgress\(pair, 1\)/);
    assert.match(js, /process-marker/);
    assert.match(js, /is-active/);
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

function rectsOverlap(a, b, pad = 2) {
    return !(a.right <= b.left + pad || a.left >= b.right - pad || a.bottom <= b.top + pad || a.top >= b.bottom - pad);
}

test('browser: 4 process cards align to timeline with no overlap/overflow', { skip: skipReason }, async () => {
    for (const [width, height] of [[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,800]]) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/`);
        await browser.evaluate(`new Promise(r => { window.scrollTo({top: document.querySelector('#process').offsetTop - 120, behavior:'instant'}); setTimeout(r, 800); })`);
        const state = await browser.evaluate(`(() => {
            const steps = [...document.querySelectorAll('.process-step')];
            const cards = [...document.querySelectorAll('.process-step-copy')];
            const svg = [...document.querySelectorAll('.process-s-svg')].find(s => getComputedStyle(s).display !== 'none');
            const path = svg ? svg.querySelector('.process-s-path--active') : null;
            const dot = svg ? svg.querySelector('.process-s-dot') : null;
            const markers = svg ? [...svg.querySelectorAll('.process-s-node')] : [];
            const r = el => { const b = el.getBoundingClientRect(); return {left:b.left, right:b.right, top:b.top, bottom:b.bottom, width:b.width, height:b.height}; };
            return {
                vw: window.innerWidth, sw: document.documentElement.scrollWidth,
                count: steps.length,
                titles: [...document.querySelectorAll('.process-step-copy h3')].map(n=>n.textContent.trim()),
                cards: cards.map(r),
                markers: markers.map(r),
                svg: svg ? r(svg) : null,
                pathBox: path ? r(path) : null,
                dot: dot ? {cx: dot.getAttribute('cx'), cy: dot.getAttribute('cy'), box:r(dot)} : null,
                cardOverflow: cards.some(c => { const b=r(c); return b.left < -2 || b.right > window.innerWidth + 2; })
            };
        })()`);
        assert.equal(state.count, 4, `4 steps at ${width}`);
        assert.deepEqual(state.titles, ['Map the real problem','Define the right solution','Make the solution practical','Support and improve over time']);
        assert.ok(state.sw <= state.vw + 2, `overflow at ${width}: ${state.sw}>${state.vw}`);
        assert.ok(!state.cardOverflow, `card overflow at ${width}`);
        assert.ok(state.dot, `dot missing at ${width}`);
        // cards must not overlap each other
        for (let i=0;i<state.cards.length;i++) {
            for (let j=i+1;j<state.cards.length;j++) {
                assert.ok(!rectsOverlap(state.cards[i], state.cards[j], 4), `cards overlap at ${width}: ${i} vs ${j}`);
            }
        }
    }
});

test('browser: reduced motion shows complete path and all 4 markers active', { skip: skipReason }, async () => {
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`new Promise(r => { window.scrollTo({top: document.querySelector('#process').offsetTop - 120, behavior:'instant'}); setTimeout(r, 600); })`);
    const state = await browser.evaluate(`(() => {
        const path = document.getElementById('processPathDesktop');
        const dot = document.getElementById('processDotDesktop');
        const activeMarkers = document.querySelectorAll('.process-s-svg--desktop .process-marker.is-active').length;
        const activeSteps = document.querySelectorAll('.process-step.is-active').length;
        return {
            offset: parseFloat(path.style.strokeDashoffset || '9999'),
            dotCx: parseFloat(dot.getAttribute('cx')),
            dotCy: parseFloat(dot.getAttribute('cy')),
            activeMarkers,
            activeSteps,
            dotDisplay: getComputedStyle(dot).display
        };
    })()`);
    assert.ok(state.offset < 5, `path should be fully revealed, offset=${state.offset}`);
    assert.equal(state.activeMarkers, 4);
    assert.equal(state.activeSteps, 4);
    assert.equal(state.dotDisplay, 'none');
    assert.ok(state.dotCx > 250, `dot should end near last marker x, got ${state.dotCx}`);
    await browser.send('Emulation.setEmulatedMedia', { features: [] });
});
