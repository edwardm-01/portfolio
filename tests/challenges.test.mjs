import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

const headings = [
    'Customers have trouble finding or understanding your business.',
    'Too much work depends on manual steps.',
    'Technology interruptions keep pulling people away from their work.',
    'Your current systems no longer fit the way the business works.'
];

const ctaLabels = [
    'Improve your online presence',
    'Simplify a workflow',
    'Get IT support',
    'Review your options'
];

function challengesSection() {
    const start = html.indexOf('<section class="section section-alt" id="challenges"');
    assert.notEqual(start, -1, 'challenges section missing');
    const end = html.indexOf('</section>', start);
    return html.slice(start, end);
}

test('challenges keeps four cards, copy and all contact CTA destinations', () => {
    const section = challengesSection();
    assert.equal((section.match(/<article\b[^>]*class="business-problem"/g) ?? []).length, 4);
    assert.equal((html.match(/href=\"#contact\"/g) ?? []).length, 14, 'total #contact links should stay 14 (includes nav CTA)');
    assert.equal((section.match(/href="#contact"/g) ?? []).length, 4, 'challenges should keep four #contact links');
    for (const heading of headings) {
        assert.ok(section.includes(heading), `missing heading copy: ${heading}`);
    }
    for (const label of ctaLabels) {
        assert.match(section, new RegExp(`<a href="#contact">${label}</a>`));
    }
});

test('challenge buttons are semantic, numbered and live inside each heading', () => {
    const section = challengesSection();
    const headingsMarkup = [...section.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map(match => match[1]);
    assert.equal(headingsMarkup.length, 4, 'four challenge headings expected');
    headingsMarkup.forEach((markup, index) => {
        const buttonMatch = markup.match(/<button\b[^>]*class="[^"]*business-problem-select[^"]*"[^>]*>/);
        assert.ok(buttonMatch, `heading ${index + 1} should contain a business-problem-select button`);
        const tag = buttonMatch[0];
        assert.match(tag, /type="button"/);
        assert.match(tag, /aria-pressed="false"/);
        assert.match(tag, /aria-controls="challenge-recommendation"/);
        const number = String(index + 1).padStart(2, '0');
        assert.match(markup, new RegExp(`<span class="problem-index"[^>]*aria-hidden="true"[^>]*>${number}</span>`));
        assert.match(markup, /<span class="problem-check"[^>]*aria-hidden="true"/);
        assert.ok(markup.includes(headings[index]), `heading ${index + 1} copy should remain inside the heading`);
    });
});

test('recommendation panel is a polite live region wired to the buttons', () => {
    const section = challengesSection();
    const panel = section.match(/<div\b[^>]*id="challenge-recommendation"[^>]*>/);
    assert.ok(panel, 'recommendation panel missing');
    assert.match(panel[0], /aria-live="polite"/);
    assert.match(section, /id="challenge-recommendation-name"/);
    const linkTag = section.match(/<a\b[^>]*id="challenge-recommendation-link"[^>]*>/);
    assert.ok(linkTag, 'recommendation link missing');
    assert.match(linkTag[0], /href="#service-websites"/);
    assert.doesNotMatch(section, /challenge-prompt|Select the symptom/);
    const resultTag = section.match(/<p\b[^>]*class="[^"]*challenge-result[^"]*"[^>]*>/);
    assert.ok(resultTag, 'recommendation result missing');
    assert.match(resultTag[0], /\bhidden\b/);
});

test('challenge controls are gated behind js while headings stay readable', () => {
    assert.match(css, /\.business-problem-select\s*\{[^}]*display:\s*none/s);
    assert.match(css, /\.js \.business-problem-select\s*\{[^}]*display:\s*(?:grid|flex)/s);
    assert.match(css, /\.challenge-recommendation\s*\{[^}]*display:\s*none/s);
    assert.match(css, /\.js \.challenge-recommendation\s*\{[^}]*display:\s*(?:flex|grid|block)/s);
    assert.match(css, /\.js \.challenge-recommendation:not\(\.is-active\)\s*\{[^}]*display:\s*none/s);
    assert.match(css, /\.js \.business-problem-fallback\s*\{[^}]*display:\s*none/s);
});

test('challenge selected and recommendation styles use theme tokens', () => {
    assert.match(css, /\.business-problem\.is-selected[^{]*\{[^}]*var\(--primary\)/s);
    assert.match(css, /\.business-problem-select[^{]*\{[^}]*touch-action:\s*manipulation/s);
    assert.match(css, /\.problem-index\s*\{[^}]*var\(--border\)/s);
    assert.match(css, /\.business-problem\.is-selected[^{]*\.problem-index[^{]*\{[^}]*var\(--primary-soft\)/s);
    assert.match(css, /\.business-problem\.is-selected[^{]*\.problem-check[^{]*\{[^}]*var\(--primary\)/s);
    assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*transition-duration:\s*0\.01ms\s*!important/);
});

test('js maps symptoms to services in card order and implements selection toggling', () => {
    const mappingMatch = js.match(/const CHALLENGE_SERVICES = \[([\s\S]*?)\];/);
    assert.ok(mappingMatch, 'CHALLENGE_SERVICES mapping missing');
    const mapping = mappingMatch[1];
    const expected = [
        ['#service-websites', 'Business Websites & Online Presence'],
        ['#service-software', 'Custom Business Software'],
        ['#service-support', 'IT Support & Infrastructure'],
        ['#service-consulting', 'Digital Transformation & Technical Consulting']
    ];
    let cursor = -1;
    for (const [href, name] of expected) {
        const hrefIndex = mapping.indexOf(`'${href}'`);
        const nameIndex = mapping.indexOf(`'${name}'`);
        assert.ok(hrefIndex !== -1, `missing mapping href ${href}`);
        assert.ok(nameIndex !== -1, `missing mapping name ${name}`);
        assert.ok(hrefIndex > cursor, 'mappings should stay in card order');
        assert.ok(nameIndex > cursor, 'mappings should stay in card order');
        cursor = hrefIndex;
    }
    assert.match(js, /function setChallengeSelection\(index\)/);
    assert.match(js, /aria-pressed/);
    assert.match(js, /classList\.toggle\('is-selected'/);
    assert.doesNotMatch(js, /challengePrompt|challenge-prompt/);
    assert.match(js, /challengePanel\.classList\.toggle\('is-active'/);
    assert.match(js, /challengeResult\.hidden/);
    assert.match(js, /challengeName\.textContent/);
    assert.match(js, /challengeLink\.setAttribute\('href'/);
    assert.match(js, /addEventListener\('click',\s*\(\)\s*=>\s*setChallengeSelection\(index\)\)/);
});
