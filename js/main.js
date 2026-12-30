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
    let arcFocusIndex = 1;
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
            navbar.classList.toggle('scrolled', scrollY > 24);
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

    const profileSwing = document.querySelector('[data-profile-swing]');
    if (profileSwing) {
        const maxAngle = Math.PI / 6;
        const maxLift = 90;
        const gravity = 9.81 / 0.58;
        const angularDamping = 1.15;
        const liftStiffness = 140;
        const liftDamping = 22;
        let angle = 0;
        let angularVelocity = 0;
        let lift = 0;
        let liftVelocity = 0;
        let activePointer = null;
        let animationFrame = null;
        let boundsFrame = null;
        let lastFrameTime = 0;
        let bounds = { min: -maxAngle, max: maxAngle };
        let dragStart = null;

        function restoreStyleProperty(property, value) {
            if (value) {
                profileSwing.style.setProperty(property, value);
            } else {
                profileSwing.style.removeProperty(property);
            }
        }

        function measureBounds() {
            const savedAngle = profileSwing.style.getPropertyValue('--swing-angle');
            const savedLift = profileSwing.style.getPropertyValue('--swing-lift');
            profileSwing.style.setProperty('--swing-angle', '0rad');
            profileSwing.style.setProperty('--swing-lift', '0px');
            const rect = profileSwing.getBoundingClientRect();
            const width = profileSwing.offsetWidth;
            const height = profileSwing.offsetHeight;
            restoreStyleProperty('--swing-angle', savedAngle);
            restoreStyleProperty('--swing-lift', savedLift);

            const pivotX = rect.left + width / 2;
            const corners = [
                [-width / 2, 0],
                [width / 2, 0],
                [-width / 2, height],
                [width / 2, height]
            ];
            const edgePadding = 8;
            const step = 0.005;

            function getLimit(direction) {
                let limit = 0;
                for (let magnitude = step; magnitude <= maxAngle; magnitude += step) {
                    const candidate = direction * magnitude;
                    const cosine = Math.cos(candidate);
                    const sine = Math.sin(candidate);
                    const staysOnScreen = corners.every(([x, y]) => {
                        const transformedX = pivotX + x * cosine - y * sine;
                        return transformedX >= edgePadding && transformedX <= window.innerWidth - edgePadding;
                    });
                    if (!staysOnScreen) break;
                    limit = magnitude;
                }
                return limit;
            }

            bounds = {
                min: -getLimit(-1),
                max: getLimit(1)
            };
            angle = Math.max(bounds.min, Math.min(bounds.max, angle));
            renderSwing();
        }

        function renderSwing() {
            profileSwing.style.setProperty('--swing-angle', `${angle}rad`);
            profileSwing.style.setProperty('--swing-lift', `${lift}px`);
        }

        function scheduleSwing() {
            if (animationFrame === null) {
                lastFrameTime = 0;
                animationFrame = window.requestAnimationFrame(animateSwing);
            }
        }

        function animateSwing(timestamp) {
            animationFrame = null;
            if (activePointer !== null) return;

            const deltaTime = lastFrameTime
                ? Math.min((timestamp - lastFrameTime) / 1000, 0.032)
                : 1 / 60;
            lastFrameTime = timestamp;

            angularVelocity += (-gravity * Math.sin(angle) - angularDamping * angularVelocity) * deltaTime;
            angle += angularVelocity * deltaTime;
            if (angle < bounds.min || angle > bounds.max) {
                angle = Math.max(bounds.min, Math.min(bounds.max, angle));
                angularVelocity *= -0.2;
            }

            liftVelocity += (-liftStiffness * lift - liftDamping * liftVelocity) * deltaTime;
            lift += liftVelocity * deltaTime;
            if (lift < 0) {
                lift = 0;
                liftVelocity = Math.max(0, liftVelocity);
            }

            if (Math.abs(angle) < 0.0015 && Math.abs(angularVelocity) < 0.01 &&
                lift < 0.1 && Math.abs(liftVelocity) < 0.5) {
                angle = 0;
                angularVelocity = 0;
                lift = 0;
                liftVelocity = 0;
                renderSwing();
                return;
            }

            renderSwing();
            animationFrame = window.requestAnimationFrame(animateSwing);
        }

        function finishDrag(event) {
            if (activePointer !== event.pointerId) return;
            activePointer = null;
            profileSwing.classList.remove('is-dragging');

            if (profileSwing.hasPointerCapture(event.pointerId)) {
                profileSwing.releasePointerCapture(event.pointerId);
            }

            if (prefersReducedMotion) {
                angle = 0;
                angularVelocity = 0;
                lift = 0;
                liftVelocity = 0;
                renderSwing();
                return;
            }

            if (lift > 8 && Math.abs(angularVelocity) < 0.35) {
                angularVelocity = 0.8;
            }
            scheduleSwing();
        }

        const profileFlipper = profileSwing.querySelector('[data-profile-flipper]');
        if (profileFlipper) {
            const front = profileFlipper.querySelector('.profile-card-front');
            const back = profileFlipper.querySelector('.profile-card-back');
            const showBackButton = profileFlipper.querySelector('[data-profile-flip="back"]');
            const showFrontButton = profileFlipper.querySelector('[data-profile-flip="front"]');

            if (front && back && showBackButton && showFrontButton) {
                function setCardFlipped(isFlipped) {
                    profileFlipper.classList.toggle('is-flipped', isFlipped);
                    front.setAttribute('aria-hidden', String(isFlipped));
                    front.inert = isFlipped;
                    back.setAttribute('aria-hidden', String(!isFlipped));
                    back.inert = !isFlipped;
                }

                showBackButton.addEventListener('click', () => {
                    setCardFlipped(true);
                    showFrontButton.focus();
                });

                showFrontButton.addEventListener('click', () => {
                    setCardFlipped(false);
                    showBackButton.focus();
                });
            }
        }

        profileSwing.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            if (event.target.closest('button')) return;
            if (event.pointerType === 'touch' && !event.target.closest('.profile-grip')) return;
            if (animationFrame !== null) {
                window.cancelAnimationFrame(animationFrame);
                animationFrame = null;
            }
            measureBounds();
            activePointer = event.pointerId;
            dragStart = {
                x: event.clientX,
                y: event.clientY,
                angle,
                lift,
                lastAngle: angle,
                lastLift: lift,
                lastTime: event.timeStamp
            };
            angularVelocity = 0;
            liftVelocity = 0;
            profileSwing.classList.add('is-dragging');
            profileSwing.setPointerCapture(event.pointerId);
            event.preventDefault();
        });

        profileSwing.addEventListener('pointermove', event => {
            if (activePointer !== event.pointerId || !dragStart) return;
            const deltaTime = Math.max((event.timeStamp - dragStart.lastTime) / 1000, 1 / 120);
            const leverArm = Math.max(160, profileSwing.offsetHeight * 0.58);
            const nextAngle = Math.max(
                bounds.min,
                Math.min(bounds.max, dragStart.angle - (event.clientX - dragStart.x) / leverArm)
            );
            const nextLift = Math.max(0, Math.min(maxLift, dragStart.lift + dragStart.y - event.clientY));
            angularVelocity = Math.max(-5, Math.min(5, (nextAngle - dragStart.lastAngle) / deltaTime));
            liftVelocity = Math.max(-500, Math.min(500, (nextLift - dragStart.lastLift) / deltaTime));
            angle = nextAngle;
            lift = nextLift;
            dragStart.lastAngle = angle;
            dragStart.lastLift = lift;
            dragStart.lastTime = event.timeStamp;
            renderSwing();
        });

        profileSwing.addEventListener('pointerup', finishDrag);
        profileSwing.addEventListener('pointercancel', finishDrag);
        profileSwing.addEventListener('lostpointercapture', finishDrag);
        profileSwing.addEventListener('dragstart', event => event.preventDefault());

        profileSwing.addEventListener('keydown', event => {
            if (event.target.closest('button')) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const direction = event.key === 'ArrowLeft' ? 1 : -1;
            angle = Math.max(bounds.min, Math.min(bounds.max, angle + direction * 0.08));
            renderSwing();
            if (prefersReducedMotion) return;
            angularVelocity = direction * 1.4;
            scheduleSwing();
        });

        window.addEventListener('resize', () => {
            if (boundsFrame !== null) return;
            boundsFrame = window.requestAnimationFrame(() => {
                boundsFrame = null;
                measureBounds();
            });
        }, { passive: true });
        measureBounds();
    }

    function handleReducedMotionChange(event) {
        prefersReducedMotion = event.matches;
        if (servicesArc) {
            servicesArc.classList.toggle('is-instant', prefersReducedMotion);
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
