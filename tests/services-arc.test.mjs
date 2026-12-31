import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');
const arcModulePath = join(root, 'js/services-arc.js');

function servicesSection() {
    const start = html.indexOf('<section class="section" id="services"');
    assert.notEqual(start, -1, 'services section missing');
    const end = html.indexOf('</section>', start);
    return html.slice(start, end);
}

function loadArcApi() {
    assert.ok(existsSync(arcModulePath), 'js/services-arc.js missing');
    const code = readFileSync(arcModulePath, 'utf8');
    const sandbox = { window: {}, globalThis: {} };
    sandbox.globalThis = sandbox.window;
    vm.runInNewContext(code, sandbox);
    return sandbox.window.ServicesArc;
}

test('services markup provides an accessible arc region, guide, controls, status and reveal stage', () => {
    const section = servicesSection();
    assert.match(section, /class="services-arc"[^>]*role="region"[^>]*aria-label="Services"[^>]*tabindex="0"/);
    assert.match(section, /<svg[^>]*class="services-arc-guide"[^>]*aria-hidden="true"/);
    assert.match(section, /class="services-arc-stage"[^>]*data-reveal/);
    assert.match(section, /class="services-arc-status[^"]*"[^>]*aria-live="polite"|aria-live="polite"[^>]*class="services-arc-status/);
    assert.match(section, /data-arc-step="prev"/);
    assert.match(section, /data-arc-step="next"/);
    for (const id of ['service-websites', 'service-software', 'service-support', 'service-consulting', 'service-automation']) {
        assert.match(section, new RegExp(`id="${id}"`));
    }
});

test('service cards are not tab stops and do not carry data-reveal', () => {
    const cardTags = servicesSection().match(/<article\b[^>]*class="service-card"[^>]*>/g) ?? [];
    assert.equal(cardTags.length, 5);
    for (const tag of cardTags) {
        assert.doesNotMatch(tag, /data-reveal/);
        assert.match(tag, /tabindex="-1"/);
        assert.doesNotMatch(tag, /tabindex="0"/);
    }
});

test('guide keeps the dashed rail without drifting static dots and is drawn by js', () => {
    const section = servicesSection();
    assert.match(section, /<svg[^>]*class="services-arc-guide"[\s\S]*?<\/svg>/);
    assert.doesNotMatch(section, /<circle\b/);
    assert.doesNotMatch(section, /<path\b/);
    assert.match(js, /createElementNS\('http:\/\/www\.w3\.org\/2000\/svg',\s*'path'\)/);
    assert.match(html, /<script src="\/js\/services-arc\.js"><\/script>\s*<script src="\/js\/main\.js">/);
});

