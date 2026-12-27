(function renderPortfolioContent() {
    const articlesGrid = document.querySelector('[data-articles-grid]');
    const insightsGrid = document.querySelector('[data-insights-grid]');
    const filterGroup = document.querySelector('[data-article-filters]');
    const emptyState = document.querySelector('[data-articles-empty]');
    const pagination = document.querySelector('[data-blog-pagination]');
    const loadMoreButton = pagination?.querySelector('[data-blog-load-more]');

    const hasArticlesPage = Boolean(articlesGrid && filterGroup && emptyState && pagination && loadMoreButton);
    const hasArticleMarkup = Boolean(articlesGrid || filterGroup || emptyState || pagination);
    if (hasArticleMarkup && !hasArticlesPage) {
        console.error('Portfolio content renderer found incomplete content section markup.');
        return;
    }
    if (!hasArticlesPage && !insightsGrid) return;

    if (!Array.isArray(window.portfolioContent)) {
        console.error('Portfolio content configuration must be an array.');
        return;
    }

    const articlePlatforms = new Set(['Medium', 'DEV Community', 'Hashnode']);
    const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
    const categories = ['Linux', 'IT Support', 'Networking', 'Software Development', 'DevOps'];
    const seenIds = new Set();

    function isHttpsUrl(value, allowedHosts) {
        if (typeof value !== 'string' || !value.trim()) {
            return false;
        }

        try {
            const url = new URL(value);
            return url.protocol === 'https:' &&
                (!allowedHosts || allowedHosts.has(url.hostname.toLowerCase()));
        } catch (error) {
            return false;
        }
    }

    function getYouTubeVideoId(value) {
        try {
            const url = new URL(value);
            const videoId = url.hostname.toLowerCase() === 'youtu.be'
                ? url.pathname.split('/').filter(Boolean)[0]
                : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
            return videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : '';
        } catch (error) {
            return '';
        }
    }

    function isDailyDevUrl(value) {
        if (typeof value !== 'string' || !value.trim()) return false;

        try {
            const url = new URL(value);
            return url.protocol === 'https:' &&
                (url.hostname === 'daily.dev' || url.hostname.endsWith('.daily.dev'));
        } catch (error) {
            return false;
        }
    }

    function isSafeImageUrl(value) {
        if (typeof value !== 'string') {
            return false;
        }
        if (!value.trim()) {
            return true;
        }
        if (value.startsWith('//')) {
            return false;
        }

        try {
            const url = new URL(value, new URL('/', window.location.href));
            return url.protocol === 'https:' ||
                (url.origin === window.location.origin && url.protocol === window.location.protocol);
        } catch (error) {
            return false;
        }
    }

    function resolveImageUrl(value) {
        if (!value.trim()) return '';
        return new URL(value, new URL('/', window.location.href)).href;
    }

    function validateEntry(entry, index) {
        const errors = [];

        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            console.error(`Portfolio content item ${index + 1} must be an object.`);
            return false;
        }

        ['id', 'title', 'description', 'category', 'date'].forEach((field) => {
            if (typeof entry[field] !== 'string' || !entry[field].trim()) {
                errors.push(`${field} must be a non-empty string`);
            }
        });

        if (typeof entry.category === 'string' && !categories.includes(entry.category)) {
            errors.push(`category must be one of: ${categories.join(', ')}`);
        }

        if (typeof entry.image !== 'string' || !isSafeImageUrl(entry.image)) {
            errors.push('image must be a relative site path or a safe HTTPS URL');
        }

        if (typeof entry.featured !== 'boolean') {
            errors.push('featured must be a boolean');
        }

        ['youtubeUrl', 'articleUrl', 'articlePlatform', 'communityUrl'].forEach((field) => {
            if (entry[field] !== undefined && typeof entry[field] !== 'string') {
                errors.push(`${field} must be a string when provided`);
            }
        });

        if (typeof entry.date === 'string' && entry.date && !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
            errors.push('date must use YYYY-MM-DD');
        } else if (typeof entry.date === 'string' && entry.date) {
            const parsedDate = new Date(`${entry.date}T00:00:00Z`);
            if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== entry.date) {
                errors.push('date must be a valid calendar date');
            }
        }

        if (entry.youtubeUrl) {
            if (!isHttpsUrl(entry.youtubeUrl, youtubeHosts)) {
                errors.push('youtubeUrl must be an HTTPS YouTube URL');
            } else if (!getYouTubeVideoId(entry.youtubeUrl)) {
                errors.push('youtubeUrl must contain a valid YouTube video ID');
            }
        }

        if (entry.articleUrl) {
            if (!isHttpsUrl(entry.articleUrl)) {
                errors.push('articleUrl must be an HTTPS URL');
            }
        }

        if ((entry.articleUrl || entry.articlePlatform) && !articlePlatforms.has(entry.articlePlatform)) {
            errors.push('articlePlatform must be Medium, DEV Community, or Hashnode');
        }
        if (entry.articlePlatform && !entry.articleUrl) {
            errors.push('articlePlatform requires an articleUrl');
        }

        if (entry.communityUrl) {
            if (!isDailyDevUrl(entry.communityUrl)) {
                errors.push('communityUrl must be an HTTPS daily.dev URL');
            }
        }

        if (!entry.articleUrl && !entry.youtubeUrl && !entry.communityUrl) {
            errors.push('at least one published article, video, or community URL is required');
        }

        if (typeof entry.id === 'string' && entry.id.trim()) {
            if (seenIds.has(entry.id)) {
                errors.push('id must be unique');
            } else {
                seenIds.add(entry.id);
            }
        }

        if (errors.length) {
            console.error(`Portfolio content item ${index + 1} is invalid: ${errors.join('; ')}.`);
            return false;
        }

        return true;
    }

    function createTextElement(tagName, className, text) {
        const element = document.createElement(tagName);
        element.className = className;
        element.textContent = text;
        return element;
    }

    function createAction(label, ariaLabel, iconClass, url, isPrimary) {
        const link = document.createElement('a');
        link.className = `btn btn-sm ${isPrimary ? 'btn-primary' : 'btn-outline'}`;
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', ariaLabel);

        const icon = document.createElement('i');
        icon.className = iconClass;
        icon.setAttribute('aria-hidden', 'true');
        link.append(icon, document.createTextNode(` ${label}`));
        return link;
    }

    function createVideoControl(entry, className, onToggle) {
        const button = document.createElement('button');
        button.className = className;
        button.type = 'button';

        const icon = document.createElement('i');
        icon.className = 'fas fa-play';
        icon.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.textContent = 'Watch video';

        const visualLabel = document.createElement('span');
        visualLabel.className = 'content-card-play-label';
        visualLabel.append(icon, label);

        function setPlaying(isPlaying) {
            icon.className = `fas ${isPlaying ? 'fa-stop' : 'fa-play'}`;
            label.textContent = isPlaying ? 'Stop video' : 'Watch video';
            button.setAttribute(
                'aria-label',
                isPlaying ? `Stop playback of ${entry.title}` : `Watch ${entry.title} here`
            );
        }

        setPlaying(false);
        button.append(visualLabel);
        button.addEventListener('click', onToggle);
        return { button, setPlaying };
    }

    function createCard(entry, index, idPrefix) {
        const card = document.createElement('article');
        card.className = 'content-card';
        card.setAttribute('data-reveal', '');
        card.setAttribute('data-reveal-delay', String((index % 3) + 1));
        card.dataset.contentId = entry.id;
        card.dataset.category = entry.category;
        if (entry.featured) {
            card.classList.add('content-card--featured');
        }

        const titleId = `${idPrefix}-title-${index}`;
        card.setAttribute('aria-labelledby', titleId);

        const media = document.createElement('div');
        media.className = 'content-card-media';
        const videoId = entry.youtubeUrl ? getYouTubeVideoId(entry.youtubeUrl) : '';
        const videoControls = [];
        let videoPlaying = false;
        let mediaContent = [];
        let stopVideoControl;

        function setVideoPlaying(isPlaying) {
            if (isPlaying) {
                const iframe = document.createElement('iframe');
                iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
                iframe.title = `${entry.title} video player`;
                iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
                iframe.allowFullscreen = true;
                iframe.loading = 'eager';
                iframe.referrerPolicy = 'strict-origin-when-cross-origin';
                media.replaceChildren(iframe);
            } else {
                media.replaceChildren(...mediaContent);
            }

            videoPlaying = isPlaying;
            videoControls.forEach(control => control.setPlaying(isPlaying));
            if (stopVideoControl) {
                stopVideoControl.button.hidden = !isPlaying;
            }
        }

        if (entry.image.trim()) {
            const image = document.createElement('img');
            image.src = resolveImageUrl(entry.image);
            image.alt = entry.youtubeUrl ? '' : `Cover image for ${entry.title}`;
            image.width = 640;
            image.height = 360;
            image.loading = 'lazy';
            image.decoding = 'async';
            media.append(image);
        } else {
            media.classList.add('content-card-media--placeholder');
            if (!entry.youtubeUrl) {
                media.setAttribute('aria-hidden', 'true');
            }
            const icon = document.createElement('i');
            icon.className = entry.youtubeUrl ? 'fab fa-youtube' : 'fas fa-image';
            icon.setAttribute('aria-hidden', 'true');
            const label = document.createElement('span');
            label.textContent = entry.youtubeUrl ? 'Video thumbnail not added' : 'Cover image not added';
            if (entry.youtubeUrl) {
                label.setAttribute('aria-hidden', 'true');
            }
            media.append(icon, label);
        }

        if (videoId) {
            const posterControl = createVideoControl(entry, 'content-card-play', () => {
                setVideoPlaying(!videoPlaying);
            });
            videoControls.push(posterControl);
            media.append(posterControl.button);

            stopVideoControl = createVideoControl(entry, 'content-card-stop', () => {
                setVideoPlaying(false);
            });
            stopVideoControl.button.hidden = true;
            videoControls.push(stopVideoControl);
        }
        mediaContent = [...media.childNodes];

        const body = document.createElement('div');
        body.className = 'content-card-body';

        const meta = document.createElement('div');
        meta.className = 'content-card-meta';
        meta.append(createTextElement('span', 'content-card-category', entry.category));

        const date = new Date(`${entry.date}T00:00:00`);
        const time = createTextElement('time', 'content-card-date',
            new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }).format(date));
        time.dateTime = entry.date;
        meta.append(time);

        if (entry.articleUrl) {
            meta.append(createTextElement('span', 'content-card-platform', entry.articlePlatform));
        }
        if (entry.youtubeUrl) {
            meta.append(createTextElement('span', 'content-card-platform', 'YouTube'));
        }
        if (entry.communityUrl) {
            meta.append(createTextElement('span', 'content-card-platform', 'daily.dev'));
        }
        if (entry.featured) {
            meta.append(createTextElement('span', 'content-card-featured', 'Featured'));
        }

        const title = createTextElement('h3', 'content-card-title', entry.title);
        title.id = titleId;
        const description = createTextElement('p', 'content-card-description', entry.description);

        const actions = [];
        if (entry.articleUrl) {
            actions.push({
                label: entry.articlePlatform === 'DEV Community' ? 'Read Full Post' : 'Read Article',
                ariaLabel: `Read the full ${entry.title} post on ${entry.articlePlatform === 'DEV Community' ? 'DEV.to' : entry.articlePlatform}`,
                icon: 'fas fa-book-open',
                url: entry.articleUrl
            });
        }
        if (entry.communityUrl) {
            actions.push({
                label: 'Open daily.dev',
                ariaLabel: `Open the daily.dev discussion for ${entry.title}`,
                icon: 'fas fa-arrow-up-right-from-square',
                url: entry.communityUrl
            });
        }

        body.append(meta, title, description);
        if (stopVideoControl) {
            body.append(stopVideoControl.button);
        }
        if (actions.length) {
            const actionGroup = document.createElement('div');
            actionGroup.className = 'content-card-actions';
            actions.forEach((action, actionIndex) => {
                actionGroup.append(createAction(
                    action.label,
                    action.ariaLabel,
                    action.icon,
                    action.url,
                    actionIndex === 0
                ));
            });
            body.append(actionGroup);
        }

        card.append(media, body);
        return card;
    }

    function populateFilters(entries) {
        if (!filterGroup || !articlesGrid) return;

        filterGroup.querySelectorAll('[data-generated-filter]').forEach(button => button.remove());
        const availableCategories = categories.filter(category =>
            entries.some(entry => entry.category === category)
        );

        availableCategories.forEach(category => {
            const button = document.createElement('button');
            button.className = 'article-filter';
            button.type = 'button';
            button.dataset.articleFilter = category;
            button.dataset.generatedFilter = 'true';
            button.setAttribute('aria-pressed', 'false');
            button.textContent = category;
            filterGroup.append(button);
        });

        const buttons = [...filterGroup.querySelectorAll('[data-article-filter]')];
        const cards = [...articlesGrid.querySelectorAll('.content-card')];
        let activeCategory = 'All';
        let visibleRows = 3;

        function getColumnCount() {
            return window.getComputedStyle(articlesGrid).gridTemplateColumns
                .split(/\s+/)
                .filter(Boolean)
                .length || 1;
        }

        let columnsPerRow = getColumnCount();

        function updateVisibleCards() {
            const visibleLimit = visibleRows * columnsPerRow;
            let matchingCount = 0;

            cards.forEach(card => {
                const matchesCategory = activeCategory === 'All' || card.dataset.category === activeCategory;
                if (!matchesCategory) {
                    card.hidden = true;
                    return;
                }

                card.hidden = matchingCount >= visibleLimit;
                matchingCount += 1;
            });

            const remainingCount = Math.max(0, matchingCount - visibleLimit);
            pagination.hidden = remainingCount === 0;
            if (remainingCount > 0) {
                const rowsToShow = Math.min(3, Math.ceil(remainingCount / columnsPerRow));
                loadMoreButton.textContent = `Show ${rowsToShow} more ${rowsToShow === 1 ? 'row' : 'rows'}`;
            }
        }

        function applyFilter(category) {
            activeCategory = category;
            visibleRows = 3;
            buttons.forEach(button => {
                button.setAttribute('aria-pressed', String(button.dataset.articleFilter === category));
            });
            updateVisibleCards();
        }

        buttons.forEach(button => {
            button.addEventListener('click', () => applyFilter(button.dataset.articleFilter));
        });

        loadMoreButton.addEventListener('click', () => {
            visibleRows += 3;
            updateVisibleCards();
        });

        window.addEventListener('resize', () => {
            const nextColumnCount = getColumnCount();
            if (nextColumnCount !== columnsPerRow) {
                columnsPerRow = nextColumnCount;
                updateVisibleCards();
            }
        });

        applyFilter('All');
    }

    const entries = window.portfolioContent.filter(validateEntry)
        .sort((first, second) => second.date.localeCompare(first.date));

    if (hasArticlesPage) {
        articlesGrid.replaceChildren(...entries.map((entry, index) =>
            createCard(entry, index, 'article')
        ));
        articlesGrid.hidden = entries.length === 0;
        filterGroup.hidden = entries.length === 0;
        pagination.hidden = true;
        emptyState.hidden = entries.length > 0;
        const countLabel = document.querySelector('[data-blog-count]');
        if (countLabel) {
            countLabel.textContent = entries.length === 1
                ? '1 published post'
                : `${entries.length} published posts`;
        }
        populateFilters(entries);
    }

    if (insightsGrid) {
        insightsGrid.replaceChildren(...entries.slice(0, 3).map((entry, index) =>
            createCard(entry, index, 'insight')
        ));
    }
})();