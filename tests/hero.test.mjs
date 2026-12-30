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
    assert.match(hero, /class="hero-eyebrow"[\s\S]*?For Kenyan businesses &amp; institutions/);
    assert.doesNotMatch(hero, /Open to projects/);
    assert.match(hero, /<h1 class="hero-name">Help customers find you\. Cut manual work\. Keep IT running\.<\/h1>/);
    assert.doesNotMatch(hero, /Turn Technology Into a Business Advantage/);
    assert.match(hero, /class="hero-title">Business websites &middot; Custom software &middot; IT support &amp; networks/);
    assert.match(hero, /class="hero-description"[\s\S]*?Practical websites, business software, and IT support&mdash;delivered with clear scope, steady updates, and documentation your team can use\./);
});

test('hero CTAs give a clear next step and keep the #contact path intact', () => {
    assert.match(hero, /<a href="#contact" class="btn btn-primary">[\s\S]*?Tell me what(?:’|'|&rsquo;)s slowing you down[\s\S]*?<\/a>/);
    assert.match(hero, /<a href="#work" class="btn btn-outline">[\s\S]*?See live projects[\s\S]*?<\/a>/);
    assert.doesNotMatch(hero, /Discuss Your Business Needs|Explore My Work/);
    assert.match(hero, /class="hero-next-step"[^>]*>Share the problem\. I(?:’|'|&rsquo;)ll reply with a practical next step\./);
    assert.equal((html.match(/href="#contact"/g) ?? []).length, 12, 'total #contact links should stay 12');
});

test('hero proof facts name concrete experience instead of public-work placeholders', () => {
    assert.match(hero, /aria-label="Key trust highlights"/);
    assert.match(hero, /<span class="fact-value">150\+<\/span>[\s\S]*?<span class="fact-label">Computers supported in labs<\/span>/);
    assert.match(hero, /<span class="fact-value">Live platform<\/span>[\s\S]*?<span class="fact-label">Jitume Hub built &amp; running<\/span>/);
    assert.match(hero, /<span class="fact-value">Kenya-based<\/span>[\s\S]*?<span class="fact-label">Available for remote work<\/span>/);
    assert.doesNotMatch(hero, /Public project work/);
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

test('hero layout is single-column and mobile facts stay compact in one row', () => {
    assert.doesNotMatch(css, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s*minmax\(0,\s*0\.75fr\)/);
    assert.match(css, /\.hero-facts\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
    assert.match(css, /\.hero-next-step\s*\{/);
});
