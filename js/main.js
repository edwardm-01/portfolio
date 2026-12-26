document.addEventListener('DOMContentLoaded', function() {
    const currentYear = document.getElementById('currentYear');
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = themeToggle ? themeToggle.querySelector('i') : null;

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        updateThemeIcon(theme);
    }

    function updateThemeIcon(theme) {
        if (themeIcon) {
            if (theme === 'dark') {
                themeIcon.classList.remove('fa-moon');
                themeIcon.classList.add('fa-sun');
            } else {
                themeIcon.classList.remove('fa-sun');
                themeIcon.classList.add('fa-moon');
            }
        }
    }

    // On load: use saved preference, otherwise default to light
    const savedTheme = localStorage.getItem('theme');
    applyTheme(savedTheme === 'dark' ? 'dark' : 'light');

    // Toggle button: switch and save preference
    if (themeToggle) {
        themeToggle.addEventListener('click', function() {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }

    // Mobile menu toggle
    const mobileToggle = document.getElementById('mobileToggle');
    const navLinks = document.getElementById('navLinks');

    if (mobileToggle && navLinks) {
        const menuIcon = mobileToggle.querySelector('i');
        const desktopNav = window.matchMedia('(min-width: 1024px)');

        function setMenuOpen(isOpen) {
            navLinks.classList.toggle('active', isOpen);
            mobileToggle.setAttribute('aria-expanded', String(isOpen));
            mobileToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
            menuIcon.classList.toggle('fa-bars', !isOpen);
            menuIcon.classList.toggle('fa-times', isOpen);
        }

        mobileToggle.addEventListener('click', function() {
            setMenuOpen(mobileToggle.getAttribute('aria-expanded') !== 'true');
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => setMenuOpen(false));
        });

        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape' && mobileToggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
                mobileToggle.focus();
            }
        });

        window.addEventListener('resize', function() {
            if (desktopNav.matches && mobileToggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
            }
        });
    }

    // Navbar scroll effect
    const navbar = document.querySelector('.navbar');
    window.addEventListener('scroll', function() {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetSelector = this.getAttribute('href');
            if (!targetSelector || targetSelector === '#') return;

            const target = document.querySelector(targetSelector);
            if (target) {
                const targetTop = target.getBoundingClientRect().top + window.scrollY - navbar.offsetHeight;
                window.scrollTo({
                    top: Math.max(0, targetTop),
                    behavior: 'smooth'
                });
            }
        });
    });

    // Keep one navigation item active based on the section below the fixed navbar.
    const navItems = [...document.querySelectorAll('.nav-links .nav-link')];
    const navSections = navItems.map(link => {
        const href = link.getAttribute('href');
        let section = null;

        if (href === 'index.html' || href === '../index.html') {
            section = document.querySelector('.hero');
        } else if (href && href.includes('#')) {
            section = document.getElementById(href.split('#').pop());
        }

        return section ? { link, section } : null;
    }).filter(Boolean);

    function setActiveNavLink(activeLink) {
        navItems.forEach(link => {
            if (link === activeLink) {
                const currentType = link.getAttribute('href') === 'index.html' ? 'page' : 'location';
                link.setAttribute('aria-current', currentType);
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    function updateActiveNavLink() {
        if (!navSections.length) return;

        const activationPoint = window.scrollY + navbar.offsetHeight + 1;
        let currentSection = navSections[0];

        navSections.forEach(item => {
            const sectionTop = item.section.offsetTop;
            if (sectionTop <= activationPoint) {
                currentSection = item;
            }
        });

        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
            currentSection = navSections[navSections.length - 1];
        }

        setActiveNavLink(currentSection.link);
    }

    let navScrollFrame = null;
    let navScrollTimeout = null;
    let navScrollInProgress = false;

    function scheduleActiveNavUpdate() {
        if (navScrollInProgress) {
            window.clearTimeout(navScrollTimeout);
            navScrollTimeout = window.setTimeout(() => {
                navScrollInProgress = false;
                updateActiveNavLink();
            }, 200);
            return;
        }

        if (navScrollFrame !== null) return;
        navScrollFrame = window.requestAnimationFrame(() => {
            navScrollFrame = null;
            updateActiveNavLink();
        });
    }

    navSections.forEach(item => {
        item.link.addEventListener('click', () => {
            setActiveNavLink(item.link);
            navScrollInProgress = true;
            window.clearTimeout(navScrollTimeout);
            navScrollTimeout = window.setTimeout(() => {
                navScrollInProgress = false;
                updateActiveNavLink();
            }, 200);
        });
    });

    window.addEventListener('scroll', scheduleActiveNavUpdate, { passive: true });
    window.addEventListener('resize', scheduleActiveNavUpdate);
    window.addEventListener('hashchange', scheduleActiveNavUpdate);
    updateActiveNavLink();

    // Add fade-in animation to sections
    const sections = document.querySelectorAll('.section, .hero');
    const fadeObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, { threshold: 0.1 });

    sections.forEach(section => {
        section.style.opacity = '0';
        section.style.transform = 'translateY(30px)';
        section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        fadeObserver.observe(section);
    });
});
