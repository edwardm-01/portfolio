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
    assert.doesNotMatch(hero, /For Kenyan businesses &amp; institutions|hero-eyebrow/);
    assert.doesNotMatch(hero, /Open to projects/);
    assert.match(hero, /<h1 class="hero-name">Help customers find you\. Cut manual work\. <span class="hero-accent">Keep IT running\.<\/span><\/h1>/);
    assert.doesNotMatch(hero, /Turn Technology Into a Business Advantage/);
    assert.match(hero, /class="hero-title">Business websites &middot; Custom software &middot; Automation &middot; IT support &amp; networks/);
    assert.match(hero, /class="hero-description"[\s\S]*?Practical websites, business software, and IT support&mdash;delivered with clear scope, steady updates, and documentation your team can use\./);
});

test('hero CTAs give a clear next step and keep the #contact path intact', () => {
    assert.match(hero, /<a href="#contact" class="btn btn-primary">[\s\S]*?Tell me what(?:’|'|&rsquo;)s slowing you down[\s\S]*?<\/a>/);
    assert.match(hero, /<a href="#work" class="btn btn-outline">[\s\S]*?See live projects[\s\S]*?<\/a>/);
    assert.doesNotMatch(hero, /Discuss Your Business Needs|Explore My Work/);
    assert.match(hero, /class="hero-next-step"[^>]*>Share the problem\. I(?:’|'|&rsquo;)ll reply with a practical next step\./);
    assert.equal((html.match(/href="#contact"/g) ?? []).length, 14, 'total #contact links should stay 14 including the mobile bottom navigation');
});

test('hero proof facts name concrete experience instead of public-work placeholders', () => {
    assert.match(hero, /aria-label="Key trust highlights"/);
    assert.match(hero, /<span class="fact-value">150\+<\/span>[\s\S]*?<span class="fact-label">Computers supported in labs<\/span>/);
    assert.match(hero, /<span class="fact-value">Live platform<\/span>[\s\S]*?<span class="fact-label">Jitume Hub built &amp; running<\/span>/);
    assert.match(hero, /<span class="fact-value">Kenya-based<\/span>[\s\S]*?<span class="fact-label">Available for remote work<\/span>/);
    assert.doesNotMatch(hero, /Public project work/);
});

test('hero uses the approved Bright Architectural Glass composition', () => {
    assert.match(hero, /class="hero-layout"/);
    assert.match(hero, /class="hero-visual" aria-hidden="true"/);
    assert.match(hero, /class="hero-orb"/);
    assert.match(hero, /class="hero-system-card"/);
    assert.match(hero, /Business systems/);
    assert.match(hero, /Websites &amp; customer portals/);
    assert.match(hero, /Custom business software/);
    assert.match(hero, /IT support &amp; networks/);
    assert.match(hero, /class="hero-float hero-float--websites"/);
    assert.match(hero, /class="hero-float hero-float--software"/);
    assert.match(hero, /class="hero-float hero-float--infra"/);
    assert.equal((hero.match(/class="hero-float-icon"><svg/g) ?? []).length, 3, 'floating panels should use real icons, not placeholder glyphs');
    assert.match(hero, /class="hero-system-status">Built to fit</);
    assert.doesNotMatch(hero, /All systems live|class="hero-float-icon">(?:[A-Z]|&lt;)/);
    assert.match(hero, /Fast, clear, found on Google/);
    assert.match(hero, /Built around your workflow/);
    assert.match(hero, /150\+ computers supported/);
    assert.doesNotMatch(hero, /hero-aurora|hero-signal-map|hero-dot-pattern|hero-horizon-glow|hero-gradient-layer/);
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
    assert.match(css, /\.hero\s*\{[^}]*--hero-canvas:\s*#f7f6f2/s);
    assert.match(css, /\.hero-layout\s*\{[^}]*display:\s*grid/s);
    assert.match(css, /\.hero-visual\s*\{[^}]*display:\s*none/s);
    const tabletBlock = [...css.matchAll(/@media \(min-width: 768px\)\s*\{([\s\S]*?)\n\}/g)].find(match => /\.hero-visual/.test(match[1]));
    assert.ok(tabletBlock, 'tablet hero visual breakpoint missing');
    assert.match(tabletBlock[1], /\.hero-visual\s*\{[^}]*display:\s*(?:flex|block)/s);
    const desktopBlock = [...css.matchAll(/@media \(min-width: 1024px\)\s*\{([\s\S]*?)\n\}/g)].find(match => /\.hero-layout/.test(match[1]));
    assert.ok(desktopBlock, 'desktop hero layout breakpoint missing');
    assert.match(desktopBlock[1], /\.hero-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.02fr\)\s*minmax\(0,\s*0\.98fr\)/s);
    assert.match(css, /\.hero-facts\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
    assert.match(css, /\.hero-next-step\s*\{/);
});
