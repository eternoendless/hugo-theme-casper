(function () {
    'use strict';

    const form = document.querySelector('.article-search');
    if (!form) return;

    const input = form.querySelector('input');
    const toggle = document.querySelector('.search-toggle');
    const toggleLabel = toggle.querySelector('span');
    const introduction = document.querySelector('.home-header');
    const latest = document.getElementById('latest-posts');
    const results = document.getElementById('search-results');
    const matches = results.querySelector('.search-matches');
    const heading = document.getElementById('latest-articles');
    const status = heading.parentElement.querySelector('.search-status');
    const template = document.getElementById('search-result-template');
    const originalHeading = heading.textContent;
    let indexPromise;
    let request = 0;

    function setText(element, value) {
        element.textContent = value;
    }

    function renderCard(post) {
        const card = template.content.cloneNode(true);
        const title = card.querySelector('.post-title a');
        const summary = card.querySelector('.post-excerpt');
        const topic = card.querySelector('.post-topic');
        const date = card.querySelector('.post-date');
        const thumbnail = card.querySelector('.post-list-thumbnail');

        title.href = post.url;
        setText(title, post.title);
        setText(summary, post.summary);
        summary.hidden = !post.summary;
        topic.href = post.tagURL;
        if (post.tag) {
            setText(topic, `#${post.tag}`);
        } else {
            topic.remove();
        }
        date.dateTime = post.datetime;
        setText(date, post.date);
        setText(card.querySelector('.post-reading-time'), `${post.readingTime} min read`);
        if (post.image) {
            thumbnail.href = post.url;
            thumbnail.querySelector('img').src = post.image;
        } else {
            thumbnail.remove();
        }
        return card;
    }

    function loadIndex() {
        if (!indexPromise) {
            indexPromise = fetch(form.dataset.searchIndex)
                .then(response => {
                    if (!response.ok) throw new Error('Search index unavailable');
                    return response.json();
                })
                .catch(error => {
                    indexPromise = undefined;
                    throw error;
                });
        }
        return indexPromise;
    }

    async function search() {
        const query = input.value.trim();
        const currentRequest = ++request;
        const url = new URL(window.location.href);
        if (query) url.searchParams.set('q', query);
        else url.searchParams.delete('q');
        history.replaceState(null, '', url);

        if (introduction) introduction.hidden = Boolean(query);

        if (!query) {
            heading.textContent = originalHeading;
            results.hidden = true;
            status.textContent = '';
            matches.replaceChildren();
            latest.hidden = false;
            return;
        }

        heading.textContent = 'Search results';
        latest.hidden = true;
        results.hidden = false;
        matches.replaceChildren();
        status.textContent = 'Searching…';

        try {
            const index = await loadIndex();
            if (currentRequest !== request) return;
            const words = query.toLocaleLowerCase().split(/\s+/);
            const ranked = index.map(post => {
                const title = post.title.toLocaleLowerCase();
                const intro = [post.summary, ...(post.tags || [])].join(' ').toLocaleLowerCase();
                const text = post.text.toLocaleLowerCase();
                const score = words.map(word => title.includes(word) ? 3 : intro.includes(word) ? 2 : text.includes(word) ? 1 : 0);
                return { post, score: score.every(Boolean) ? score.reduce((sum, weight) => sum + weight, 0) : 0 };
            }).filter(result => result.score > 0).sort((a, b) => b.score - a.score);

            status.textContent = ranked.length === 0
                ? 'No matching articles. Try another search term.'
                : `${ranked.length} ${ranked.length === 1 ? 'article' : 'articles'} found.`;
            matches.replaceChildren(...ranked.map(result => renderCard(result.post)));
        } catch (error) {
            if (currentRequest !== request) return;
            status.textContent = 'Search is temporarily unavailable. Please try again or clear your search to browse articles.';
        }
    }

    function setSearchOpen(open) {
        form.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggleLabel.textContent = open ? 'Close search' : 'Search articles';
    }

    function closeSearch() {
        if (input.value) {
            input.value = '';
            search();
        }
        setSearchOpen(false);
        toggle.focus();
    }

    toggle.hidden = false;
    toggle.addEventListener('click', () => {
        if (form.hidden) {
            setSearchOpen(true);
            input.focus();
        } else {
            closeSearch();
        }
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        search();
    });
    input.addEventListener('input', search);
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeSearch();
        }
    });
    input.value = new URLSearchParams(location.search).get('q') || '';
    if (input.value.trim()) {
        setSearchOpen(true);
        search();
    }
})();
