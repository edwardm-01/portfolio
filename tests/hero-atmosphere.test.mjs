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
    assert.match(backdrop, /class="hero-spotlight"/);
    assert.match(backdrop, /class="hero-vignette"/);
    const order = ['hero-grid-pattern', 'hero-bloom--one', 'hero-bloom--two', 'hero-bloom--three', 'hero-spotlight', 'hero-vignette'];
    const positions = order.map(name => backdrop.indexOf(name));
    assert.ok(positions.every(position => position !== -1), `missing layer in order: ${order.filter((_, index) => positions[index] === -1).join(', ')}`);
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'backdrop layers should be back-to-front');
    assert.doesNotMatch(backdrop, /hero-aurora|hero-signal-map|hero-dot-pattern|hero-horizon-glow|hero-gradient-layer/);
});

test('hero atmosphere styles define architectural grid, blooms, vignette and a gated spotlight', () => {
    assert.match(css, /@keyframes\s+hero-bloom-drift/);
    const bloomKeyframes = cssBlock(css, '@keyframes hero-bloom-drift');
    assert.match(bloomKeyframes, /transform/);
    assert.match(bloomKeyframes, /opacity/);

    const bloomRule = css.match(/\.hero-bloom\s*\{([^}]*)\}/);
    assert.ok(bloomRule, '.hero-bloom base rule missing');
    assert.match(bloomRule[1], /position:\s*absolute/);
    assert.match(bloomRule[1], /pointer-events:\s*none/);
    assert.match(bloomRule[1], /animation:/);

    const gridRule = css.match(/\.hero-grid-pattern\s*\{([^}]*)\}/);
    assert.ok(gridRule, '.hero-grid-pattern rule missing');
    assert.match(gridRule[1], /linear-gradient/);
    assert.match(gridRule[1], /pointer-events:\s*none/);

    assert.match(css, /\.hero-vignette\s*\{[^}]*pointer-events:\s*none/s);

    const spotlightRule = css.match(/\.hero-spotlight\s*\{([^}]*)\}/);
    assert.ok(spotlightRule, '.hero-spotlight rule missing');
    assert.match(spotlightRule[1], /radial-gradient/);
    assert.match(spotlightRule[1], /--hero-pointer-x/);
    assert.match(spotlightRule[1], /--hero-pointer-y/);
    assert.match(spotlightRule[1], /opacity:\s*0/);
    assert.match(spotlightRule[1], /pointer-events:\s*none/);

    const finePointerBlock = cssBlock(css, '@media (hover: hover) and (pointer: fine)');
    assert.match(finePointerBlock, /\.hero\.has-pointer\s+\.hero-spotlight\s*\{[^}]*opacity:\s*1/s);
});

test('hero visual cards use layered glass, dark system card and dark-theme tokens', () => {
    assert.match(css, /\.hero-system-card\s*\{[^}]*backdrop-filter:\s*blur/s);
    assert.match(css, /\.hero-system-card\s*\{[^}]*transform:\s*rotateY\(-12deg\)\s+rotateX\(4deg\)/s);
    assert.match(css, /\.hero-title\s*\{[^}]*color:\s*var\(--text-secondary\)/s);
    assert.match(css, /\.hero-float\s*\{[^}]*background:\s*var\(--hero-panel-bg\)/s);
    assert.match(css, /--hero-panel-bg:[^;]*rgba\(255,\s*255,\s*255/s);
    assert.match(css, /\.hero-orb\s*\{[^}]*radial-gradient/s);
    assert.match(css, /\[data-theme="dark"\]\s+\.hero\s*\{[^}]*--hero-canvas:\s*#/s);
    assert.match(css, /\[data-theme="dark"\]\s+\.hero-system-card\s*\{/);
});

test('reduced motion stops bloom drift, visual float and pointer spotlight', () => {
    assert.match(reducedMotionBlock, /\.hero-bloom/);
    assert.match(reducedMotionBlock, /\.hero-float/);
    assert.match(reducedMotionBlock, /\.hero-orb/);
    assert.match(reducedMotionBlock, /\.hero-spotlight/);
    assert.match(reducedMotionBlock, /\.hero-spotlight\s*\{[^}]*opacity:\s*0\s*!important/s);
});

test('hero pointer controller is throttled, clamped and reduced-motion aware', () => {
    assert.match(js, /querySelector\('\.hero'\)/);
    assert.match(js, /querySelector\('\.hero-spotlight'\)/);
    assert.match(js, /matchMedia\(\s*['"]\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)['"]\s*\)/);
    assert.match(js, /addEventListener\('pointermove'/);
    assert.match(js, /addEventListener\('pointerleave'/);
    assert.match(js, /getBoundingClientRect\(\)/);
    assert.match(js, /requestAnimationFrame/);
    assert.match(js, /cancelAnimationFrame/);
    assert.match(js, /Math\.min\(\s*100/);
    assert.match(js, /Math\.max\(\s*0/);
    assert.match(js, /--hero-pointer-x/);
    assert.match(js, /--hero-pointer-y/);
    assert.match(js, /classList\.add\('has-pointer'\)/);
    assert.match(js, /classList\.remove\('has-pointer'\)/);
    assert.match(js, /prefersReducedMotion/);
});
