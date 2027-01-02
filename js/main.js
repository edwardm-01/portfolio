document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.classList.add('js');

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    // Footer current year
    const currentYear = document.getElementById('currentYear');
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    // Safe localStorage helpers for theme persistence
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

    // Theme toggle (initial data-theme is set early by /js/theme-init.js)
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = themeToggle ? themeToggle.querySelector('i') : null;
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        if (metaTheme) {
            metaTheme.setAttribute('content', theme === 'dark' ? '#1A120D' : '#FFF8EF');
        }
        if (themeToggle) {
            themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        }
        if (themeIcon) {
            themeIcon.classList.toggle('fa-sun', theme === 'dark');
            themeIcon.classList.toggle('fa-moon', theme !== 'dark');
        }
    }

    if (themeToggle) {
        const initialTheme = readStoredTheme() === 'dark' || document.documentElement.getAttribute('data-theme') === 'dark'
            ? 'dark'
            : 'light';
        applyTheme(initialTheme);

        themeToggle.addEventListener('click', function () {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(nextTheme);
            storeTheme(nextTheme);
        });
    }

    const navbar = document.querySelector('.navbar');

    // Mobile menu toggle (paired with animated 3-line hamburger & drawer)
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

        const onDesktopNavChange = function (event) {
            if (event.matches && mobileToggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
            }
        };
        if (desktopNav.addEventListener) desktopNav.addEventListener('change', onDesktopNavChange);
        else if (desktopNav.addListener) desktopNav.addListener(onDesktopNavChange);
    }

    // Unified rAF-throttled scroll handler: navbar state, scroll progress & active section
    const scrollProgress = document.querySelector('.scroll-progress');
    const navItems = [...document.querySelectorAll('.nav-links .nav-link')];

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
        navItems.forEach(link => {
            if (link === activeLink) {
                link.setAttribute('aria-current', link === currentPageLink ? 'page' : 'location');
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    function updateOnScroll() {
        const scrollY = window.scrollY;
        if (navbar) {
            navbar.classList.toggle('scrolled', scrollY > 8);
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

    // Stage 4: hero rotating word (accessible, reduced-motion safe)
    const heroRotator = document.querySelector('.hero-rotator');
    if (heroRotator) {
        const words = (heroRotator.dataset.rotate || '').split(',').map(s => s.trim()).filter(Boolean);
        let rotatorIndex = 0;
        let rotatorTimer = null;
        const setWord = (index, animate) => {
            if (!words.length) return;
            rotatorIndex = index % words.length;
            if (!animate || prefersReducedMotion) {
                heroRotator.classList.remove('is-swapping');
                heroRotator.textContent = words[rotatorIndex];
                return;
            }
            heroRotator.classList.add('is-swapping');
            window.setTimeout(() => {
                heroRotator.textContent = words[rotatorIndex];
                heroRotator.classList.remove('is-swapping');
            }, 220);
        };
        const stopRotator = () => { if (rotatorTimer) { window.clearInterval(rotatorTimer); rotatorTimer = null; } };
        const startRotator = () => {
            stopRotator();
            if (prefersReducedMotion || words.length < 2) return;
            rotatorTimer = window.setInterval(() => setWord(rotatorIndex + 1, true), 2400);
        };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stopRotator(); else startRotator();
        });
        // initial
        setWord(0, false);
        startRotator();
        // update on reduced-motion change
        const onMotionChange = (event) => {
            prefersReducedMotion = event.matches;
            if (prefersReducedMotion) { stopRotator(); setWord(0, false); }
            else { startRotator(); }
        };
        if (reducedMotionQuery.addEventListener) reducedMotionQuery.addEventListener('change', onMotionChange);
        else if (reducedMotionQuery.addListener) reducedMotionQuery.addListener(onMotionChange);
    }

    if (!heroRotator) {
        const syncMotionPreference = (event) => { prefersReducedMotion = event.matches; };
        if (reducedMotionQuery.addEventListener) reducedMotionQuery.addEventListener('change', syncMotionPreference);
        else if (reducedMotionQuery.addListener) reducedMotionQuery.addListener(syncMotionPreference);
    }

    // Services split (desktop tabs + detail panel, mobile accordion)
    let activateServiceById = null;
    const servicesSplit = document.querySelector('[data-services]');
    if (servicesSplit) {
        const tabs = [...servicesSplit.querySelectorAll('.service-tab[role="tab"]')];
        const panels = [...servicesSplit.querySelectorAll('.service-panel[role="tabpanel"]')];
        const mobileMq = window.matchMedia('(max-width: 1023px)');

        function setActiveService(targetId, options = {}) {
            const { focusTab = false, updateHash = false } = options;
            const safeId = panels.some(p => p.id === targetId) ? targetId : (panels[0] && panels[0].id);
            if (!safeId) return;

            tabs.forEach((tab) => {
                const active = tab.dataset.serviceTarget === safeId;
                tab.classList.toggle('is-active', active);
                tab.setAttribute('aria-selected', active ? 'true' : 'false');
                tab.setAttribute('tabindex', active ? '0' : '-1');
                tab.setAttribute('aria-expanded', active ? 'true' : 'false');
                const item = tab.closest('[data-service-item]');
                if (item) item.classList.toggle('is-active', active);
                if (active && focusTab) tab.focus();
            });

            panels.forEach(panel => {
                const active = panel.id === safeId;
                panel.classList.toggle('is-active', active);
                panel.hidden = !active;
                panel.setAttribute('aria-hidden', active ? 'false' : 'true');
            });

            if (updateHash) {
                history.replaceState(null, '', '#' + safeId);
            }
        }

        activateServiceById = (targetId) => setActiveService(targetId);

        function syncFromHash() {
            const id = window.location.hash.replace('#', '');
            const match = panels.find(p => p.id === id);
            if (match) {
                setActiveService(match.id);
                return;
            }
            const hasVisibleActivePanel = panels.some(p => p.classList.contains('is-active') && !p.hidden);
            if (!hasVisibleActivePanel) {
                setActiveService(panels[0] ? panels[0].id : '');
            }
        }

        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => {
                setActiveService(tab.dataset.serviceTarget);
            });

            tab.addEventListener('keydown', (event) => {
                const { key } = event;
                if (mobileMq.matches) {
                    // Accordion: Enter/Space selects, arrow keys move focus between headers
                    if (key === 'Enter' || key === ' ') {
                        event.preventDefault();
                        setActiveService(tab.dataset.serviceTarget, { focusTab: true });
                    }
                    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
                        event.preventDefault();
                        let next = index;
                        if (key === 'ArrowDown') next = (index + 1) % tabs.length;
                        if (key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
                        if (key === 'Home') next = 0;
                        if (key === 'End') next = tabs.length - 1;
                        tabs[next].focus();
                    }
                    return;
                }
                if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) return;
                if (key === 'Enter' || key === ' ') {
                    event.preventDefault();
                    setActiveService(tab.dataset.serviceTarget, { focusTab: true });
                    return;
                }
                event.preventDefault();
                let next = index;
                if (key === 'ArrowDown') next = (index + 1) % tabs.length;
                if (key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
                if (key === 'Home') next = 0;
                if (key === 'End') next = tabs.length - 1;
                setActiveService(tabs[next].dataset.serviceTarget, { focusTab: true });
            });
        });

        window.addEventListener('hashchange', syncFromHash);
        const onMqChange = () => {
            const current = tabs.find(t => t.classList.contains('is-active')) || tabs[0];
            setActiveService(current ? current.dataset.serviceTarget : (panels[0] && panels[0].id));
        };
        if (mobileMq.addEventListener) mobileMq.addEventListener('change', onMqChange);
        else if (mobileMq.addListener) mobileMq.addListener(onMqChange);

        syncFromHash();
    }

    // Smooth scroll for same-page anchor links (integrates with service panels)
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (event) {
            const targetSelector = this.getAttribute('href');
            if (!targetSelector || targetSelector === '#') return;

            let target = null;
            try {
                target = document.querySelector(targetSelector);
            } catch (error) {
                return;
            }
            if (!target) return;

            event.preventDefault();

            const isServicePanel = target.classList.contains('service-panel');
            if (isServicePanel && activateServiceById) {
                activateServiceById(target.id);
            }

            const navOffset = navbar ? navbar.offsetHeight + 16 : 0;
            const targetTop = target.getBoundingClientRect().top + window.scrollY - navOffset;

            if (isServicePanel) {
                target.focus({ preventScroll: true });
            }

            history.pushState(null, '', targetSelector);
            window.scrollTo({
                top: Math.max(0, targetTop),
                behavior: prefersReducedMotion ? 'auto' : 'smooth'
            });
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

    // Business challenge diagnostic -> recommended service mapping (4 challenge cards)
    const CHALLENGE_SERVICES = [
        { href: '#service-websites', name: 'Business Websites & Online Presence' },
        { href: '#service-software', name: 'Custom Business Software' },
        { href: '#service-support', name: 'IT Support & Infrastructure' },
        { href: '#service-consulting', name: 'Digital Transformation & Technical Consulting' }
    ];
    const challengeSelects = [...document.querySelectorAll('.business-problem-select')];
    const challengePanel = document.getElementById('challenge-recommendation');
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

        if (!challengePanel || !challengeResult) return;
        challengePanel.classList.toggle('is-active', challengeSelection !== null);
        if (challengeSelection === null) {
            challengeResult.hidden = true;
            return;
        }
        const service = CHALLENGE_SERVICES[challengeSelection];
        if (!service) return;
        if (challengeName) challengeName.textContent = service.name;
        if (challengeLink) challengeLink.setAttribute('href', service.href);
        challengeResult.hidden = false;
    }

    challengeSelects.forEach((button, index) => {
        button.addEventListener('click', () => setChallengeSelection(index));
    });
});
