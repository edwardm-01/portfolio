import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = {
    index: readFileSync(join(root, 'index.html'), 'utf8'),
    notFound: readFileSync(join(root, '404.html'), 'utf8'),
    blog: readFileSync(join(root, 'blog/index.html'), 'utf8')
};
const html = pages.index;

function servicesSection() {
    const start = html.indexOf('<section class="section" id="services"');
    assert.notEqual(start, -1, 'services section missing');
    return html.slice(start, html.indexOf('</section>', start));
}

test('automation service panel is appended with complete, accessible content', () => {
    const section = servicesSection();
    const card = section.slice(section.indexOf('<article class="service-panel" role="tabpanel" id="service-automation"'));
    const cardEnd = card.indexOf('</article>');
    assert.notEqual(cardEnd, -1, 'automation panel missing');
    const markup = card.slice(0, cardEnd);
    assert.match(markup, /id="service-automation"[^>]*tabindex="0"/);
    assert.match(markup, /aria-labelledby="service-tab-automation"/);
    assert.match(markup, /Business Process Automation/);
    assert.match(markup, /Workflow mapping and automation opportunities/);
    assert.match(markup, /notifications, and approvals/);
    assert.match(markup, /integrations with the tools your team already uses/);
    assert.match(markup, /class="service-fit"[\s\S]*?Reduce repetitive admin/);
    assert.match(markup, /href="#contact" class="service-cta"[\s\S]*?Automate a workflow/);
    assert.ok(section.indexOf('id="service-automation"') > section.indexOf('id="service-consulting"'), 'automation card should be the fifth card');
});

test('automation appears in footer navigation and blurbs on every page', () => {
    assert.match(pages.index, /<a href="#service-automation">Business Process Automation<\/a>/);
    assert.match(pages.notFound, /<a href="\/#service-automation">Business Process Automation<\/a>/);
    assert.match(pages.blog, /<a href="\/#service-automation">Business Process Automation<\/a>/);
    for (const [name, source] of Object.entries(pages)) {
        assert.match(source, /Business websites, custom software, process automation, IT support, and practical technology guidance/, `${name} footer blurb missing automation`);
    }
});

test('automation is reflected in metadata and JSON-LD', () => {
    assert.match(html, /<title>[\s\S]*?<\/title>/);
    const description = html.match(/<meta name="description" content="([^"]+)"/);
    assert.ok(description && /automation/i.test(description[1]), 'meta description should mention automation');
    const og = html.match(/<meta property="og:description" content="([^"]+)"/);
    assert.ok(og && /automation/i.test(og[1]), 'og description should mention automation');
    const twitter = html.match(/<meta name="twitter:description" content="([^"]+)"/);
    assert.ok(twitter && /automation/i.test(twitter[1]), 'twitter description should mention automation');

    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(jsonLdMatch, 'JSON-LD missing');
    const data = JSON.parse(jsonLdMatch[1]);
    const person = data['@graph'].find(item => item['@type'] === 'Person');
    const service = data['@graph'].find(item => item['@type'] === 'ProfessionalService');
    assert.ok(person.knowsAbout.some(item => /automation/i.test(item)), 'knowsAbout should include automation');
    assert.ok(service.serviceType.some(item => /automation/i.test(item)), 'serviceType should include automation');
});

test('hero omits the redundant service line while automation stays in services and metadata', () => {
    assert.doesNotMatch(html, /class="hero-title"/);
    assert.doesNotMatch(html, /Business websites &middot; Custom software &middot; Automation &middot; IT support &amp; networks/);
    assert.match(html, /id="service-automation"/);
});

test('Work replaces Our Work in primary navigation and footer on every page', () => {
    assert.doesNotMatch(html, /Our Work/);
    assert.doesNotMatch(pages.notFound, /Our Work/);
    assert.doesNotMatch(pages.blog, /Our Work/);
    assert.match(html, /<a href="#work" class="nav-link">Work<\/a>/);
    assert.match(html, /<a href="#work">Work<\/a>/);
    assert.match(pages.notFound, /<a href="\/#work" class="nav-link">Work<\/a>/);
    assert.match(pages.notFound, /<a href="\/#work">Work<\/a>/);
    assert.match(pages.blog, /<a href="\/#work" class="nav-link">Work<\/a>/);
    assert.match(pages.blog, /<a href="\/#work">Work<\/a>/);
});
