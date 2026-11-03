(() => {
    const root = document.querySelector('[data-search-tools]');
    const input = document.getElementById('searchInput');
    const searchButton = document.getElementById('searchBtn');
    if (!root || !input || !searchButton) return;

    const scope = root.dataset.searchScope || window.location.pathname;
    const recentKey = `chemato-search-recent:${scope}`;
    const savedKey = `chemato-search-saved:${scope}`;
    const maxItems = 6;

    const readList = (key) => {
        try {
            const value = JSON.parse(localStorage.getItem(key) || '[]');
            if (!Array.isArray(value)) {
                console.warn(`Invalid saved search data for ${key}; starting with an empty list.`);
                return [];
            }
            return value
                .filter((item) => typeof item === 'string' && item.trim())
                .map((item) => item.trim().slice(0, 100))
                .slice(0, maxItems);
        } catch (error) {
            console.warn(`Unable to read saved searches for ${key}:`, error);
            return [];
        }
    };

    let recentSearches = readList(recentKey);
    let savedSearches = readList(savedKey);

    const writeList = (key, items) => {
        try {
            localStorage.setItem(key, JSON.stringify(items));
            return true;
        } catch (error) {
            console.warn(`Unable to save searches for ${key}:`, error);
            return false;
        }
    };

    const renderList = (container, emptyMessage, items, type) => {
        container.replaceChildren();
        items.forEach((query) => {
            const item = document.createElement('span');
            item.className = 'search-library-item';

            const search = document.createElement('button');
            search.type = 'button';
            search.className = 'search-library-query';
            search.textContent = query;
            search.title = `البحث عن ${query}`;
            search.dataset.searchQuery = query;

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'search-library-remove';
            remove.setAttribute('aria-label', `حذف البحث ${query}`);
            remove.innerHTML = '<i class="fas fa-times" aria-hidden="true"></i>';
            remove.dataset.removeSearch = type;
            remove.dataset.searchQuery = query;

            item.append(search, remove);
            container.append(item);
        });
        emptyMessage.hidden = items.length > 0;
    };

    const render = () => {
        renderList(
            root.querySelector('[data-search-recent]'),
            root.querySelector('[data-recent-empty]'),
            recentSearches,
            'recent'
        );
        renderList(
            root.querySelector('[data-search-saved]'),
            root.querySelector('[data-saved-empty]'),
            savedSearches,
            'saved'
        );
    };

    const remember = (query) => {
        const normalized = query.trim().replace(/\s+/g, ' ').slice(0, 100);
        if (!normalized) return;
        recentSearches = [normalized, ...recentSearches.filter((item) => item !== normalized)].slice(0, maxItems);
        writeList(recentKey, recentSearches);
        render();
    };

    const runSearch = (query) => {
        input.value = query;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        remember(query);
        searchButton.click();
    };

    const library = root.querySelector('[data-search-library]');
    const toggle = root.querySelector('[data-search-toggle]');
    const saveButton = root.querySelector('[data-search-save]');
    const status = root.querySelector('[data-search-status]');

    toggle.addEventListener('click', () => {
        library.hidden = !library.hidden;
        toggle.setAttribute('aria-expanded', String(!library.hidden));
    });

    saveButton.addEventListener('click', () => {
        const query = input.value.trim().replace(/\s+/g, ' ').slice(0, 100);
        if (!query) return;
        savedSearches = [query, ...savedSearches.filter((item) => item !== query)].slice(0, maxItems);
        const saved = writeList(savedKey, savedSearches);
        remember(query);
        library.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        status.textContent = saved
            ? 'تم حفظ عبارة البحث على هذا الجهاز.'
            : 'تعذر حفظ البحث؛ تحقق من إعدادات التخزين في المتصفح.';
        status.classList.toggle('is-error', !saved);
    });

    input.addEventListener('input', () => {
        saveButton.disabled = !input.value.trim();
        status.textContent = '';
        status.classList.remove('is-error');
    });

    root.addEventListener('click', (event) => {
        const quickSearch = event.target.closest('[data-quick-query]');
        if (quickSearch) {
            runSearch(quickSearch.dataset.quickQuery);
            return;
        }

        const savedQuery = event.target.closest('[data-search-query]');
        if (savedQuery && !event.target.closest('[data-remove-search]')) {
            runSearch(savedQuery.dataset.searchQuery);
            return;
        }

        const removeButton = event.target.closest('[data-remove-search]');
        if (removeButton) {
            const key = removeButton.dataset.removeSearch;
            if (key === 'saved') {
                savedSearches = savedSearches.filter((item) => item !== removeButton.dataset.searchQuery);
                writeList(savedKey, savedSearches);
            } else {
                recentSearches = recentSearches.filter((item) => item !== removeButton.dataset.searchQuery);
                writeList(recentKey, recentSearches);
            }
            render();
            return;
        }

        if (event.target.closest('[data-clear-recent]')) {
            recentSearches = [];
            writeList(recentKey, recentSearches);
            render();
        }
    });

    document.addEventListener('click', (event) => {
        if (event.target.closest('#searchBtn')) remember(input.value);
        const suggestion = event.target.closest('#suggestionsBox [data-query]');
        if (suggestion && !suggestion.dataset.productId) remember(suggestion.dataset.query);
    }, true);

    input.addEventListener('keydown', (event) => {
        if (
            event.key === 'Enter' &&
            !document.getElementById('suggestionsBox')?.classList.contains('show')
        ) {
            remember(input.value);
        }
    }, true);

    render();
    saveButton.disabled = !input.value.trim();
})();
