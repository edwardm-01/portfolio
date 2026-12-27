import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function servicesSection() {
    const start = html.indexOf('<section class="section" id="services"');
    assert.notEqual(start, -1, 'services section missing');
    const end = html.indexOf('</section>', start);
    return html.slice(start, end);
}

test('services markup provides an accessible arc region, guide, controls and reveal stage', () => {
    const section = servicesSection();
    assert.match(section, /class="services-arc"[^>]*role="region"[^>]*aria-label="Services"[^>]*tabindex="0"/);
    assert.match(section, /<svg[^>]*class="services-arc-guide"[^>]*aria-hidden="true"/);
    assert.match(section, /class="services-arc-stage"[^>]*data-reveal/);
    assert.match(section, /data-arc-step="prev"/);
    assert.match(section, /data-arc-step="next"/);
    for (const id of ['service-websites', 'service-software', 'service-support', 'service-consulting']) {
        assert.match(section, new RegExp(`id="${id}"`));
    }
});

test('service cards do not carry data-reveal', () => {
    const cardTags = servicesSection().match(/<article\b[^>]*class="service-card"[^>]*>/g) ?? [];
    assert.equal(cardTags.length, 4);
    for (const tag of cardTags) {
        assert.doesNotMatch(tag, /data-reveal/);
    }
});

test('css positions service cards on an arc with independent translate and rotate properties', () => {
    assert.match(css, /@media \(min-width: 900px\)/);
    assert.match(css, /\.services-arc-stage\s*\{[^}]*position:\s*relative/s);
    assert.match(css, /\.services-arc \.service-card\s*\{[^}]*translate:\s*calc\(-50% \+ var\(--arc-x/s);
    assert.match(css, /\.services-arc \.service-card\s*\{[^}]*rotate:\s*var\(--arc-rot/s);
    assert.match(css, /\.services-arc \.service-card\s*\{[^}]*z-index:\s*var\(--arc-z/s);
    assert.match(css, /\.services-arc-guide\s*\{[^}]*stroke:\s*var\(--border-strong\)/s);
});

test('css gives the focused or hovered service card the same lift as project cards', () => {
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*rotate:\s*0deg/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*scale:\s*1\.025/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*translateY\(-0\.65rem\)/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*var\(--shadow-lg\)/s);
    assert.match(css, /\.services-arc \.service-card\.is-active::before[^{]*\{[^}]*scaleX\(1\)/s);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?\.services-arc \.service-card/);
});

function loadComputeArcLayout() {
    const match = js.match(/function computeArcLayout\(count, options\)[\s\S]*?\n    \}/);
    assert.ok(match, 'computeArcLayout function missing from js/main.js');
    return vm.runInNewContext(`${match[0]}; computeArcLayout;`);
}

test('computeArcLayout places cards symmetrically on a circle', () => {
    const computeArcLayout = loadComputeArcLayout();
    const layout = computeArcLayout(4, { glideFactor: 0 });
    assert.equal(layout.length, 4);
    assert.equal(layout[0].x, -layout[3].x);
    assert.equal(layout[1].x, -layout[2].x);
    assert.equal(layout[0].y, layout[3].y);
    assert.equal(layout[1].y, layout[2].y);
    assert.ok(layout[0].y > layout[1].y, 'outer cards sit lower along the arc');
    assert.equal(layout[0].rotation, -layout[3].rotation);
    assert.ok(layout[0].rotation < layout[1].rotation &&
        layout[1].rotation < layout[2].rotation &&
        layout[2].rotation < layout[3].rotation);
});

test('computeArcLayout glides arc toward focused card without wrapping', () => {
    const computeArcLayout = loadComputeArcLayout();
    const leftFocus = computeArcLayout(4, { focusIndex: 0 });
    const rightFocus = computeArcLayout(4, { focusIndex: 3 });
    const options = { radius: 900, stepDeg: 13 };
    const maxShift = 2 * options.radius * Math.sin(options.stepDeg * Math.PI / 180);
    for (let i = 0; i < 4; i++) {
        assert.ok(Number.isFinite(leftFocus[i].x) && Number.isFinite(rightFocus[i].x));
        const shift = rightFocus[i].x - leftFocus[i].x;
        assert.ok(shift < -1, `card ${i} shifts left when focus moves right`);
        assert.ok(Math.abs(shift) <= maxShift, `card ${i} does not teleport`);
    }
    for (const layout of [leftFocus, rightFocus]) {
        for (let i = 0; i < 3; i++) {
            assert.ok(layout[i].x < layout[i + 1].x, 'card order is preserved');
        }
    }
});

test('computeArcLayout keeps outer cards inside stage bounds', () => {
    const computeArcLayout = loadComputeArcLayout();
    const stageWidth = 900;
    const cardWidth = 240;
    const padding = 16;
    const radius = Math.max(620, stageWidth * 0.72);
    const layout = computeArcLayout(4, { radius, stepDeg: 10, focusIndex: 3 });
    assert.ok(Math.abs(layout[0].x) + cardWidth / 2 <= stageWidth / 2 - padding);
    assert.ok(Math.abs(layout[3].x) + cardWidth / 2 <= stageWidth / 2 - padding);
    assert.ok(layout.every(card => Number.isFinite(card.x) && Number.isFinite(card.y) && Number.isFinite(card.rotation)));
});

test('js wires arc geometry, smooth focus navigation, resize and anchor integration', () => {
    assert.match(js, /function computeArcLayout\(/);
    assert.match(js, /function setServicesArcFocus\(/);
    assert.match(js, /addEventListener\('resize'/);
    assert.match(js, /data-arc-step/);
    assert.match(js, /closest\('a,\s*button'\)/);
    assert.match(js, /ArrowLeft/);
    assert.match(js, /ArrowRight/);
    assert.match(js, /target\.id\.startsWith\('service-'\)/);
});

test('responsive fallback rules keep grid below 900px', () => {
    assert.match(css, /\.services-arc-stage\s*\{[^}]*display:\s*grid/s);
    assert.match(css, /\.services-arc-guide\s*\{\s*display:\s*none;/);
    assert.match(css, /\.services-arc-controls\s*\{\s*display:\s*none;/);
    assert.match(css, /@media \(min-width: 900px\)[\s\S]*?\.services-arc-stage\s*\{[^}]*display:\s*block/s);
});

test('reduced motion disables arc transitions', () => {
    assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.services-arc \.service-card\s*\{[^}]*transition-duration:\s*0\.01ms/s);
    assert.match(js, /prefersReducedMotion[\s\S]*?is-instant/);
});

test('anchor navigation focuses matching service card', () => {
    assert.match(js, /target\.id\.startsWith\('service-'\)[\s\S]*?setServicesArcFocus/);
});

test('card click handler ignores CTA links', () => {
    assert.match(js, /service-card[\s\S]*?closest\('a,\s*button'\)/);
});
