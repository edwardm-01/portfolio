import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function cssBlock(source, marker) {
    const start = source.indexOf(marker);
    assert.notEqual(start, -1, `${marker} missing`);
    const braceStart = source.indexOf('{', start);
    let depth = 0;
    for (let i = braceStart; i < source.length; i++) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}') {
            depth--;
            if (depth === 0) return source.slice(start, i + 1);
        }
    }
    throw new Error(`unclosed block for ${marker}`);
}

const backdropStart = html.indexOf('<div class="hero-backdrop" aria-hidden="true">');
assert.notEqual(backdropStart, -1, 'hero backdrop missing');
const backdropEnd = html.indexOf('<div class="container">', backdropStart);
assert.notEqual(backdropEnd, -1, 'hero container missing');
const backdrop = html.slice(backdropStart, backdropEnd);
const reducedMotionBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

test('hero backdrop layers are ordered, one aria-hidden composition', () => {
    assert.match(backdrop, /^<div class="hero-backdrop" aria-hidden="true">/);
    assert.match(backdrop, /class="hero-grid-pattern"/);
    assert.match(backdrop, /class="hero-bloom hero-bloom--one"/);
    assert.match(backdrop, /class="hero-bloom hero-bloom--two"/);
    assert.match(backdrop, /class="hero-bloom hero-bloom--three"/);
    assert.match(backdrop, /class="hero-noise"/);
    const order = ['hero-grid-pattern', 'hero-bloom--one', 'hero-bloom--two', 'hero-bloom--three', 'hero-noise'];
    const positions = order.map(name => backdrop.indexOf(name));
    assert.ok(positions.every(position => position !== -1), `missing layer in order: ${order.filter((_, index) => positions[index] === -1).join(', ')}`);
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'backdrop layers should be back-to-front');
    assert.doesNotMatch(backdrop, /hero-spotlight|hero-vignette|hero-aurora|hero-signal-map|hero-dot-pattern|hero-horizon-glow|hero-gradient-layer/);
});

test('hero atmosphere styles define warm grid, blooms and decorative noise', () => {
    assert.match(css, /hero-bloom-drift|hero-float/, 'hero motion keyframes should exist');

    const bloomRule = css.match(/\.hero-bloom\s*\{([^}]*)\}/);
    assert.ok(bloomRule, '.hero-bloom base rule missing');
    assert.match(bloomRule[1], /position:\s*absolute/);
    assert.match(bloomRule[1], /pointer-events:\s*none/);

    const gridRule = css.match(/\.hero-grid-pattern\s*\{([^}]*)\}/);
    assert.ok(gridRule, '.hero-grid-pattern rule missing');
    assert.match(gridRule[1], /linear-gradient/);
    assert.match(gridRule[1], /pointer-events:\s*none/);

    const noiseRule = css.match(/\.hero-noise\s*\{([^}]*)\}/);
    assert.ok(noiseRule, '.hero-noise rule missing');
    assert.match(noiseRule[1], /pointer-events:\s*none/);
});

test('hero visual uses warm dashboard and floating cards with dark-theme tokens', () => {
    assert.match(css, /\.hero-dashboard\s*\{[^}]*border-radius/s);
    assert.match(css, /\.hero-dashboard\s*\{[^}]*box-shadow/s);
    assert.match(css, /\.hero-float-card\s*\{[^}]*position:\s*absolute/s);
    assert.match(css, /\.hero-float-card\s*\{[^}]*box-shadow/s);
    assert.match(css, /\[data-theme="dark"\]\s+\.hero-dashboard/s);
    assert.match(css, /\[data-theme="dark"\]\s+\.hero-float-card/s);
});

test('hero motion and pointer behavior are gated for reduced motion and coarse pointers', () => {
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    assert.match(reducedMotionBlock, /\.hero-bloom/s);
    assert.match(reducedMotionBlock, /\.hero-float|hero-float-card/s);
    assert.match(js, /prefers-reduced-motion/);
    assert.match(js, /hero-rotator|data-rotate/);
});
