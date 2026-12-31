document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.classList.add('js');

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    const arcApi = window.ServicesArc || {};

    const servicesArc = document.querySelector('.services-arc');
    const arcStage = servicesArc ? servicesArc.querySelector('.services-arc-stage') : null;
    const arcCards = servicesArc ? [...servicesArc.querySelectorAll('.service-card')] : [];
    const servicesArcStatus = servicesArc ? servicesArc.querySelector('.services-arc-status') : null;
    const arcGuide = servicesArc ? servicesArc.querySelector('.services-arc-guide') : null;
    let arcGuidePath = arcGuide ? arcGuide.querySelector('path') : null;
    if (arcGuide && !arcGuidePath) {
        arcGuidePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arcGuide.appendChild(arcGuidePath);
    }
    const arcMedia = window.matchMedia('(min-width: 900px)');
    const arcCardTitles = arcCards.map(card => {
        const heading = card.querySelector('h3');
        return heading ? heading.textContent.trim() : card.id;
    });
    let arcFocusIndex = Math.floor((arcCards.length - 1) / 2);
    let arcFrame = null;
    let arcLastLayout = null;
    let arcLastGeometry = null;
    let arcHasRendered = false;
    let arcLastAnnouncedFocus = null;

    function getLayoutDocumentTop(element) {
        let top = 0;
        let node = element;
        while (node) {
            top += node.offsetTop;
            node = node.offsetParent;
        }
        return top;
    }

    function clearArcState() {
        arcCards.forEach(card => {
            ['--arc-x', '--arc-y', '--arc-rot', '--arc-z'].forEach(prop => card.style.removeProperty(prop));
            card.classList.remove('is-active');
            card.removeAttribute('aria-current');
        });
        if (arcStage) arcStage.style.removeProperty('height');
        if (arcGuide) arcGuide.removeAttribute('viewBox');
        if (arcGuidePath) arcGuidePath.setAttribute('d', '');
        if (servicesArcStatus) servicesArcStatus.textContent = '';
        arcLastLayout = null;
        arcLastGeometry = null;
    }

    function renderServicesArc() {
        if (!servicesArc || !arcStage || !arcCards.length) return;
        if (!arcApi.computeArcLayout || !arcApi.solveArcGeometry || !arcApi.buildGuidePath) return;

        if (!arcMedia.matches) {
            clearArcState();
            return;
        }

        // Layout reads: gather every measurement before any style write.
        const stageWidth = arcStage.clientWidth;
        const cardWidths = arcCards.map(card => card.offsetWidth);
        const cardHeights = arcCards.map(card => card.offsetHeight);
        const cardWidth = Math.max(...cardWidths);
        const cardHeight = Math.max(...cardHeights);

        const geometry = arcApi.solveArcGeometry({
            count: arcCards.length,
            stageWidth,
            cardWidth,
            cardHeight
        });
        const layout = arcApi.computeArcLayout(arcCards.length, {
            radius: geometry.radius,
            stepDeg: geometry.stepDeg,
            glideFactor: geometry.glideFactor,
            rotationFactor: geometry.rotationFactor,
            focusIndex: arcFocusIndex
        });
        const stageHeight = Math.ceil(geometry.bounds.maxY + 20);
        const guidePath = arcApi.buildGuidePath({
            stageWidth,
            cardHeight,
            radius: geometry.radius,
            stepDeg: geometry.stepDeg,
            glideFactor: geometry.glideFactor,
            focusIndex: arcFocusIndex,
            count: arcCards.length,
            offsetY: geometry.offsetY
        });
        const statusText = `Focused service: ${arcCardTitles[arcFocusIndex]}`;

        // Writes.
        arcCards.forEach((card, index) => {
            const slot = layout[index];
            card.style.setProperty('--arc-x', `${slot.x.toFixed(2)}px`);
            card.style.setProperty('--arc-y', `${(slot.y + geometry.offsetY).toFixed(2)}px`);
            card.style.setProperty('--arc-rot', `${slot.rotation.toFixed(2)}deg`);
            card.style.setProperty('--arc-z', String(10 - Math.abs(index - arcFocusIndex)));
            card.classList.toggle('is-active', index === arcFocusIndex);
            if (index === arcFocusIndex) {
                card.setAttribute('aria-current', 'true');
            } else {
                card.removeAttribute('aria-current');
            }
        });
        arcStage.style.height = `${stageHeight}px`;
        if (arcGuide) {
            arcGuide.setAttribute('viewBox', `0 0 ${stageWidth} ${stageHeight}`);
        }
        if (arcGuidePath) {
            arcGuidePath.setAttribute('d', guidePath);
        }
        if (servicesArcStatus && arcHasRendered && arcFocusIndex !== arcLastAnnouncedFocus
            && servicesArcStatus.textContent !== statusText) {
            servicesArcStatus.textContent = statusText;
        }
        arcLastAnnouncedFocus = arcFocusIndex;
        arcHasRendered = true;
        arcLastLayout = layout;
        arcLastGeometry = geometry;
    }

    function scheduleServicesArcRender() {
        if (arcFrame !== null) return;
        arcFrame = window.requestAnimationFrame(() => {
            arcFrame = null;
            renderServicesArc();
        });
    }

    function setServicesArcFocus(index) {
        if (!arcCards.length) return;
        arcFocusIndex = ((index % arcCards.length) + arcCards.length) % arcCards.length;
        renderServicesArc();
    }

    function moveServicesArcFocus(delta) {
        if (!arcCards.length) return;
        const nextIndex = ((arcFocusIndex + delta) % arcCards.length + arcCards.length) % arcCards.length;
        setServicesArcFocus(nextIndex);
        arcCards[nextIndex].focus({ preventScroll: true });
    }
    const currentYear = document.getElementById('currentYear');
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    // Safe localStorage helpers
    function readStoredTheme() {
        try {
            return localStorage.getItem('theme');
        } catch (error) {
            return null;
        }
    }

    function storeTheme(theme) {
        try {
            localStorage.setItem('theme', theme);
        } catch (error) {
            // Storage unavailable in restricted browsing contexts.
        }
    }

    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = themeToggle ? themeToggle.querySelector('i') : null;
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        if (metaTheme) {
            metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#ffffff');
        }
        if (themeToggle) {
            themeToggle.setAttribute(
                'aria-label',
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            );
        }
        if (themeIcon) {
            themeIcon.classList.toggle('fa-sun', theme === 'dark');
            themeIcon.classList.toggle('fa-moon', theme !== 'dark');
        }
    }

    applyTheme(readStoredTheme() === 'dark' ? 'dark' : 'light');

    if (themeToggle) {
        themeToggle.addEventListener('click', function () {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(newTheme);
            storeTheme(newTheme);
        });
    }

    // Mobile menu toggle (paired with animated CSS 3-line hamburger & drawer)
    const mobileToggle = document.getElementById('mobileToggle');
    const navLinks = document.getElementById('navLinks');

    if (mobileToggle && navLinks) {
        const desktopNav = window.matchMedia('(min-width: 1024px)');

        function setMenuOpen(isOpen) {
            navLinks.classList.toggle('active', isOpen);
            mobileToggle.setAttribute('aria-expanded', String(isOpen));
            mobileToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
        }

        mobileToggle.addEventListener('click', function () {
            setMenuOpen(mobileToggle.getAttribute('aria-expanded') !== 'true');
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => setMenuOpen(false));
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && mobileToggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
                mobileToggle.focus();
            }
        });

        desktopNav.addEventListener('change', function (event) {
            if (event.matches && mobileToggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
            }
        });
    }

    // Unified rAF-throttled scroll handler: navbar state + active section
    const navbar = document.querySelector('.navbar');
    const scrollProgress = document.querySelector('.scroll-progress');
    const navItems = [...document.querySelectorAll('.nav-links .nav-link')];
    const bottomNavLinks = [...document.querySelectorAll('.mobile-bottom-nav .bottom-nav-link')];

    function normalizePath(path) {
        return path.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
    }

    const currentPath = normalizePath(window.location.pathname);
    const currentPageLink = navItems.find(link => {
        const href = link.getAttribute('href');
        if (!href) return false;
        try {
            const url = new URL(href, window.location.href);
            return !url.hash && normalizePath(url.pathname) === currentPath;
        } catch (error) {
            return false;
        }
    });

    const navSections = navItems.map(link => {
        const href = link.getAttribute('href');
        let section = null;

        if (href === '/' && currentPath === '/') {
            section = document.querySelector('.hero');
        } else if (href && href.startsWith('#')) {
            section = document.getElementById(href.slice(1));
        }

        return section ? { link, section } : null;
    }).filter(Boolean);

    function setActiveNavLink(activeLink) {
        const activeHref = activeLink ? activeLink.getAttribute('href') : null;
        const activeValue = activeLink === currentPageLink ? 'page' : 'location';
        navItems.forEach(link => {
            if (link === activeLink) {
                link.setAttribute('aria-current', activeValue);
            } else {
                link.removeAttribute('aria-current');
            }
        });
        bottomNavLinks.forEach(link => {
            if (activeHref && link.getAttribute('href') === activeHref) {
                link.setAttribute('aria-current', activeValue);
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    function updateOnScroll() {
        const scrollY = window.scrollY;
        if (navbar) {
            navbar.classList.toggle('scrolled', scrollY > 24);
        }

        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
        if (scrollProgress) {
            scrollProgress.style.setProperty('--scroll-progress', progress.toFixed(4));
        }

        if (!navSections.length) {
            if (currentPageLink) setActiveNavLink(currentPageLink);
            return;
        }

        const navOffset = navbar ? navbar.offsetHeight + 24 : 24;
        const activationPoint = scrollY + navOffset;
        let currentSection = navSections[0];

        navSections.forEach(item => {
            if (item.section.offsetTop <= activationPoint) {
                currentSection = item;
            }
        });

        if (scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
            currentSection = navSections[navSections.length - 1];
        }

        setActiveNavLink(currentSection.link);
    }

    let scrollFrame = null;
    function scheduleScrollUpdate() {
        if (scrollFrame !== null) return;
        scrollFrame = window.requestAnimationFrame(() => {
            scrollFrame = null;
            updateOnScroll();
        });
    }

    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', scheduleScrollUpdate, { passive: true });
    window.addEventListener('hashchange', scheduleScrollUpdate);
    updateOnScroll();

    // Smooth scroll for same-page anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (event) {
            const targetSelector = this.getAttribute('href');
            if (!targetSelector || targetSelector === '#') return;

            const target = document.querySelector(targetSelector);
            if (!target) return;

            const isServiceCard = target.id.startsWith('service-') && arcCards.includes(target);
            if (isServiceCard) {
                const cardIndex = arcCards.indexOf(target);
                setServicesArcFocus(cardIndex);
            }

            event.preventDefault();
            const navOffset = navbar ? navbar.offsetHeight + 12 : 0;
            let targetTop = target.getBoundingClientRect().top + window.scrollY - navOffset;

            if (isServiceCard && arcMedia.matches && arcLastGeometry && arcLastLayout && arcApi.getArcCardBounds) {
                const cardIndex = arcCards.indexOf(target);
                const slot = arcLastLayout[cardIndex];
                const bounds = arcApi.getArcCardBounds(
                    { ...slot, y: slot.y + arcLastGeometry.offsetY },
                    {
                        cardWidth: target.offsetWidth,
                        cardHeight: target.offsetHeight,
                        rotation: 0,
                        state: 'active'
                    }
                );
                const stageTop = getLayoutDocumentTop(arcStage);
                targetTop = stageTop + bounds.top - navOffset;
            }

            if (isServiceCard) {
                target.focus({ preventScroll: true });
            }

            window.scrollTo({
                top: Math.max(0, targetTop),
                behavior: prefersReducedMotion ? 'auto' : 'smooth'
            });
            history.pushState(null, '', targetSelector);
        });
    });

    // Progressive one-shot scroll reveal via IntersectionObserver
    const revealTargets = [...document.querySelectorAll('[data-reveal]')];
    if (revealTargets.length && !prefersReducedMotion && 'IntersectionObserver' in window) {
        document.documentElement.classList.add('js-ready');

        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.01,
            rootMargin: '0px 0px -36px 0px'
        });

        revealTargets.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.92) {
                el.classList.add('is-revealed');
            } else {
                revealObserver.observe(el);
            }
        });
    } else {
        revealTargets.forEach(el => el.classList.add('is-revealed'));
    }

    // Smooth expandable case study <details> animation using Web Animations API
    if (!prefersReducedMotion && typeof Element.prototype.animate === 'function') {
        document.querySelectorAll('.case-study-details').forEach(details => {
            const summary = details.querySelector('summary');
            const panel = details.querySelector('.case-study-grid');
            if (!summary || !panel) return;

            let activeAnimation = null;

            summary.addEventListener('click', function (event) {
                event.preventDefault();

                if (activeAnimation) {
                    activeAnimation.cancel();
                    activeAnimation = null;
                }

                if (!details.open) {
                    details.open = true;
                    const styles = window.getComputedStyle(panel);
                    const endHeight = panel.scrollHeight;
                    activeAnimation = panel.animate(
                        [
                            { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 },
                            { height: `${endHeight}px`, paddingTop: styles.paddingTop, paddingBottom: styles.paddingBottom, opacity: 1 }
                        ],
                        { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                    );
                    activeAnimation.onfinish = () => { activeAnimation = null; };
                    activeAnimation.oncancel = () => { activeAnimation = null; };
                } else {
                    const styles = window.getComputedStyle(panel);
                    const startHeight = panel.scrollHeight;
                    activeAnimation = panel.animate(
                        [
                            { height: `${startHeight}px`, paddingTop: styles.paddingTop, paddingBottom: styles.paddingBottom, opacity: 1 },
                            { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }
                        ],
                        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
                    );
                    activeAnimation.onfinish = () => {
                        details.open = false;
                        activeAnimation = null;
                    };
                    activeAnimation.oncancel = () => { activeAnimation = null; };
                }
            });
        });
    }

    // About portrait lightbox
    const portraitLightbox = document.getElementById('portrait-lightbox');
    const portraitTrigger = document.querySelector('[data-portrait-open]');
    if (portraitLightbox && portraitTrigger && typeof portraitLightbox.showModal === 'function') {
        const portraitClose = portraitLightbox.querySelector('[data-portrait-close]');

        portraitTrigger.addEventListener('click', function (event) {
            event.preventDefault();
            if (portraitLightbox.open) return;
            portraitLightbox.showModal();
            document.documentElement.classList.add('portrait-lightbox-open');
            if (portraitClose) {
                portraitClose.focus({ preventScroll: true });
            }
        });

        if (portraitClose) {
            portraitClose.addEventListener('click', function () {
                portraitLightbox.close();
            });
        }

        portraitLightbox.addEventListener('click', function (event) {
            if (event.target === portraitLightbox) {
                portraitLightbox.close();
            }
        });

        portraitLightbox.addEventListener('close', function () {
            document.documentElement.classList.remove('portrait-lightbox-open');
            portraitTrigger.focus({ preventScroll: true });
        });
    }

    // Hero pointer spotlight
    const hero = document.querySelector('.hero');
    const heroSpotlight = document.querySelector('.hero-spotlight');
    const heroPointerFine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let heroPointerFrame = null;
    let heroPointerX = 0;
    let heroPointerY = 0;

    function clearHeroSpotlight() {
        if (heroPointerFrame !== null) {
            window.cancelAnimationFrame(heroPointerFrame);
            heroPointerFrame = null;
        }
        if (!hero) return;
        hero.classList.remove('has-pointer');
        hero.style.removeProperty('--hero-pointer-x');
        hero.style.removeProperty('--hero-pointer-y');
    }

    if (hero && heroSpotlight) {
        function renderHeroSpotlight() {
            heroPointerFrame = null;
            if (!heroPointerFine.matches || prefersReducedMotion) {
                clearHeroSpotlight();
                return;
            }
            const rect = hero.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const x = Math.min(100, Math.max(0, ((heroPointerX - rect.left) / rect.width) * 100));
            const y = Math.min(100, Math.max(0, ((heroPointerY - rect.top) / rect.height) * 100));
            hero.style.setProperty('--hero-pointer-x', `${x.toFixed(2)}%`);
            hero.style.setProperty('--hero-pointer-y', `${y.toFixed(2)}%`);
            hero.classList.add('has-pointer');
        }

        hero.addEventListener('pointermove', function (event) {
            if (!heroPointerFine.matches || prefersReducedMotion) return;
            heroPointerX = event.clientX;
            heroPointerY = event.clientY;
            if (heroPointerFrame === null) {
                heroPointerFrame = window.requestAnimationFrame(renderHeroSpotlight);
            }
        });

        hero.addEventListener('pointerleave', clearHeroSpotlight);
    }

    function handleReducedMotionChange(event) {
        prefersReducedMotion = event.matches;
        if (servicesArc) {
            servicesArc.classList.toggle('is-instant', prefersReducedMotion);
        }
        if (prefersReducedMotion) {
            clearHeroSpotlight();
        }
    }

    if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
        reducedMotionQuery.addListener(handleReducedMotionChange);
    }

    if (servicesArc) {
        servicesArc.classList.toggle('is-instant', prefersReducedMotion);

        const arcPrev = servicesArc.querySelector('[data-arc-step="prev"]');
        const arcNext = servicesArc.querySelector('[data-arc-step="next"]');

        if (arcPrev) {
            arcPrev.addEventListener('click', () => setServicesArcFocus(arcFocusIndex - 1));
        }
        if (arcNext) {
            arcNext.addEventListener('click', () => setServicesArcFocus(arcFocusIndex + 1));
        }

        arcCards.forEach((card, index) => {
            card.addEventListener('click', event => {
                if (event.target.closest('a, button')) return;
                setServicesArcFocus(index);
            });
        });

        servicesArc.addEventListener('keydown', event => {
            if (event.target.closest('a, button')) return;
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                moveServicesArcFocus(-1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                moveServicesArcFocus(1);
            } else if ((event.key === 'Enter' || event.key === ' ') && event.target.classList.contains('service-card')) {
                event.preventDefault();
                const index = arcCards.indexOf(event.target);
                if (index !== -1) setServicesArcFocus(index);
            }
        });

        window.addEventListener('resize', scheduleServicesArcRender, { passive: true });
        window.addEventListener('load', renderServicesArc, { once: true });
        if (typeof arcMedia.addEventListener === 'function') {
            arcMedia.addEventListener('change', scheduleServicesArcRender);
        }

        renderServicesArc();

        if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
            document.fonts.ready.then(scheduleServicesArcRender);
        }
        if ('ResizeObserver' in window) {
            const arcResizeObserver = new ResizeObserver(scheduleServicesArcRender);
            arcCards.forEach(card => arcResizeObserver.observe(card));
        }
    }

    const CHALLENGE_SERVICES = [
        { href: '#service-websites', name: 'Business Websites & Online Presence' },
        { href: '#service-software', name: 'Custom Business Software' },
        { href: '#service-support', name: 'IT Support & Infrastructure' },
        { href: '#service-consulting', name: 'Digital Transformation & Technical Consulting' }
    ];
    const challengeSelects = [...document.querySelectorAll('.business-problem-select')];
    const challengePanel = document.getElementById('challenge-recommendation');
    const challengePrompt = challengePanel ? challengePanel.querySelector('.challenge-prompt') : null;
    const challengeResult = challengePanel ? challengePanel.querySelector('.challenge-result') : null;
    const challengeName = document.getElementById('challenge-recommendation-name');
    const challengeLink = document.getElementById('challenge-recommendation-link');
    let challengeSelection = null;

    function setChallengeSelection(index) {
        if (!challengeSelects.length) return;
        let next = index;
        if (next !== null && (next < 0 || next >= challengeSelects.length)) next = null;
        if (next !== null && next === challengeSelection) next = null;
        challengeSelection = next;

        challengeSelects.forEach((button, buttonIndex) => {
            const selected = buttonIndex === challengeSelection;
            button.setAttribute('aria-pressed', selected ? 'true' : 'false');
            button.classList.toggle('is-selected', selected);
            const card = button.closest('.business-problem');
            if (card) card.classList.toggle('is-selected', selected);
        });

        if (!challengePanel || !challengePrompt || !challengeResult) return;
        challengePanel.classList.toggle('is-active', challengeSelection !== null);
        if (challengeSelection === null) {
            challengePrompt.hidden = false;
            challengeResult.hidden = true;
            return;
        }
        const service = CHALLENGE_SERVICES[challengeSelection];
        if (!service) return;
        if (challengeName) challengeName.textContent = service.name;
        if (challengeLink) challengeLink.setAttribute('href', service.href);
        challengePrompt.hidden = true;
        challengeResult.hidden = false;
    }

    challengeSelects.forEach((button, index) => {
        button.addEventListener('click', () => setChallengeSelection(index));
    });
});