test('css positions service cards on an arc only with js and independent translate/rotate', () => {
    assert.match(css, /@media \(min-width: 900px\)/);
    assert.match(css, /\.js \.services-arc-stage\s*\{[^}]*position:\s*relative/s);
    assert.match(css, /\.js \.services-arc \.service-card\s*\{[^}]*translate:\s*calc\(-50% \+ var\(--arc-x/s);
    assert.match(css, /\.js \.services-arc \.service-card\s*\{[^}]*rotate:\s*var\(--arc-rot/s);
    assert.match(css, /\.js \.services-arc \.service-card\s*\{[^}]*z-index:\s*var\(--arc-z/s);
    assert.match(css, /\.js \.services-arc \.service-card\s*\{[^}]*touch-action:\s*manipulation/s);
    assert.match(css, /\.services-arc-guide\s*\{[^}]*stroke:\s*var\(--border-strong\)/s);
    assert.doesNotMatch(css, /\.services-arc-guide\s*\{[^}]*height:\s*150px/s);
});

test('css gives the focused or hovered service card the same lift as project cards', () => {
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*rotate:\s*0deg/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*scale:\s*1\.025/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*translateY\(-0\.65rem\)/s);
    assert.match(css, /\.services-arc \.service-card\.is-active[^{]*\{[^}]*var\(--shadow-lg\)/s);
    assert.match(css, /\.services-arc \.service-card\.is-active::before[^{]*\{[^}]*scaleX\(1\)/s);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?\.services-arc \.service-card/);
});

test('arc hover is gated behind hover capability and sits above the active card', () => {
    const hoverBlocks = [...css.matchAll(/@media \(hover: hover\) \{([\s\S]*?)\n\}/g)].map(match => match[1]);
    assert.ok(hoverBlocks.some(block => /\.services-arc \.service-card:hover\s*\{[^}]*z-index:\s*30/s.test(block)), 'arc hover rule with z-index 30 must live in a hover media block');
    const activeRule = css.match(/\.services-arc \.service-card\.is-active[^{]*\{([^}]*)\}/);
    assert.ok(activeRule);
    assert.match(activeRule[1], /z-index:\s*20/);
});

test('active lift yields only when another card is hovered or focused', () => {
    assert.match(css, /\.services-arc:has\(\.service-card:hover\) \.service-card\.is-active:not\(:hover\)/);
    assert.match(css, /\.services-arc:has\(\.service-card:focus-within\) \.service-card\.is-active:not\(:focus-within\)/);
    assert.doesNotMatch(css, /\.services-arc:hover \.service-card\.is-active/);
    assert.doesNotMatch(css, /\.services-arc:focus-within \.service-card\.is-active/);
});

test('new button and challenge link hover styles require hover capability', () => {
    const hoverBlocks = [...css.matchAll(/@media \(hover: hover\) \{([\s\S]*?)\n\}/g)].map(match => match[1]);
    assert.ok(hoverBlocks.some(block => /\.services-arc-btn:hover\s*\{/.test(block)), 'arc button hover must be hover-gated');
    assert.ok(hoverBlocks.some(block => /\.challenge-result a:hover\s*\{/.test(block)), 'challenge link hover must be hover-gated');
});

test('sr-only utility and progressive enhancement defaults exist', () => {
    assert.match(css, /\.sr-only\s*\{/);
    assert.match(css, /\.services-arc-guide\s*\{\s*display:\s*none;/);
    assert.match(css, /\.services-arc-controls\s*\{\s*display:\s*none;/);
    assert.match(js, /document\.documentElement\.classList\.add\('js'\)/);
});

test('computeArcLayout places cards symmetrically on a circle', () => {
    const { computeArcLayout } = loadArcApi();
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
    const { computeArcLayout } = loadArcApi();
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

test('solveArcGeometry keeps moved cards inside stage bounds at every width and focus', () => {
    const { computeArcLayout, solveArcGeometry, getArcCardBounds } = loadArcApi();
    const cases = [
        { stageWidth: 831, cardWidth: 192, cardHeight: 800 },
        { stageWidth: 948, cardWidth: 205, cardHeight: 780 },
        { stageWidth: 1113, cardWidth: 240, cardHeight: 680 },
        { stageWidth: 1339, cardWidth: 280, cardHeight: 600 },
        { stageWidth: 1808, cardWidth: 280, cardHeight: 600 }
    ];
    for (const geometryCase of cases) {
        const geometry = solveArcGeometry({ count: 4, ...geometryCase });
        assert.ok(Number.isFinite(geometry.radius) && geometry.radius > 0);
        assert.ok(Number.isFinite(geometry.stepDeg) && geometry.stepDeg > 0);
        assert.ok(geometry.rotationFactor >= 0 && geometry.rotationFactor <= 0.5);
        assert.ok(geometry.offsetY >= 0);
        assert.ok(Number.isFinite(geometry.bounds.maxY) && geometry.bounds.maxY >= geometryCase.cardHeight);

        const limit = geometryCase.stageWidth / 2 - 8;
        for (let focusIndex = 0; focusIndex < 4; focusIndex++) {
            const layout = computeArcLayout(4, { ...geometry, focusIndex });
            assert.ok(layout.every(slot => Number.isFinite(slot.x) && Number.isFinite(slot.y) && Number.isFinite(slot.rotation)));
            for (const slot of layout) {
                const shifted = { ...slot, y: slot.y + geometry.offsetY };
                for (const state of ['rotated', 'active']) {
                    const bounds = getArcCardBounds(shifted, {
                        cardWidth: geometryCase.cardWidth,
                        cardHeight: geometryCase.cardHeight,
                        rotation: state === 'active' ? 0 : slot.rotation,
                        state
                    });
                    assert.ok(bounds.left >= -limit - 0.5, `left overflow ${bounds.left} < ${-limit}`);
                    assert.ok(bounds.right <= limit + 0.5, `right overflow ${bounds.right} > ${limit}`);
                    assert.ok(bounds.top >= -1, `top overflow ${bounds.top}`);
                    assert.ok(bounds.bottom <= geometry.bounds.maxY + 1, `bottom overflow ${bounds.bottom}`);
                }
            }
            for (let i = 0; i < 3; i++) {
                const spacing = layout[i + 1].x - layout[i].x;
                assert.ok(spacing >= geometryCase.cardWidth - 60.5, `overlap too large at ${geometryCase.stageWidth}: ${spacing}`);
            }
        }
    }
});

test('solveArcGeometry supports five cards without overflow or overlap drift', () => {
    const { computeArcLayout, solveArcGeometry, getArcCardBounds } = loadArcApi();
    const cases = [
        { stageWidth: 846, cardWidth: 192, cardHeight: 760 },
        { stageWidth: 1354, cardWidth: 280, cardHeight: 560 },
        { stageWidth: 1808, cardWidth: 280, cardHeight: 520 }
    ];
    for (const geometryCase of cases) {
        const geometry = solveArcGeometry({ count: 5, ...geometryCase });
        assert.ok(geometry.stepDeg > 0, `five-card arc should remain fanned at ${geometryCase.stageWidth}`);
        const limit = geometryCase.stageWidth / 2 - 8;
        for (let focusIndex = 0; focusIndex < 5; focusIndex++) {
            const layout = computeArcLayout(5, { ...geometry, focusIndex });
            for (const slot of layout) {
                const shifted = { ...slot, y: slot.y + geometry.offsetY };
                for (const state of ['rotated', 'active']) {
                    const bounds = getArcCardBounds(shifted, {
                        cardWidth: geometryCase.cardWidth,
                        cardHeight: geometryCase.cardHeight,
                        rotation: state === 'active' ? 0 : slot.rotation,
                        state
                    });
                    assert.ok(bounds.left >= -limit - 0.5, `left overflow ${bounds.left} < ${-limit}`);
                    assert.ok(bounds.right <= limit + 0.5, `right overflow ${bounds.right} > ${limit}`);
                    assert.ok(bounds.top >= -1, `top overflow ${bounds.top}`);
                    assert.ok(bounds.bottom <= geometry.bounds.maxY + 1, `bottom overflow ${bounds.bottom}`);
                }
            }
            for (let i = 0; i < 4; i++) {
                const spacing = layout[i + 1].x - layout[i].x;
                const maxOverlap = geometryCase.cardWidth * 0.34 + 0.5;
                assert.ok(spacing >= geometryCase.cardWidth - maxOverlap, `overlap too large at ${geometryCase.stageWidth}: ${spacing}`);
            }
        }
    }
});

test('solveArcGeometry keeps slight overlap at wide viewports instead of spreading cards apart', () => {
    const { solveArcGeometry } = loadArcApi();
    const geometry = solveArcGeometry({ count: 4, stageWidth: 1808, cardWidth: 280, cardHeight: 440 });
    const spacing = 2 * geometry.radius * Math.sin((geometry.stepDeg * Math.PI / 180) / 2);
    assert.ok(spacing <= 280 - 19.5, `cards drift apart: spacing ${spacing}`);
    assert.ok(spacing >= 280 - 60.5);
});

test('buildGuidePath traces the arc within stage bounds', () => {
    const { solveArcGeometry, buildGuidePath } = loadArcApi();
    const geometry = solveArcGeometry({ count: 4, stageWidth: 1354, cardWidth: 280, cardHeight: 440 });
    const d = buildGuidePath({
        stageWidth: 1354,
        cardHeight: 440,
        radius: geometry.radius,
        stepDeg: geometry.stepDeg,
        glideFactor: geometry.glideFactor,
        focusIndex: 1,
        count: 4
    });
    assert.match(d, /^M\s/);
    const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
    assert.ok(nums.length >= 16);
    assert.ok(nums.every(Number.isFinite));
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 1354);
    assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 800);
});

test('js wires geometry module, focus navigation, resize, live status and anchor integration', () => {
    assert.match(js, /ServicesArc/);
    assert.match(js, /function setServicesArcFocus\(/);
    assert.match(js, /addEventListener\('resize'/);
    assert.match(js, /data-arc-step/);
    assert.match(js, /closest\('a,\s*button'\)/);
    assert.match(js, /ArrowLeft/);
    assert.match(js, /ArrowRight/);
    assert.match(js, /target\.id\.startsWith\('service-'\)/);
    assert.match(js, /servicesArcStatus\.textContent/);
    assert.match(js, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)[\s\S]*?addEventListener\('change'/);
    assert.match(js, /document\.fonts\.ready/);
    assert.match(js, /ResizeObserver/);
    assert.match(js, /\[nextIndex\]\.focus\(\{\s*preventScroll:\s*true\s*\}\)/);
});

test('arc render batches layout reads before style writes', () => {
    const match = js.match(/function renderServicesArc\(\)[\s\S]*?\n    \}/);
    assert.ok(match, 'renderServicesArc missing');
    const body = match[0];
    const firstWrite = body.search(/(?:style\.setProperty|style\.height\s*=)/);
    const lastRead = Math.max(
        body.lastIndexOf('clientWidth'),
        body.lastIndexOf('offsetWidth'),
        body.lastIndexOf('offsetHeight'),
        body.lastIndexOf('getBoundingClientRect')
    );
    assert.ok(firstWrite > -1 && lastRead > -1, 'expected reads and writes in renderServicesArc');
    assert.ok(firstWrite > lastRead, 'style writes must follow all layout reads');
});

test('responsive fallback rules keep grid below 900px', () => {
    assert.match(css, /\.services-arc-stage\s*\{[^}]*display:\s*grid/s);
    assert.match(css, /@media \(min-width: 900px\)[\s\S]*?\.js \.services-arc-stage\s*\{[^}]*display:\s*block/s);
});

test('reduced motion disables arc transitions', () => {
    assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.services-arc \.service-card\s*\{[^}]*transition-duration:\s*0\.01ms/s);
    assert.match(css, /\.services-arc\.is-instant \.service-card\s*\{\s*transition:\s*none;/);
    assert.match(js, /prefersReducedMotion[\s\S]*?is-instant/);
});

test('anchor navigation focuses matching service card at its final position', () => {
    assert.match(js, /target\.id\.startsWith\('service-'\)[\s\S]*?setServicesArcFocus/);
    assert.match(js, /target\.focus\(\{\s*preventScroll:\s*true\s*\}\)/);
    assert.match(js, /function getLayoutDocumentTop[\s\S]*?offsetTop[\s\S]*?offsetParent/);
    assert.match(js, /stageTop\s*=\s*getLayoutDocumentTop\(arcStage\)/);
    assert.match(js, /targetTop\s*=\s*stageTop\s*\+\s*bounds\.top/);
});

test('card click handler ignores CTA links', () => {
    assert.match(js, /service-card[\s\S]*?closest\('a,\s*button'\)/);
});
