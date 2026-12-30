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
const svg = backdrop.slice(backdrop.indexOf('<svg'), backdrop.indexOf('</svg>') + 6);
const reducedMotionBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

test('hero backdrop layers are ordered, one aria-hidden composition', () => {
    assert.match(backdrop, /^<div class="hero-backdrop" aria-hidden="true">/);
    assert.match(backdrop, /class="hero-aurora hero-aurora--one"/);
    assert.match(backdrop, /class="hero-aurora hero-aurora--two"/);
    assert.match(backdrop, /class="hero-aurora hero-aurora--three"/);
    assert.match(backdrop, /class="hero-grid-pattern"/);
    assert.match(backdrop, /class="hero-dot-pattern"/);
    assert.match(backdrop, /class="hero-horizon-glow"/);
    assert.match(backdrop, /class="hero-signal-map"/);
    assert.match(backdrop, /class="hero-spotlight"/);
    assert.match(backdrop, /class="hero-vignette"/);
    const order = ['hero-aurora--one', 'hero-aurora--two', 'hero-aurora--three', 'hero-gradient-layer', 'hero-grid-pattern', 'hero-dot-pattern', 'hero-horizon-glow', 'hero-signal-map', 'hero-spotlight', 'hero-vignette'];
    const positions = order.map(name => backdrop.indexOf(name));
    assert.ok(positions.every(position => position !== -1), `missing layer in order: ${order.filter((_, index) => positions[index] === -1).join(', ')}`);
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'backdrop layers should be back-to-front');
});

test('signal map extends existing tracks with softer flow, pulse nodes and a slow wave', () => {
    assert.match(svg, /class="signal-track signal-track--soft"/);
    assert.match(svg, /class="signal-node signal-node--pulse"/);
    assert.match(svg, /class="signal-wave signal-wave--slow"/);
    assert.match(svg, /class="signal-track"/);
    assert.match(svg, /class="signal-node"/);
});

test('hero atmosphere styles define aurora drift, dot/horizon/vignette and a gated spotlight', () => {
    assert.match(css, /@keyframes\s+hero-aurora-drift/);
    const auroraKeyframes = cssBlock(css, '@keyframes hero-aurora-drift');
    assert.match(auroraKeyframes, /transform/);
    assert.match(auroraKeyframes, /opacity/);

    const auroraRule = css.match(/\.hero-aurora\s*\{([^}]*)\}/);
    assert.ok(auroraRule, '.hero-aurora base rule missing');
    assert.match(auroraRule[1], /position:\s*absolute/);
    assert.match(auroraRule[1], /pointer-events:\s*none/);

    const dotRule = css.match(/\.hero-dot-pattern\s*\{([^}]*)\}/);
    assert.ok(dotRule, '.hero-dot-pattern rule missing');
    assert.match(dotRule[1], /radial-gradient/);
    assert.match(dotRule[1], /pointer-events:\s*none/);

    assert.match(css, /\.hero-horizon-glow\s*\{[^}]*pointer-events:\s*none/s);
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

test('reduced motion stops aurora drift, signal flow and pointer spotlight shows', () => {
    assert.match(reducedMotionBlock, /\.hero-aurora/);
    assert.match(reducedMotionBlock, /\.hero-spotlight/);
    assert.match(reducedMotionBlock, /\.signal-track/);
    assert.match(reducedMotionBlock, /\.signal-wave/);
    assert.match(reducedMotionBlock, /\.signal-node--pulse/);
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
