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

const expectedHrefs = {
    index: ['/', '#services', '#work', '#about', '/blog', '#contact'],
    notFound: ['/', '/#services', '/#work', '/#about', '/blog', '/#contact'],
    blog: ['/', '/#services', '/#work', '/#about', '/blog', '/#contact']
};

function navLinksMarkup(source) {
    const start = source.indexOf('<div class="nav-links" id="navLinks">');
    assert.notEqual(start, -1, 'top navigation links missing');
    const end = source.indexOf('</div>', start);
    return source.slice(start, end);
}

test('every page restores the top hamburger drawer and removes the bottom navigation', () => {
    for (const [name, source] of Object.entries(pages)) {
        assert.doesNotMatch(source, /mobile-bottom-nav|bottom-nav-link/, `${name} should not include bottom navigation`);
        assert.match(source, /<button class="mobile-menu-toggle" id="mobileToggle" type="button" aria-label="Open navigation menu" aria-controls="navLinks" aria-expanded="false">/, `${name} needs the hamburger toggle`);
        assert.equal((source.match(/class="hamburger-line"/g) ?? []).length, 3, `${name} hamburger needs three lines`);

        const links = navLinksMarkup(source);
        const hrefs = [...links.matchAll(/<a href="([^"]+)" class="nav-link"/g)].map(match => match[1]);
        assert.deepEqual(hrefs, expectedHrefs[name], `${name} navigation destinations`);
        assert.equal((links.match(/<a\b/g) ?? []).length, 6, `${name} needs six top navigation links`);
    }
});

test('mobile navigation styles use the hamburger drawer without a bottom bar', () => {
    assert.doesNotMatch(css, /\.mobile-bottom-nav|\.bottom-nav-link|--bottom-nav-height/);

    const navLinksRule = css.match(/\.nav-links\s*\{([^}]*)\}/);
    assert.ok(navLinksRule, '.nav-links base rule missing');
    assert.match(navLinksRule[1], /display:\s*flex/);
    assert.match(navLinksRule[1], /position:\s*fixed/);
    assert.match(navLinksRule[1], /opacity:\s*0/);
    assert.match(navLinksRule[1], /visibility:\s*hidden/);

    assert.match(css, /\.nav-links\.active\s*\{[^}]*opacity:\s*1/s);
    assert.match(css, /\.nav-links\.active\s*\{[^}]*visibility:\s*visible/s);

    const desktopBlock = css.match(/@media \(min-width: 1024px\)\s*\{[\s\S]*?\.mobile-menu-toggle\s*\{\s*display:\s*none;\s*\}/);
    assert.ok(desktopBlock, 'desktop should hide the hamburger toggle');
});

