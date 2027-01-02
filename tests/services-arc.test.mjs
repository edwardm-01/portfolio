import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function servicesSection() {
    const start = html.indexOf('<section class="section" id="services"');
    assert.notEqual(start, -1, 'services section missing');
    const end = html.indexOf('<section class="section section-alt" id="work"');
    assert.notEqual(end, -1, 'work section missing');
    return html.slice(start, end);
}

test('services section keeps all five real services with IDs and contact CTAs', () => {
    const section = servicesSection();
    assert.match(section, /id="services"/);
    assert.match(section, /aria-label="Services"/);
    for (const id of ['service-websites', 'service-software', 'service-support', 'service-consulting', 'service-automation']) {
        assert.match(section, new RegExp(`id="${id}"`));
    }
    // one panel/article per service
    assert.equal((section.match(/role="tabpanel"/g) ?? []).length, 5);
    for (const cta of ['Discuss a website', 'Discuss custom software', 'Discuss IT support', 'Talk through a challenge', 'Automate a workflow']) {
        assert.match(section, new RegExp(cta));
    }
    // all service CTAs go to contact
    const panels = section.match(/<article[\s\S]*?<\/article>/g) ?? [];
    assert.equal(panels.length, 5);
    for (const panel of panels) {
        assert.match(panel, /href="#contact"/);
    }
});

test('services uses an accessible split layout (tablist index + tabpanels)', () => {
    const section = servicesSection();
    assert.match(section, /data-services/);
    assert.match(section, /role="tablist"/);
    assert.match(section, /aria-orientation="vertical"/);
    assert.equal((section.match(/role="tab"/g) ?? []).length, 5);
    assert.equal((section.match(/role="tabpanel"/g) ?? []).length, 5);
    // first service selected by default
    assert.match(section, /class="service-tab is-active"[\s\S]*?aria-selected="true"[\s\S]*?aria-controls="service-websites"/);
    const activePanel = section.match(/<article[^>]*class="service-panel is-active"[^>]*>/);
    assert.ok(activePanel, 'active panel missing');
    assert.match(activePanel[0], /id="service-websites"/);
    // tabs control matching panels
    for (const name of ['websites', 'software', 'support', 'consulting', 'automation']) {
        assert.match(section, new RegExp(`aria-controls="service-${name}"`));
        assert.match(section, new RegExp(`id="service-tab-${name}"`));
        assert.match(section, new RegExp(`aria-labelledby="service-tab-${name}"`));
    }
});

test('services split styling is responsive and premium (no arc dependency)', () => {
    assert.match(css, /\.services-index\s*\{[^}]*display:\s*grid/s);
    assert.match(css, /\.services-index\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*420px\)\s*minmax\(0,\s*1fr\)/s);
    assert.match(css, /\.service-tab\.is-active/);
    assert.match(css, /\.service-panel-inner\s*\{[^}]*border-radius/s);
    assert.match(css, /\.service-panel-inner\s*\{[^}]*box-shadow/s);
    assert.match(css, /@media \(max-width: 1023px\)\s*\{[\s\S]*?\.services-index\s*\{[^}]*display:\s*flex/s);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    // no old arc layout
    assert.doesNotMatch(css, /\.services-arc-stage\s*\{/);
});

test('service content preserves real copy and has no placeholders', () => {
    const section = servicesSection();
    assert.match(section, /Business Websites &amp; Online Presence/);
    assert.match(section, /Custom Business Software/);
    assert.match(section, /IT Support &amp; Infrastructure/);
    assert.match(section, /Digital Transformation &amp; Technical Consulting/);
    assert.match(section, /Business Process Automation/);
    assert.match(section, /Professional, mobile-friendly business websites/);
    assert.match(section, /Business management and data systems/);
    assert.match(section, /Network setup, maintenance, and fault finding/);
    assert.match(section, /Technology and workflow assessments/);
    assert.match(section, /Practical integrations with the tools your team already uses/);
    assert.doesNotMatch(section, /lorem ipsum/i);
});

test('services JS wires tab/accordion behavior and hash sync', () => {
    assert.match(js, /data-services/);
    assert.match(js, /function setActiveService/);
    assert.match(js, /aria-selected/);
    assert.match(js, /aria-expanded/);
    assert.match(js, /syncFromHash/);
    assert.match(js, /ArrowDown|ArrowUp/);
    // no old arc runtime
    assert.doesNotMatch(js, /renderServicesArc|arcStage|servicesArcStage/);
});
