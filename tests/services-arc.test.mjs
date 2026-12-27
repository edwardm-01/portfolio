import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');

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
