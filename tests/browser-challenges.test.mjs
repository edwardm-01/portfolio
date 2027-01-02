import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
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

function readChallengeState() {
    return `(() => {
        const panel = document.getElementById('challenge-recommendation');
        const result = panel.querySelector('.challenge-result');
        const link = document.getElementById('challenge-recommendation-link');
        return {
            articles: [...document.querySelectorAll('.business-problem')].map(card => ({
                selected: card.classList.contains('is-selected')
            })),
            buttons: [...document.querySelectorAll('.business-problem-select')].map(button => ({
                pressed: button.getAttribute('aria-pressed'),
                selected: button.classList.contains('is-selected')
            })),
            panelVisible: getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().height > 0,
            resultHidden: result.hidden,
            name: document.getElementById('challenge-recommendation-name').textContent,
            linkHref: link.getAttribute('href'),
            panelText: panel.innerText,
            ariaLive: panel.getAttribute('aria-live')
        };
    })()`;
}

test('browser: challenge diagnostic single-selects, toggles and updates the recommendation', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`document.getElementById('challenges').scrollIntoView({ behavior: 'instant', block: 'start' })`);
    await new Promise(resolve => setTimeout(resolve, 150));

    const initial = await browser.evaluate(readChallengeState());
    assert.equal(initial.panelVisible, false, 'recommendation panel stays hidden until a symptom is chosen');
    assert.equal(initial.resultHidden, true);
    assert.equal(initial.ariaLive, 'polite');
    assert.ok(initial.buttons.every(button => button.pressed === 'false'));

    await browser.evaluate(`document.querySelectorAll('.business-problem-select')[0].click()`);
    const first = await browser.evaluate(readChallengeState());
    assert.equal(first.articles[0].selected, true);
    assert.equal(first.buttons[0].pressed, 'true');
    assert.equal(first.buttons[0].selected, true);
    assert.equal(first.panelVisible, true);
    assert.equal(first.resultHidden, false);
    assert.equal(first.name, 'Business Websites & Online Presence');
    assert.equal(first.linkHref, '#service-websites');
    assert.match(first.panelText, /Business Websites & Online Presence/);
    assert.equal(first.articles.filter(card => card.selected).length, 1);

    await browser.evaluate(`document.querySelectorAll('.business-problem-select')[1].click()`);
    const second = await browser.evaluate(readChallengeState());
    assert.equal(second.articles[0].selected, false);
    assert.equal(second.buttons[0].pressed, 'false');
    assert.equal(second.articles[1].selected, true);
    assert.equal(second.buttons[1].pressed, 'true');
    assert.equal(second.name, 'Custom Business Software');
    assert.equal(second.linkHref, '#service-software');
    assert.equal(second.articles.filter(card => card.selected).length, 1);

    await browser.evaluate(`document.querySelectorAll('.business-problem-select')[1].click()`);
    const cleared = await browser.evaluate(readChallengeState());
    assert.equal(cleared.articles[1].selected, false);
    assert.equal(cleared.buttons[1].pressed, 'false');
    assert.equal(cleared.panelVisible, false, 'recommendation panel hides again when selection is cleared');
    assert.equal(cleared.resultHidden, true);
    assert.equal(cleared.articles.filter(card => card.selected).length, 0);
});

test('browser: recommendation link navigates to the service and focuses the matching arc card', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.navigate(`${url}/`);
    await browser.evaluate(`(() => {
        document.querySelectorAll('.business-problem-select')[3].click();
        document.getElementById('challenge-recommendation-link').click();
    })()`);

    const read = `(() => {
        const navbar = document.querySelector('.navbar');
        const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0;
        const card = document.getElementById('service-consulting');
        const rect = card.getBoundingClientRect();
        return {
            activeId: document.activeElement ? document.activeElement.id : '',
            activeCard: card.classList.contains('is-active'),
            cardTop: rect.top,
            navbarBottom,
            scrollY: window.scrollY
        };
    })()`;
    let state = await browser.evaluate(read);
    let previous = null;
    for (let attempt = 0; attempt < 80; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        state = await browser.evaluate(read);
        const stable = previous
            && Math.abs(state.cardTop - previous.cardTop) < 0.25
            && Math.abs(state.scrollY - previous.scrollY) < 0.25;
        if (state.activeId === 'service-consulting' && state.activeCard && stable
            && state.cardTop >= state.navbarBottom - 1
            && state.cardTop <= state.navbarBottom + 40) {
            break;
        }
        previous = state;
    }
    assert.equal(state.activeId, 'service-consulting');
    assert.equal(state.activeCard, true);
    assert.ok(state.cardTop >= state.navbarBottom - 1, `card top ${state.cardTop.toFixed(1)} sits under navbar bottom ${state.navbarBottom.toFixed(1)}`);
});

test('browser: challenge controls are hidden without js while headings and contact links stay visible', { skip: skipReason }, async () => {
    await browser.setViewport(1440, 900);
    await browser.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = browser.waitForEvent('Page.loadEventFired');
    await browser.send('Page.navigate', { url: `${url}/` });
    await loaded;
    await browser.send('Emulation.setScriptExecutionDisabled', { value: false });
    await browser.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
    const fallback = await browser.evaluate(`(() => {
        document.getElementById('challenges').scrollIntoView({ behavior: 'instant', block: 'start' });
        const button = document.querySelector('.business-problem-select');
        const panel = document.getElementById('challenge-recommendation');
        const heading = document.querySelector('.business-problem h3');
        const cta = document.querySelector('.business-problem a[href="#contact"]');
        return {
            buttonDisplay: getComputedStyle(button).display,
            panelDisplay: getComputedStyle(panel).display,
            headingText: heading.innerText,
            ctaDisplay: getComputedStyle(cta).display,
            ctaWidth: cta.getBoundingClientRect().width,
            ctaText: cta.innerText
        };
    })()`);
    assert.equal(fallback.buttonDisplay, 'none');
    assert.equal(fallback.panelDisplay, 'none');
    assert.match(fallback.headingText, /Customers have trouble finding or understanding your business\./);
    assert.notEqual(fallback.ctaDisplay, 'none');
    assert.ok(fallback.ctaWidth > 0);
    assert.equal(fallback.ctaText.trim(), 'Improve your online presence');
});
