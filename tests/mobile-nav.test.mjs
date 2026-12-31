import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = {
    index: readFileSync(join(root, 'index.html'), 'utf8'),
    notFound: readFileSync(join(root, '404.html'), 'utf8'),
    blog: readFileSync(join(root, 'blog/index.html'), 'utf8')
};
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const js = readFileSync(join(root, 'js/main.js'), 'utf8');

function cssBlocks(source, headerPattern) {
    const blocks = [];
    const regex = new RegExp(headerPattern, 'g');
    let match;
    while ((match = regex.exec(source))) {
        const braceStart = source.indexOf('{', match.index);
        let depth = 0;
        for (let i = braceStart; i < source.length; i++) {
            if (source[i] === '{') depth++;
            else if (source[i] === '}') {
                depth--;
                if (depth === 0) {
                    blocks.push(source.slice(match.index, i + 1));
                    break;
                }
            }
        }
    }
    return blocks;
}

function bottomNav(source) {
    const start = source.indexOf('<nav class="mobile-bottom-nav"');
    assert.notEqual(start, -1, 'mobile bottom navigation missing');
    const end = source.indexOf('</nav>', start);
    return source.slice(start, end);
}

test('every page includes a six-item icon bottom navigation with matching destinations', () => {
    const expectedLabels = ['Home', 'Services', 'Work', 'About', 'Blog', 'Contact'];
    const expectedHrefs = {
        index: ['/', '#services', '#work', '#about', '/blog', '#contact'],
        notFound: ['/', '/#services', '/#work', '/#about', '/blog', '/#contact'],
        blog: ['/', '/#services', '/#work', '/#about', '/blog', '/#contact']
    };

    for (const [name, source] of Object.entries(pages)) {
        const nav = bottomNav(source);
        assert.match(nav, /aria-label="Mobile navigation"/, `${name} bottom nav needs a distinct label`);
        assert.equal((nav.match(/<svg\b/g) ?? []).length, 6, `${name} bottom nav needs six inline SVG icons`);
        assert.doesNotMatch(nav, /<i\b/, `${name} bottom nav should not depend on external icon fonts`);
        const labels = [...nav.matchAll(/<span>([^<]+)<\/span>/g)].map(match => match[1]);
        assert.deepEqual(labels, expectedLabels, `${name} bottom nav labels`);
        const hrefs = [...nav.matchAll(/<a class="bottom-nav-link" href="([^"]+)"/g)].map(match => match[1]);
        assert.deepEqual(hrefs, expectedHrefs[name], `${name} bottom nav destinations`);
    }
});

