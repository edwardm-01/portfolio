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

const hero = section('<section class="hero"');
const about = section('<section class="section" id="about"');

test('hero leads with the buyer, the outcome and service clarity', () => {
    assert.doesNotMatch(hero, /Open to projects/);
    assert.doesNotMatch(hero, /hero-eyebrow|Technology solutions for Kenyan businesses/);
    assert.match(hero, /<h1 class="hero-name"[\s\S]*?Technology that helps your business[\s\S]*?hero-rotator/);
    assert.match(hero, /data-rotate="get found,run smoother,save hours,stay online"/);
    assert.doesNotMatch(hero, /class="hero-title"|Business websites &middot; Custom software/);
    assert.match(hero, /class="hero-description"[\s\S]*?Practical websites, business software, and IT support&mdash;delivered with clear scope, steady updates, and documentation your team can use\./);
});

test('hero CTAs give a clear next step and keep the #contact path intact', () => {
    assert.match(hero, /<a href="#contact" class="btn btn-primary">[\s\S]*?Tell me what(?:’|'|&rsquo;)s slowing you down[\s\S]*?<\/a>/);
    assert.match(hero, /<a href="#work" class="btn btn-outline">[\s\S]*?See live projects[\s\S]*?<\/a>/);
    assert.doesNotMatch(hero, /Discuss Your Business Needs|Explore My Work/);
    assert.doesNotMatch(hero, /hero-next-step|Share the problem/);
    assert.equal((html.match(/href=\"#contact\"/g) ?? []).length, 14, 'total #contact links should stay 14 (includes nav desktop CTA)');
});

test('hero proof facts name concrete experience instead of public-work placeholders', () => {
    assert.match(hero, /aria-label="Key trust highlights"/);
    assert.match(hero, /<span class="fact-value">150\+<\/span>[\s\S]*?<span class="fact-label">Computers supported in labs<\/span>/);
    assert.match(hero, /<span class="fact-value">End-to-end<\/span>[\s\S]*?<span class="fact-label">Websites, software &amp; IT systems<\/span>/);
    assert.doesNotMatch(hero, /happy clients/i, 'hero facts must not use an unverified client count');
    assert.match(hero, /<span class="fact-value">Kenya-based<\/span>[\s\S]*?<span class="fact-label">Available for remote work<\/span>/);
    assert.doesNotMatch(hero, /Public project work/);
});

test('hero uses the approved warm premium dashboard composition', () => {
    assert.match(hero, /class="hero-layout"/);
    assert.match(hero, /class="hero-visual" aria-hidden="true"/);
    assert.match(hero, /class="hero-dashboard"/);
    assert.match(hero, /class="hero-dashboard-badge">Built to fit/);
    assert.match(hero, /Business systems overview/);
    assert.match(hero, /Website/);
    assert.match(hero, /Software/);
    assert.match(hero, /IT support/);
    assert.match(hero, /class="hero-float hero-float-card hero-float--websites"/);
    assert.match(hero, /class="hero-float hero-float-card hero-float--software"/);
    assert.match(hero, /class="hero-float hero-float-card hero-float--infra"/);
    assert.match(hero, /class="hero-float hero-float-card hero-float--support"/);
    assert.equal((hero.match(/class=\"hero-float-icon/g) ?? []).length, 4, 'floating cards should use real icons');
    assert.match(hero, /Website live/);
    assert.match(hero, /Workflow automated/);
    assert.match(hero, /Network healthy/);
    assert.match(hero, /Support resolved/);
    assert.match(hero, /class="hero-mini-panel-label">Business growth</);
    assert.match(hero, /class="hero-mini-panel-value">Growing revenue</);
    assert.match(hero, /class="hero-mini-panel-label">Business impact</);
    assert.match(hero, /More enquiries[\s\S]*?Lower running costs[\s\S]*?Faster turnaround/);
    assert.doesNotMatch(hero, /This week|Clearer workflow|>Focus<|Website enquiries|Manual tasks reduced|Systems documented/);
    assert.doesNotMatch(hero, /hero-orb|hero-aurora|hero-signal-map|hero-dot-pattern|hero-horizon-glow|hero-gradient-layer/);
});

test('hero proof facts are stated once, not repeated in a redundant strip below the hero', () => {
    assert.doesNotMatch(html, /class="trust-strip"/);
    assert.match(hero, /class="hero-facts"/);
    assert.equal((html.match(/computers supported in labs/gi) ?? []).length, 1, 'lab computers proof point should appear only once');
    assert.doesNotMatch(hero, /Jitume Hub built &amp; running/, 'Jitume Hub lives in Selected Work rather than the hero facts');
});

test('hero is no longer an interactive personal profile card', () => {
    assert.doesNotMatch(hero, /data-profile-swing|profile-swing|profile-card|profile-flip|head-shot\.webp/);
    assert.doesNotMatch(css, /\.profile-swing\b|\.profile-card\b|\.profile-flip\b|\.profile-avatar\b/);
    assert.doesNotMatch(js, /data-profile-swing|profileSwing|profileFlipper/);
});

test('the portrait moves into About as a secondary, lazy-loaded image', () => {
    const portrait = about.match(/<img\b[^>]*class="about-portrait"[^>]*>/);
    assert.ok(portrait, 'about portrait missing');
    assert.match(portrait[0], /src="\/img\/head-shot\.webp"/);
    assert.match(portrait[0], /alt="Portrait of Edward Mutethia Murithi/);
    assert.match(portrait[0], /loading="lazy"/);
    assert.match(css, /\.about-intro\s*\{[^}]*display:\s*flex/s);
    assert.match(css, /\.about-portrait\s*\{[^}]*object-fit:\s*cover/s);
});

test('hero layout is two-column on desktop and compact on mobile', () => {
    assert.match(css, /\.hero-layout\s*\{[^}]*display:\s*grid/s);
    assert.match(css, /\.hero-visual\s*\{[^}]*display:\s*none/s);
    const tabletBlock = [...css.matchAll(/@media \(min-width: 768px\)\s*\{([\s\S]*?)\n\}/g)].find(match => /\.hero-visual/.test(match[1]));
    assert.ok(tabletBlock, 'tablet hero visual breakpoint missing');
    assert.match(tabletBlock[1], /\.hero-visual\s*\{[^}]*display:\s*(?:flex|block)/s);
    assert.match(css, /\.hero-facts\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
    assert.doesNotMatch(css, /\.hero-title\s*\{/);
    assert.match(css, /\.hero-name\s*\{[^}]*margin-bottom:\s*1\.5rem/s);
    assert.doesNotMatch(css, /\.hero-next-step|\.hero-eyebrow/);
    assert.match(css, /@media \(min-width: 1024px\)/);
});
