import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { findChromium, launchBrowser, startStaticServer } from './helpers/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'css/style.css'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');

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

test('work section drops the footnote and project cards drop square grid backgrounds', () => {
    assert.doesNotMatch(html, /projects-footnote|More code, experiments/);

    for (const selector of ['.project-media--blueprint', '.project-media--infra']) {
        const rules = css.match(new RegExp(`${selector.replace('.', '\\.')}\\s*\\{[^}]*\\}`, 'g')) || [];
        assert.ok(rules.length > 0, `${selector} rule missing`);
        for (const rule of rules) {
            assert.doesNotMatch(rule, /linear-gradient/, `${selector} must not draw square grid lines`);
            assert.doesNotMatch(rule, /background-size\s*:\s*\d+px\s+\d+px/, `${selector} must not tile a grid`);
        }
    }

    const mobileBlock = cssBlocks(css, '@media \\(max-width: 1023px\\)')
        .find(block => /\.projects-grid\s*\{/.test(block) && /\.project-card::after/.test(block));
    assert.doesNotMatch(mobileBlock, /background-size\s*:\s*\d+px\s+\d+px/, 'mobile blueprint media must not tile a grid');
});

test('mobile and tablet project styles switch the fanned deck to a stacked, fully visible case-file layout', () => {
    const mobileBlock = cssBlocks(css, '@media \\(max-width: 1023px\\)')
        .find(block => /\.projects-grid\s*\{/.test(block) && /\.project-card::after/.test(block));
    assert.ok(mobileBlock, 'mobile/tablet project redesign block missing');

    assert.match(mobileBlock, /\.projects-grid\s*\{[^}]*display:\s*grid/s);
    assert.match(mobileBlock, /\.projects-grid\s*\{[^}]*grid-template-columns:\s*(?:minmax\(0,\s*1fr\)|1fr)/s);
    assert.match(mobileBlock, /\.projects-grid\s*\{[^}]*justify-items:\s*center/s);
    assert.match(mobileBlock, /\.projects-grid \.project-card[^{]*\{[^}]*max-width:\s*42rem/s);
    assert.match(mobileBlock, /\.projects-grid\s*\{[^}]*(?:overflow:\s*visible|overflow-x:\s*visible)/s);
    assert.match(mobileBlock, /\.project-card::after\s*\{[^}]*scaleX\(1\)/s);
    assert.match(mobileBlock, /\.project-card--interactive \.project-media\s*\{[^}]*position:\s*(?:relative|static)/s);
    assert.match(mobileBlock, /\.project-card--interactive \.project-body\s*\{[^}]*position:\s*(?:relative|static)/s);
    assert.match(mobileBlock, /\.blueprint-nodes\s*\{[^}]*flex-direction:\s*column/s);
    assert.match(mobileBlock, /\.project-links \.btn\s*\{[^}]*width:\s*100%/s);
    assert.match(mobileBlock, /\.project-status::before\s*\{[^}]*background:\s*currentColor/s);
    assert.match(mobileBlock, /margin-inline-start:\s*0/);
    assert.match(mobileBlock, /rotate:\s*none/);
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

const readProjects = `(() => {
    const section = document.querySelector('#work');
    const grid = section.querySelector('.projects-grid');
    const container = grid.closest('.container');
    const gridStyle = getComputedStyle(grid);
    const gridRect = grid.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const visible = element => {
        if (!element) return false;
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };

    const cards = [...grid.querySelectorAll('.project-card')].map(card => {
        const cardStyle = getComputedStyle(card);
        const cardRect = card.getBoundingClientRect();
        const media = card.querySelector('.project-media');
        const body = card.querySelector('.project-body');
        const bodyStyle = getComputedStyle(body);
        const bodyRect = body.getBoundingClientRect();
        const cta = card.querySelector('.project-links .btn');
        const ctaStyle = getComputedStyle(cta);
        const summary = card.querySelector('.case-study-details summary');
        const overview = card.querySelector('.project-overview');
        const tags = card.querySelector('.project-tags');
        const blueprint = card.querySelector('.project-media--blueprint');
        const blueprintPanel = blueprint ? blueprint.querySelector('.blueprint-panel') : null;
        const blueprintNodes = blueprint ? [...blueprint.querySelectorAll('.blueprint-nodes span')].map(node => {
            const rect = node.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
        }) : [];
        const blueprintPanelRect = blueprintPanel ? blueprintPanel.getBoundingClientRect() : null;

        return {
            top: cardRect.top,
            bottom: cardRect.bottom,
            left: cardRect.left,
            right: cardRect.right,
            width: cardRect.width,
            height: cardRect.height,
            layoutWidth: card.offsetWidth,
            zIndex: cardStyle.zIndex,
            position: cardStyle.position,
            rotate: cardStyle.rotate,
            marginInlineStart: parseFloat(cardStyle.marginInlineStart || '0'),
            mediaPosition: getComputedStyle(media).position,
            mediaHeight: media.getBoundingClientRect().height,
            mediaBackgroundImage: getComputedStyle(media).backgroundImage,
            mediaBackgroundSize: getComputedStyle(media).backgroundSize,
            bodyPosition: bodyStyle.position,
            bodyHeight: bodyRect.height,
            afterTransform: getComputedStyle(card, '::after').transform,
            titleVisible: visible(card.querySelector('.project-header h3')),
            statusVisible: visible(card.querySelector('.project-status')),
            statusDot: getComputedStyle(card.querySelector('.project-status'), '::before').content,
            overviewVisible: visible(overview) && getComputedStyle(overview).opacity === '1',
            tagsVisible: visible(tags),
            summaryVisible: visible(summary),
            summaryHeight: summary.getBoundingClientRect().height,
            ctaVisible: visible(cta),
            ctaHeight: cta.getBoundingClientRect().height,
            ctaWidth: cta.getBoundingClientRect().width,
            ctaLeft: cta.getBoundingClientRect().left,
            ctaRight: cta.getBoundingClientRect().right,
            bodyInnerWidth: bodyRect.width - parseFloat(bodyStyle.paddingLeft) - parseFloat(bodyStyle.paddingRight),
            blueprintNodes,
            blueprintPanel: blueprintPanelRect ? { left: blueprintPanelRect.left, right: blueprintPanelRect.right } : null
        };
    });

    const madeVisible = cards.every(card =>
        card.titleVisible && card.statusVisible && card.overviewVisible && card.tagsVisible &&
        card.summaryVisible && card.ctaVisible && card.mediaHeight > 0 && card.bodyHeight > 0
    );

    return {
        display: gridStyle.display,
        overflowX: gridStyle.overflowX,
        hoverHover: window.matchMedia('(hover: hover)').matches,
        gridScrollWidth: grid.scrollWidth,
        gridClientWidth: grid.clientWidth,
        gridWidth: gridRect.width,
        containerLeft: containerRect.left,
        containerRight: containerRect.right,
        footnotePresent: Boolean(section.querySelector('.projects-footnote')),
        cards,
        madeVisible,
        scrollWidth: document.documentElement.scrollWidth,
        docClientWidth: document.documentElement.clientWidth,
        innerWidth,
        innerHeight
    };
})()`;

test('browser: projects stack in full view with no overlap or clipping on 390px phones', { skip: skipReason }, async () => {
    await browser.setViewport(390, 844);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readProjects);

    assert.equal(state.display, 'grid');
    assert.equal(state.overflowX, 'visible');
    assert.equal(state.cards.length, 3);
    assert.equal(state.madeVisible, true, 'all project content should be visible');
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `page overflow: ${state.scrollWidth} > ${state.innerWidth}`);
    assert.ok(state.gridScrollWidth <= state.gridClientWidth + 1, 'projects grid should not scroll horizontally');

    state.cards.forEach((card, index) => {
        assert.ok(card.left >= state.containerLeft - 1 && card.right <= state.containerRight + 1, `card ${index + 1} escapes the container`);
        assert.equal(card.rotate, 'none', `card ${index + 1} should not be rotated`);
        assert.equal(card.marginInlineStart, 0, `card ${index + 1} should not overlap the previous card`);
        assert.notEqual(card.afterTransform, 'none', 'mobile cards should show their top accent');
        assert.notEqual(card.afterTransform, 'matrix(0, 0, 0, 1, 0, 0)', 'mobile top accent should be fully visible');
        assert.equal(card.mediaPosition, 'relative', `card ${index + 1} media should stay in flow`);
        assert.equal(card.bodyPosition, 'relative', `card ${index + 1} body should stay in flow`);
        assert.ok(card.ctaHeight >= 44, `card ${index + 1} CTA is too short: ${card.ctaHeight}`);
        assert.ok(card.summaryHeight >= 44, `card ${index + 1} summary is too short: ${card.summaryHeight}`);
        assert.ok(card.ctaWidth >= card.bodyInnerWidth - 2, `card ${index + 1} CTA should span the body width`);
        assert.ok(card.statusDot && card.statusDot !== 'none', 'status pill should include a status dot');
        if (index > 0) {
            assert.ok(card.top >= state.cards[index - 1].bottom, `card ${index + 1} overlaps card ${index}`);
        }
    });
});

test('browser: blueprint projects stack cleanly and remain tappable at 320px', { skip: skipReason }, async () => {
    await browser.setViewport(320, 720);
    await browser.navigate(`${url}/`);
    const state = await browser.evaluate(readProjects);

    assert.equal(state.display, 'grid');
    assert.equal(state.madeVisible, true);
    assert.ok(state.scrollWidth <= state.innerWidth + 1, `320px overflow: ${state.scrollWidth} > ${state.innerWidth}`);
    assert.ok(state.gridScrollWidth <= state.gridClientWidth + 1, 'projects grid scrolls horizontally at 320px');

    for (const [index, card] of state.cards.entries()) {
        assert.ok(card.left >= state.containerLeft - 1 && card.right <= state.containerRight + 1, `320px card ${index + 1} escapes the container`);
        assert.ok(card.ctaHeight >= 44, `320px card ${index + 1} CTA is too short`);
        assert.ok(card.summaryHeight >= 44, `320px card ${index + 1} summary is too short`);
        assert.ok(card.blueprintNodes.every(node => node.left >= state.containerLeft - 1 && node.right <= state.containerRight + 1), `320px blueprint nodes escape their card ${index + 1}`);
        assert.ok(card.blueprintNodes.every(node => node.left >= card.blueprintPanel.left - 1 && node.right <= card.blueprintPanel.right + 1), `320px blueprint nodes escape their panel ${index + 1}`);
        for (let i = 1; i < card.blueprintNodes.length; i++) {
            assert.ok(card.blueprintNodes[i].top >= card.blueprintNodes[i - 1].bottom, `blueprint nodes should stack vertically in card ${index + 1}`);
        }
        if (index > 0) {
            assert.ok(card.top >= state.cards[index - 1].bottom, `320px card ${index + 1} overlaps card ${index}`);
        }
    }
});

test('browser: projects stack centered and fully readable on 768px tablets', { skip: skipReason }, async () => {
    for (const [width, height] of [[768, 1024], [1023, 900]]) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/`);
        const state = await browser.evaluate(readProjects);
        const containerCenter = (state.containerLeft + state.containerRight) / 2;

        assert.equal(state.display, 'grid', `${width}px should use stacked cards`);
        assert.equal(state.overflowX, 'visible', `${width}px projects should not scroll horizontally`);
        assert.equal(state.cards.length, 3);
        assert.equal(state.madeVisible, true, `${width}px all project content should be visible`);
        assert.ok(state.scrollWidth <= state.innerWidth + 1, `${width}px page overflow: ${state.scrollWidth} > ${state.innerWidth}`);
        assert.ok(state.gridScrollWidth <= state.gridClientWidth + 1, `${width}px projects grid should not scroll horizontally`);

        state.cards.forEach((card, index) => {
            assert.ok(card.left >= state.containerLeft - 1 && card.right <= state.containerRight + 1, `${width}px card ${index + 1} escapes the container`);
            assert.ok(card.width <= 42 * 16 + 1, `${width}px card ${index + 1} should cap at a comfortable reading width`);
            assert.ok(Math.abs((card.left + card.right) / 2 - containerCenter) <= 2, `${width}px card ${index + 1} should be centered`);
            assert.equal(card.rotate, 'none', `${width}px card ${index + 1} should not be rotated`);
            assert.equal(card.marginInlineStart, 0, `${width}px card ${index + 1} should not overlap the previous card`);
            assert.equal(card.mediaPosition, 'relative', `${width}px card ${index + 1} media should stay in flow`);
            assert.equal(card.bodyPosition, 'relative', `${width}px card ${index + 1} body should stay in flow`);
            assert.ok(card.ctaHeight >= 44, `${width}px card ${index + 1} CTA is too short`);
            assert.ok(card.summaryHeight >= 44, `${width}px card ${index + 1} summary is too short`);
            assert.ok(card.ctaWidth >= card.bodyInnerWidth - 2, `${width}px card ${index + 1} CTA should span the body width`);
            assert.ok(card.blueprintNodes.every(node => node.left >= card.blueprintPanel.left - 1 && node.right <= card.blueprintPanel.right + 1), `${width}px blueprint nodes escape their panel ${index + 1}`);
            for (let i = 1; i < card.blueprintNodes.length; i++) {
                assert.ok(card.blueprintNodes[i].top >= card.blueprintNodes[i - 1].bottom, `${width}px blueprint nodes should stack vertically in card ${index + 1}`);
            }
            if (index > 0) {
                assert.ok(card.top >= state.cards[index - 1].bottom, `${width}px card ${index + 1} overlaps card ${index}`);
            }
        });
    }
});

test('browser: desktop keeps the layered fanned deck with slightly larger cards and no square grids', { skip: skipReason }, async () => {
    for (const [width, height, minBasis, maxBasis] of [
        [1024, 900, 338, 358],
        [1280, 900, 425, 445],
        [1440, 900, 456, 472],
        [1920, 1000, 456, 472],
        [2560, 1100, 456, 472]
    ]) {
        await browser.setViewport(width, height);
        await browser.navigate(`${url}/?work=${width}`);
        await browser.evaluate(`(() => {
            document.documentElement.style.scrollBehavior = 'auto';
            document.querySelector('#work').scrollIntoView({ block: 'center' });
        })()`);
        let settled = false;
        for (let attempt = 0; attempt < 60 && !settled; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 100));
            settled = await browser.evaluate(`(() => {
                const cards = [...document.querySelectorAll('#work .project-card')];
                return cards.every(card => {
                    const style = getComputedStyle(card);
                    if (!card.classList.contains('is-revealed') || Number.parseFloat(style.opacity) < 0.99) return false;
                    const m = new DOMMatrixReadOnly(style.transform === 'none' ? 'matrix(1,0,0,1,0,0)' : style.transform);
                    return Math.abs(m.a - 1) < 0.001 && Math.abs(m.d - 1) < 0.001 && Math.abs(m.e) < 0.5 && Math.abs(m.f) < 0.5;
                });
            })()`);
        }
        assert.ok(settled, `${width}px project cards should finish their reveal transition`);
        const state = await browser.evaluate(readProjects);

        assert.equal(state.display, 'flex', `${width}px should restore the horizontal fanned deck`);
        assert.equal(state.overflowX, 'auto', `${width}px should allow horizontal deck scrolling when needed`);
        assert.equal(state.footnotePresent, false, `${width}px GitHub footnote should stay removed`);
        assert.equal(state.cards.length, 3);
        assert.ok(state.scrollWidth <= state.docClientWidth + 1, `${width}px page should not overflow horizontally: ${state.scrollWidth} > ${state.docClientWidth}`);

        state.cards.forEach((card, index) => {
            assert.ok(card.layoutWidth >= minBasis && card.layoutWidth <= maxBasis, `${width}px card ${index + 1} should be slightly larger than before but bounded (got ${card.layoutWidth})`);
            assert.notEqual(card.rotate, 'none', `${width}px card ${index + 1} fanned rotation should remain`);
            assert.notEqual(card.rotate, '0deg', `${width}px card ${index + 1} should be tilted at rest`);
            assert.equal(card.marginInlineStart, index === 0 ? 0 : -56, `${width}px card ${index + 1} should overlap like the original deck`);
            assert.ok(!card.mediaBackgroundImage.includes('linear-gradient'), `${width}px card ${index + 1} media should not have square grid gradients`);
            assert.notEqual(card.mediaBackgroundSize, '24px 24px', `${width}px card ${index + 1} should not tile a 24px grid`);
            assert.notEqual(card.mediaBackgroundSize, '20px 20px', `${width}px card ${index + 1} should not tile a 20px grid`);
            if (state.hoverHover) {
                assert.equal(card.mediaPosition, 'absolute', `${width}px desktop interactive media should retain its overlay treatment`);
                assert.equal(card.bodyPosition, 'absolute', `${width}px desktop interactive body should retain its overlay treatment`);
            }
        });

        if (state.hoverHover) {
            const target = await browser.evaluate(`(() => {
                const card = document.querySelectorAll('#work .project-card')[1];
                const r = card.getBoundingClientRect();
                return { x: Math.round(r.left + r.width * 0.45), y: Math.round(r.top + r.height * 0.35) };
            })()`);
            await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: target.x, y: target.y });
            await new Promise(resolve => setTimeout(resolve, 800));
            const hovered = await browser.evaluate(`(() => {
                const card = document.querySelectorAll('#work .project-card')[1];
                const overview = card.querySelector('.project-overview');
                return {
                    zIndex: getComputedStyle(card).zIndex,
                    rotate: getComputedStyle(card).rotate,
                    overviewOpacity: Number.parseFloat(getComputedStyle(overview).opacity)
                };
            })()`);
            await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });

            assert.equal(hovered.zIndex, '10', `${width}px hovered card should lift above its neighbours`);
            assert.ok(hovered.rotate === '0deg' || hovered.rotate === 'none', `${width}px hovered card should straighten on hover`);
            assert.ok(hovered.overviewOpacity > 0.99, `${width}px hovered card should reveal its details on hover`);
        }
    }
});