test('mobile bottom navigation is app-styled, safe-area aware and replaces the mobile hamburger', () => {
    const baseRule = css.match(/\.mobile-bottom-nav\s*\{([^}]*)\}/);
    assert.ok(baseRule, '.mobile-bottom-nav base rule missing');
    assert.match(baseRule[1], /display:\s*none/);
    assert.match(baseRule[1], /position:\s*fixed/);
    assert.match(baseRule[1], /bottom:\s*0/);
    assert.match(baseRule[1], /z-index:\s*1\d{3}/);
    assert.match(baseRule[1], /backdrop-filter:\s*blur/);
    assert.match(baseRule[1], /padding-bottom:\s*env\(safe-area-inset-bottom/);

    const mobileBlock = cssBlocks(css, '@media \\(max-width: 767px\\)').find(block => /\.mobile-bottom-nav\s*\{/.test(block));
    assert.ok(mobileBlock, 'mobile bottom navigation media block missing');
    assert.match(mobileBlock, /\.mobile-bottom-nav\s*\{[^}]*display:\s*grid/s);
    assert.match(mobileBlock, /\.mobile-menu-toggle[^{]*\{[^}]*display:\s*none/s);
    assert.match(mobileBlock, /\.nav-links[^{]*\{[^}]*display:\s*none/s);
    assert.match(mobileBlock, /\.footer\s*\{[^}]*padding-bottom:\s*calc\([^)]*--bottom-nav-height/s);

    const linkRule = css.match(/\.bottom-nav-link\s*\{([^}]*)\}/);
    assert.ok(linkRule, '.bottom-nav-link rule missing');
    assert.match(linkRule[1], /min-height:\s*var\(--bottom-nav-height\)/);
    assert.match(linkRule[1], /font-size:\s*0\.6875rem/);
    assert.match(css, /\.bottom-nav-link\[aria-current\]/);
    assert.match(css, /\.bottom-nav-link\[aria-current\]\s+\.bottom-nav-icon/);
});

test('script syncs bottom navigation active state while keeping no-js links functional', () => {
    assert.match(js, /querySelectorAll\('\.mobile-bottom-nav \.bottom-nav-link'\)/);
    assert.match(js, /bottomNavLinks/);
    assert.match(js, /setAttribute\('aria-current', activeValue\)/);
    for (const meta of ['index.html', '404.html', 'blog/index.html']) {
        const source = readFileSync(join(root, meta), 'utf8');
        assert.match(source, /name="viewport" content="width=device-width, initial-scale=1\.0, viewport-fit=cover"/, `${meta} should support safe-area insets`);
    }
});

const browserAvailable = Boolean(findChromium());
const skipReason = browserAvailable ? false : 'no Chromium binary available for browser tests';

let browser;
let server;
let url;

test.before(async () => {
    if (!browserAvailable) return;
    server = await startStaticServer(root);
    url = server.url;
    browser = await launchBrowser();
});

test.after(async () => {
    if (browser) await browser.close();
    if (server) await server.close();
});

const readMobileNav = `(() => {
    const nav = document.querySelector('.mobile-bottom-nav');
    const navStyle = nav ? getComputedStyle(nav) : null;
    const navRect = nav ? nav.getBoundingClientRect() : null;
    const links = [...document.querySelectorAll('.mobile-bottom-nav .bottom-nav-link')].map(link => {
        const rect = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        const label = link.querySelector('span:last-child');
        const labelStyle = label ? getComputedStyle(label) : null;
        return {
            href: link.getAttribute('href'),
            label: label ? label.textContent.trim() : '',
            ariaCurrent: link.getAttribute('aria-current'),
            display: style.display,
            width: rect.width,
            height: rect.height,
            top: rect.top,
            bottom: rect.bottom,
            fontSize: labelStyle ? parseFloat(labelStyle.fontSize) : 0,
            labelFits: label ? label.scrollWidth <= label.clientWidth + 1 : false,
            hasIcon: Boolean(link.querySelector('svg'))
        };
    });
    const hamburger = document.querySelector('.mobile-menu-toggle');
    const theme = document.querySelector('.theme-toggle');
    const github = document.querySelector('.github-link');
    const footerBottom = document.querySelector('.footer-bottom');
    const footerBottomRect = footerBottom ? footerBottom.getBoundingClientRect() : null;
    return {
        navPresent: Boolean(nav),
        navDisplay: navStyle ? navStyle.display : 'missing',
        navPosition: navStyle ? navStyle.position : '',
        navBottom: navStyle ? navStyle.bottom : '',
        navZ: navStyle ? Number(navStyle.zIndex) : 0,
        navBackdrop: navStyle ? navStyle.backdropFilter : '',
        navRect: navRect ? { top: navRect.top, bottom: navRect.bottom, left: navRect.left, right: navRect.right, width: navRect.width, height: navRect.height } : null,
        links,
        hamburgerDisplay: hamburger ? getComputedStyle(hamburger).display : 'missing',
        themeDisplay: theme ? getComputedStyle(theme).display : 'missing',
        githubDisplay: github ? getComputedStyle(github).display : 'missing',
        themeSize: theme ? { width: theme.getBoundingClientRect().width, height: theme.getBoundingClientRect().height } : null,
        githubSize: github ? { width: github.getBoundingClientRect().width, height: github.getBoundingClientRect().height } : null,
        footerBottomBottom: footerBottomRect ? footerBottomRect.bottom : null,
        navLinksDisplay: getComputedStyle(document.querySelector('.nav-links')).display,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth,
        innerHeight
    };
})()`;

test('browser: mobile bottom navigation is fixed, accessible and does not cover footer content', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readMobileNav);
    assert.equal(state.navDisplay, 'grid');
    assert.equal(state.navPosition, 'fixed');
    assert.equal(state.navBottom, '0px');
    assert.ok(state.navZ >= 1000, `bottom navigation z-index ${state.navZ} sits below page chrome`);
    assert.match(state.navBackdrop, /blur/);
    assert.ok(Math.abs(state.navRect.bottom - state.innerHeight) <= 1, 'bottom nav should sit at the bottom of the viewport');
    assert.ok(state.navRect.height >= 60, 'bottom nav should be tall enough for touch targets');
    assert.equal(state.links.length, 6);
    for (const link of state.links) {
        assert.equal(link.hasIcon, true, `${link.label} needs an icon`);
        assert.ok(link.width >= 44, `${link.label} touch target too narrow: ${link.width}`);
        assert.ok(link.height >= 44, `${link.label} touch target too short: ${link.height}`);
        assert.ok(link.fontSize >= 10, `${link.label} label text too small: ${link.fontSize}px`);
        assert.equal(link.labelFits, true, `${link.label} label clips`);
    }
    assert.equal(state.hamburgerDisplay, 'none', 'bottom nav replaces the mobile hamburger');
    assert.notEqual(state.themeDisplay, 'none');
    assert.notEqual(state.githubDisplay, 'none');
    assert.ok(state.themeSize.width >= 40 && state.themeSize.height >= 40, 'theme control should stay tappable');
    assert.ok(state.githubSize.width >= 40 && state.githubSize.height >= 40, 'GitHub control should stay tappable');
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `mobile overflow: ${state.scrollWidth} > ${state.innerWidth}`);
    assert.equal(state.links.find(link => link.ariaCurrent)?.href, '/', 'Home should start active');

    await browser.evaluate(`(() => {
        const target = document.getElementById('work');
        window.scrollTo({ top: target.offsetTop + 24, behavior: 'instant' });
    })()`);
    await new Promise(resolve => setTimeout(resolve, 200));
    state = await browser.evaluate(readMobileNav);
    const activeWork = state.links.find(link => link.ariaCurrent);
    assert.equal(activeWork?.href, '#work', 'scroll spy should highlight the current section');
    assert.match(activeWork.ariaCurrent, /page|location/);

    await browser.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
    await new Promise(resolve => setTimeout(resolve, 200));
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.links.find(link => link.ariaCurrent)?.href, '#contact', 'Contact should be active at the bottom');
    assert.ok(state.footerBottomBottom <= state.navRect.top + 1, `footer copyright ${state.footerBottomBottom.toFixed(1)} sits under bottom nav top ${state.navRect.top.toFixed(1)}`);
});

