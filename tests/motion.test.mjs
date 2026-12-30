import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function mediaBlocks(source, marker) {
    const results = [];
    let index = 0;
    while ((index = source.indexOf(marker, index)) !== -1) {
        const braceStart = source.indexOf('{', index);
        let depth = 0;
        for (let i = braceStart; i < source.length; i++) {
            if (source[i] === '{') depth++;
            else if (source[i] === '}') {
                depth--;
                if (depth === 0) {
                    results.push(source.slice(braceStart + 1, i));
                    index = i + 1;
                    break;
                }
            }
        }
    }
    return results;
}

const hoverBlocks = mediaBlocks(css, '@media (hover: hover)');
const reducedMotionBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

test('a hidden scroll progress bar sits at the top of the body', () => {
    assert.match(html, /<body>\s*<div class="scroll-progress" aria-hidden="true"><\/div>/);
    const bodyIndex = html.indexOf('<body>');
    const progressIndex = html.indexOf('<div class="scroll-progress"');
    const headerIndex = html.indexOf('<header>');
    assert.ok(progressIndex > bodyIndex && progressIndex < headerIndex, 'progress bar should be before the header');
});

test('scroll progress styles use a theme gradient and transform scale', () => {
    const progressRule = css.match(/\.scroll-progress\s*\{([^}]*)\}/);
    assert.ok(progressRule, '.scroll-progress rule missing');
    const rule = progressRule[1];
    assert.match(rule, /position:\s*fixed/);
    assert.match(rule, /top:\s*0/);
    assert.match(rule, /left:\s*0/);
    assert.match(rule, /right:\s*0/);
    assert.match(rule, /height:\s*2px/);
    assert.match(rule, /linear-gradient\([^)]*var\(--primary\)[^)]*var\(--accent\)/);
    assert.match(rule, /transform:\s*scaleX\(var\(--scroll-progress,\s*0\)\)/);
    assert.match(rule, /transform-origin:\s*left/);
    assert.match(rule, /pointer-events:\s*none/);
    assert.match(rule, /opacity:\s*0/);
    assert.match(css, /\.js\s+\.scroll-progress\s*\{[^}]*opacity:\s*1/s);
});

test('updateOnScroll writes clamped progress to the progress element', () => {
    assert.match(js, /querySelector\('\.scroll-progress'\)/);
    assert.match(js, /document\.documentElement\.scrollHeight\s*-\s*window\.innerHeight/);
    assert.match(js, /Math\.min\(\s*1\s*,\s*Math\.max\(\s*0/);
    assert.match(js, /--scroll-progress/);
    assert.match(js, /toFixed\(/);
});

test('scroll reveals settle with a subtle scale and longer easing', () => {
    const revealRule = css.match(/\.js-ready \[data-reveal\]\s*\{([^}]*)\}/);
    assert.ok(revealRule, 'reveal rule missing');
    assert.match(revealRule[1], /opacity:\s*0/);
    assert.match(revealRule[1], /translateY\(22px\)\s+scale\(0\.985\)/);
    assert.match(revealRule[1], /transition:[^;]*0\.65s[^;]*transform[^;]*0\.7s/s);

    const revealedRule = css.match(/\.js-ready \[data-reveal\]\.is-revealed\s*\{([^}]*)\}/);
    assert.ok(revealedRule, 'revealed rule missing');
    assert.match(revealedRule[1], /opacity:\s*1/);
    assert.match(revealedRule[1], /translateY\(0\)\s+scale\(1\)/);
});

test('primary button sheen and contact card polish are hover-gated', () => {
    const sheenRule = css.match(/\.btn-primary::after\s*\{([^}]*)\}/);
    assert.ok(sheenRule, 'primary button sheen missing');
    assert.match(sheenRule[1], /content:\s*''/);
    assert.match(sheenRule[1], /linear-gradient/);
    assert.match(sheenRule[1], /transform:/);
    assert.match(sheenRule[1], /transition:\s*transform/);
    assert.match(sheenRule[1], /pointer-events:\s*none/);

    assert.ok(hoverBlocks.some(block => /\.btn-primary:hover::after\s*\{[^}]*transform:/s.test(block)), 'sheen hover should be inside a hover media query');
    assert.ok(hoverBlocks.some(block => /\.contact-card:hover\s*\{[^}]*transform:\s*translateY\(-2px\)/s.test(block)), 'contact card hover lift should be inside a hover media query');
    assert.ok(hoverBlocks.some(block => /\.contact-card:hover\s+\.contact-icon\s*\{[^}]*transform:\s*scale/s.test(block)), 'contact icon hover scale should be inside a hover media query');
});

test('reduced motion disables scroll progress transitions and reveal transforms', () => {
    assert.match(reducedMotionBlock, /\.scroll-progress\s*\{[^}]*transition:\s*none\s*!important/s);
    assert.match(reducedMotionBlock, /\.js-ready \[data-reveal\][\s\S]*?transform:\s*none\s*!important/);
});
