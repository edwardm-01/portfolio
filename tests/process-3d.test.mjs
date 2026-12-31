import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const reducedMotionBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

function processSection() {
    const start = html.indexOf('<section class="section" id="process"');
    assert.notEqual(start, -1, 'process section missing');
    return html.slice(start, html.indexOf('</section>', start));
}

test('process keeps the existing four-step roadmap structure and copy', () => {
    const section = processSection();
    assert.match(section, /<ol class="process-roadmap" aria-label="Project process" data-reveal>/);
    assert.equal((section.match(/<li class="process-step"/g) ?? []).length, 4);
    assert.equal((section.match(/class="step-num"/g) ?? []).length, 4);
    assert.equal((section.match(/class="process-step-copy"/g) ?? []).length, 4);
    const headings = [...section.matchAll(/<div class="process-step-copy">\s*<h3>([^<]+)<\/h3>/g)].map(match => match[1]);
    assert.deepEqual(headings, ['Understand', 'Plan', 'Build', 'Improve']);
    assert.match(section, /Discuss what is happening, who it affects, and what needs to improve\./);
    assert.match(section, /Deliver the agreed solution and check that it works in the intended environment\./);
    assert.doesNotMatch(section, /process-card|process-slab|process-bevel/);
});

test('process cards add popping borders and low-angle perspective', () => {
    const roadmapRule = css.match(/\.process-roadmap\s*\{([^}]*)\}/);
    assert.ok(roadmapRule, '.process-roadmap rule missing');
    assert.match(roadmapRule[1], /perspective:\s*\d+px/);
    assert.match(roadmapRule[1], /perspective-origin:\s*50%\s+100%/);

    const copyRule = css.match(/\.process-step-copy\s*\{([^}]*)\}/);
    assert.ok(copyRule, '.process-step-copy rule missing');
    assert.match(copyRule[1], /border:\s*2px solid var\(--process-border\)/);
    assert.match(copyRule[1], /box-shadow:\s*var\(--process-shadow\)/);
    assert.match(copyRule[1], /transform:\s*rotateX\(\s*[1-9]\d*(?:\.\d+)?deg\s*\)/);
    assert.match(copyRule[1], /transform-origin:\s*50%\s+100%/);
    assert.match(css, /--process-border:[^;]+;/);
    assert.match(css, /--process-shadow:[^;]+;/);
    assert.match(css, /\[data-theme="dark"\][^{]*\{[^}]*--process-border:/s);
});

test('process hover lift stays hover-gated and reduced motion removes the tilt', () => {
    const hoverBlocks = [...css.matchAll(/@media \(hover: hover\) \{([\s\S]*?)\n\}/g)].map(match => match[1]);
    assert.ok(hoverBlocks.some(block => /\.process-step:hover\s+\.process-step-copy\s*\{[^}]*translateY\(/s.test(block)), 'process card hover should be inside hover media query');
    assert.match(reducedMotionBlock, /\.process-step-copy\s*\{[^}]*transform:\s*none\s*!important/s);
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

const readProcess = `(() => {
    const roadmap = document.querySelector('.process-roadmap');
    const copies = [...document.querySelectorAll('.process-step-copy')];
    const roadmapStyle = getComputedStyle(roadmap);
    return {
        viewportWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        perspective: roadmapStyle.perspective,
        cards: copies.map(copy => {
            const style = getComputedStyle(copy);
            const rect = copy.getBoundingClientRect();
            return {
                borderTopWidth: parseFloat(style.borderTopWidth),
                borderTopStyle: style.borderTopStyle,
                boxShadow: style.boxShadow,
                transform: style.transform,
                left: rect.left,
                right: rect.right,
                width: rect.width,
                height: rect.height
            };
        })
    };
})()`;

test('browser: process cards show visible 3D borders without overflow at desktop and mobile widths', { skip: skipReason }, async () => {
    const widths = [[1440, 900], [390, 844], [320, 720]];
    for (const [width, height] of widths) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/`);
        await browser.evaluate(`document.querySelector('#process').scrollIntoView({ behavior: 'instant', block: 'center' })`);
        await new Promise(resolve => setTimeout(resolve, 900));
        const state = await browser.evaluate(readProcess);
        assert.ok(state.scrollWidth <= state.viewportWidth + 1, `${width}px horizontal overflow: ${state.scrollWidth} > ${state.viewportWidth}`);
        assert.notEqual(state.perspective, 'none', `${width}px roadmap should have perspective`);
        assert.equal(state.cards.length, 4);
        for (const card of state.cards) {
            assert.ok(card.borderTopWidth >= 1.5 && card.borderTopStyle === 'solid', `${width}px card border should be visible`);
            assert.notEqual(card.boxShadow, 'none', `${width}px card should have depth shadow`);
            assert.match(card.transform, /^matrix3d\(/, `${width}px card should be tilted in 3D`);
            assert.ok(card.left >= -1 && card.right <= width + 1, `${width}px card overflows viewport: ${card.left}..${card.right}`);
            assert.ok(card.width > 150 && card.height > 40, `${width}px card has unreadable size`);
        }
    }
});

test('browser: reduced motion removes the process tilt while keeping borders', { skip: skipReason }, async () => {
    await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readProcess);
    assert.equal(state.perspective, 'none', 'reduced motion disables the perspective tilt');
    for (const card of state.cards) {
        assert.equal(card.transform, 'none');
        assert.ok(card.borderTopWidth >= 1.5, 'borders remain visible in reduced motion');
    }
    await browser.send('Emulation.setEmulatedMedia', { features: [] });
});