test('browser: bottom navigation stays readable and overflow-free at 320px', { skip: skipReason }, async () => {
    await browser.setViewport(320, 720);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readMobileNav);
    assert.equal(state.navDisplay, 'grid');
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `320px overflow: ${state.scrollWidth} > ${state.innerWidth}`);
    for (const link of state.links) {
        assert.ok(link.width >= 44, `${link.label} too narrow at 320px: ${link.width}`);
        assert.ok(link.labelFits, `${link.label} clips at 320px`);
    }
});

test('browser: blog page uses the bottom navigation and marks Blog active', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/blog/index.html`);
    const state = await browser.evaluate(readMobileNav);
    assert.equal(state.navDisplay, 'grid');
    assert.equal(state.hamburgerDisplay, 'none');
    assert.equal(state.links.find(link => link.ariaCurrent)?.href, '/blog');
    assert.equal(state.links.find(link => link.label === 'Work')?.href, '/#work');
});

test('browser: bottom navigation is hidden on tablet and desktop', { skip: skipReason }, async () => {
    await browser.setViewport(768, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readMobileNav);
    assert.equal(state.navDisplay, 'none', 'tablet keeps the hamburger layout');
    assert.notEqual(state.hamburgerDisplay, 'none');

    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.navDisplay, 'none');
    assert.equal(state.hamburgerDisplay, 'none');
    assert.equal(state.navLinksDisplay, 'flex');
});