test('script toggles the hamburger drawer and keeps scroll-spy active state', () => {
    assert.doesNotMatch(js, /bottomNavLinks|bottom-nav-link/);
    assert.match(js, /const mobileToggle = document\.getElementById\('mobileToggle'\)/);
    assert.match(js, /const navLinks = document\.getElementById\('navLinks'\)/);
    assert.match(js, /navLinks\.classList\.toggle\('active', isOpen\)/);
    assert.match(js, /setAttribute\('aria-expanded', String\(isOpen\)\)/);
    assert.match(js, /setAttribute\('aria-label', isOpen \? 'Close navigation menu' : 'Open navigation menu'\)/);
    assert.match(js, /event\.key === 'Escape'/);
    assert.match(js, /matchMedia\('\(min-width: 1024px\)'\)/);
    assert.match(js, /setAttribute\('aria-current', link === currentPageLink \? 'page' : 'location'\)/);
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
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    const hamburger = document.querySelector('.mobile-menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    const navStyle = navLinks ? getComputedStyle(navLinks) : null;
    const navRect = navLinks ? navLinks.getBoundingClientRect() : null;
    const hamburgerRect = hamburger ? hamburger.getBoundingClientRect() : null;
    const navbar = document.querySelector('.navbar');
    const navbarRect = navbar ? navbar.getBoundingClientRect() : null;
    const theme = document.querySelector('.theme-toggle');
    const github = document.querySelector('.github-link');
    const footerBottom = document.querySelector('.footer-bottom');
    const footerBottomRect = footerBottom ? footerBottom.getBoundingClientRect() : null;
    const links = [...document.querySelectorAll('.nav-links .nav-link')].map(link => {
        const rect = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        return {
            href: link.getAttribute('href'),
            label: link.textContent.trim(),
            ariaCurrent: link.getAttribute('aria-current'),
            display: style.display,
            visibility: style.visibility,
            opacity: parseFloat(style.opacity),
            width: rect.width,
            height: rect.height,
            top: rect.top,
            bottom: rect.bottom,
            fits: link.scrollWidth <= link.clientWidth + 1
        };
    });
    return {
        bottomNavPresent: Boolean(bottomNav),
        hamburgerDisplay: hamburger ? getComputedStyle(hamburger).display : 'missing',
        hamburgerExpanded: hamburger ? hamburger.getAttribute('aria-expanded') : null,
        hamburgerLabel: hamburger ? hamburger.getAttribute('aria-label') : null,
        hamburgerSize: hamburgerRect ? { width: hamburgerRect.width, height: hamburgerRect.height } : null,
        navLinksClass: navLinks ? navLinks.className : 'missing',
        navLinksDisplay: navStyle ? navStyle.display : 'missing',
        navLinksVisibility: navStyle ? navStyle.visibility : '',
        navLinksOpacity: navStyle ? parseFloat(navStyle.opacity) : 0,
        navLinksRect: navRect ? { top: navRect.top, bottom: navRect.bottom, left: navRect.left, right: navRect.right, width: navRect.width, height: navRect.height } : null,
        links,
        themeDisplay: theme ? getComputedStyle(theme).display : 'missing',
        githubDisplay: github ? getComputedStyle(github).display : 'missing',
        themeSize: theme ? { width: theme.getBoundingClientRect().width, height: theme.getBoundingClientRect().height } : null,
        githubSize: github ? { width: github.getBoundingClientRect().width, height: github.getBoundingClientRect().height } : null,
        navbarBottom: navbarRect ? navbarRect.bottom : 0,
        footerBottomBottom: footerBottomRect ? footerBottomRect.bottom : null,
        activeElementId: document.activeElement ? document.activeElement.id : null,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth,
        innerHeight
    };
})()`;

async function pressKey(key, code, keyCode) {
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
}

test('browser: hamburger opens a full navigation drawer on phones', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readMobileNav);

    assert.equal(state.bottomNavPresent, false, 'bottom navigation should be removed');
    assert.notEqual(state.hamburgerDisplay, 'none', 'hamburger should be visible on phones');
    assert.equal(state.hamburgerExpanded, 'false');
    assert.ok(state.hamburgerSize.width >= 40 && state.hamburgerSize.height >= 40, 'hamburger should be tappable');
    assert.equal(state.navLinksVisibility, 'hidden', 'drawer should start hidden');
    assert.equal(state.navLinksOpacity, 0);
    assert.notEqual(state.themeDisplay, 'none');
    assert.notEqual(state.githubDisplay, 'none');
    assert.ok(state.themeSize.width >= 40 && state.themeSize.height >= 40, 'theme control should stay tappable');
    assert.ok(state.githubSize.width >= 40 && state.githubSize.height >= 40, 'GitHub control should stay tappable');
    assert.equal(state.links.length, 6);
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `mobile overflow: ${state.scrollWidth} > ${state.innerWidth}`);

    await browser.evaluate(`document.getElementById('mobileToggle').click()`);
    await new Promise(resolve => setTimeout(resolve, 350));
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.hamburgerExpanded, 'true');
    assert.equal(state.hamburgerLabel, 'Close navigation menu');
    assert.match(state.navLinksClass, /\bactive\b/);
    assert.equal(state.navLinksVisibility, 'visible');
    assert.equal(state.navLinksOpacity, 1);
    assert.ok(state.navLinksRect.top >= state.navbarBottom - 1, 'drawer should open below the navbar');
    assert.ok(state.navLinksRect.width <= state.innerWidth + 1, 'drawer should fit the viewport');
    assert.deepEqual(state.links.map(link => link.label), ['Home', 'Services', 'Work', 'About', 'Blog', 'Contact']);
    for (const link of state.links) {
        assert.notEqual(link.visibility, 'hidden', `${link.label} should be visible when open`);
        assert.ok(link.height >= 44, `${link.label} touch target too short: ${link.height}`);
        assert.equal(link.fits, true, `${link.label} clips`);
    }

    await pressKey('Escape', 'Escape', 27);
    await new Promise(resolve => setTimeout(resolve, 350));
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.hamburgerExpanded, 'false');
    assert.equal(state.hamburgerLabel, 'Open navigation menu');
    assert.doesNotMatch(state.navLinksClass, /\bactive\b/);
    assert.equal(state.navLinksVisibility, 'hidden');
    assert.equal(state.activeElementId, 'mobileToggle', 'Escape should restore focus to the hamburger');

    await browser.evaluate(`document.getElementById('mobileToggle').click()`);
    await new Promise(resolve => setTimeout(resolve, 100));
    await browser.evaluate(`document.querySelector('.nav-links .nav-link[href="#work"]').click()`);
    await new Promise(resolve => setTimeout(resolve, 350));
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.hamburgerExpanded, 'false', 'choosing a destination should close the drawer');
    assert.doesNotMatch(state.navLinksClass, /\bactive\b/);

    await browser.evaluate(`(() => {
        const target = document.getElementById('work');
        window.scrollTo({ top: target.offsetTop + 24, behavior: 'instant' });
    })()`);
    await new Promise(resolve => setTimeout(resolve, 200));
    state = await browser.evaluate(`(() => {
        const active = document.querySelector('.nav-links .nav-link[aria-current]');
        return {
            href: active ? active.getAttribute('href') : null,
            value: active ? active.getAttribute('aria-current') : null
        };
    })()`);
    assert.equal(state.href, '#work', 'scroll spy should mark the current section');
    assert.match(state.value, /page|location/);
});

test('browser: hamburger drawer stays readable and overflow-free at 320px', { skip: skipReason }, async () => {
    await browser.setViewport(320, 720);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`document.getElementById('mobileToggle').click()`);
    await new Promise(resolve => setTimeout(resolve, 350));
    const state = await browser.evaluate(readMobileNav);
    assert.notEqual(state.hamburgerDisplay, 'none');
    assert.equal(state.navLinksVisibility, 'visible');
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `320px overflow: ${state.scrollWidth} > ${state.innerWidth}`);
    for (const link of state.links) {
        assert.ok(link.width >= 44, `${link.label} too narrow at 320px: ${link.width}`);
        assert.ok(link.height >= 44, `${link.label} too short at 320px: ${link.height}`);
        assert.equal(link.fits, true, `${link.label} clips at 320px`);
    }
});

test('browser: blog page uses the hamburger drawer and marks Blog active', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/blog/index.html`);
    let state = await browser.evaluate(readMobileNav);
    assert.equal(state.bottomNavPresent, false);
    assert.notEqual(state.hamburgerDisplay, 'none');
    await browser.evaluate(`document.getElementById('mobileToggle').click()`);
    await new Promise(resolve => setTimeout(resolve, 350));
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.links.find(link => link.label === 'Work')?.href, '/#work');
    assert.equal(state.links.find(link => link.ariaCurrent)?.href, '/blog');
    assert.equal(state.links.find(link => link.ariaCurrent)?.label, 'Blog');
});

test('browser: hamburger drawer is hidden on desktop while tablet keeps it', { skip: skipReason }, async () => {
    await browser.setViewport(768, 900);
    await browser.navigate(`${url}/`);
    let state = await browser.evaluate(readMobileNav);
    assert.equal(state.bottomNavPresent, false);
    assert.notEqual(state.hamburgerDisplay, 'none', 'tablet keeps the hamburger layout');
    assert.equal(state.navLinksVisibility, 'hidden');

    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    state = await browser.evaluate(readMobileNav);
    assert.equal(state.bottomNavPresent, false);
    assert.equal(state.hamburgerDisplay, 'none');
    assert.equal(state.navLinksDisplay, 'flex');
    assert.equal(state.navLinksVisibility, 'visible');
    assert.equal(state.navLinksOpacity, 1);
});
