import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function section(startMarker, endMarker = '</section>') {
    const start = html.indexOf(startMarker);
    assert.notEqual(start, -1, `${startMarker} missing`);
    const end = html.indexOf(endMarker, start);
    return html.slice(start, end);
}

const about = section('<section class="section" id="about"');
const reducedMotionBlockStart = css.indexOf('@media (prefers-reduced-motion: reduce)');
assert.notEqual(reducedMotionBlockStart, -1, 'reduced-motion block missing');
const reducedMotionBlock = css.slice(reducedMotionBlockStart);

test('about portrait is wrapped in an accessible lightbox trigger', () => {
    assert.match(about, /<a\b[^>]*class="about-portrait-trigger"[^>]*>/);
    const trigger = about.match(/<a\b[^>]*class="about-portrait-trigger"[^>]*>/)[0];
    assert.match(trigger, /href="\/img\/head-shot\.webp"/);
    assert.match(trigger, /data-portrait-open/);
    assert.match(trigger, /aria-haspopup="dialog"/);
    assert.match(trigger, /aria-controls="portrait-lightbox"/);

    const portrait = about.match(/<img\b[^>]*class="about-portrait"[^>]*>/);
    assert.ok(portrait, 'about portrait image missing');
    assert.match(portrait[0], /src="\/img\/head-shot\.webp"/);
    assert.match(portrait[0], /alt="Portrait of Edward Mutethia Murithi/);
    assert.match(portrait[0], /width="88"/);
    assert.match(portrait[0], /height="88"/);
    assert.match(portrait[0], /loading="lazy"/);
    assert.match(about, /class="about-portrait-expand"[^>]*aria-hidden="true"/);
});

test('a native modal dialog provides the enlarged portrait and close control', () => {
    const dialog = html.match(/<dialog\b[^>]*id="portrait-lightbox"[^>]*>/);
    assert.ok(dialog, 'portrait lightbox dialog missing');
    assert.match(dialog[0], /class="portrait-lightbox"/);
    assert.match(dialog[0], /aria-labelledby="portrait-lightbox-caption"/);
    assert.match(html, /<button\b[^>]*data-portrait-close[^>]*aria-label="Close portrait"[^>]*>/);
    assert.match(html, /<dialog\b[\s\S]*?<img\b[^>]*src="\/img\/head-shot\.webp"[^>]*width="440"[^>]*height="398"/);
    assert.match(html, /<figcaption\b[^>]*id="portrait-lightbox-caption"[^>]*>[\s\S]*?Edward Mutethia Murithi/);
    assert.match(html, /<\/dialog>/);
});

test('lightbox styles cover the trigger, dialog shell, backdrop and scroll lock', () => {
    assert.match(css, /\.about-portrait-trigger\s*\{/);
    assert.match(css, /\.about-portrait-expand\s*\{/);
    assert.match(css, /\.portrait-lightbox\s*\{/);
    assert.match(css, /\.portrait-lightbox::backdrop\s*\{/);
    assert.match(css, /\.portrait-lightbox-panel\s*\{/);
    assert.match(css, /\.portrait-lightbox\[open\]\s+\.portrait-lightbox-panel|dialog\[open\]\s+\.portrait-lightbox-panel/);
    assert.match(css, /@keyframes\s+portrait-lightbox/);
    assert.match(css, /html\.portrait-lightbox-open[\s\S]*?overflow:\s*hidden/);
    assert.match(reducedMotionBlock, /\.portrait-lightbox/);
});

test('the dialog controller guards support, closes on every path and restores focus', () => {
    assert.match(js, /getElementById\('portrait-lightbox'\)/);
    assert.match(js, /querySelector\('\[data-portrait-open\]'\)/);
    assert.match(js, /typeof portraitLightbox\.showModal === 'function'/);
    assert.match(js, /showModal\(\)/);
    assert.match(js, /data-portrait-close/);
    assert.match(js, /event\.target === portraitLightbox/);
    assert.match(js, /addEventListener\('close'/);
    assert.match(js, /portrait-trigger|portraitTrigger/);
    assert.match(js, /focus\(\{\s*preventScroll:\s*true\s*\}\)/);
    assert.match(js, /portrait-lightbox-open/);
});
