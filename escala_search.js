// Variável Global para a Busca
window.lastSearchTerm = '';

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('page-search-input');
    const searchCounter = document.getElementById('page-search-counter');
    const btnSearchNext = document.getElementById('btn-search-next');
    const btnSearchPrev = document.getElementById('btn-search-prev');
    const btnSearchClose = document.getElementById('btn-search-close');
    const floatingSearchBar = document.getElementById('floating-search-bar');
    
    let searchMatches = [];
    let currentSearchIndex = -1;

    window.clearSearchHighlights = () => {
        const els = document.querySelectorAll('.searchable-name');
        els.forEach(el => {
            if (el.dataset.originalName) {
                el.innerHTML = el.dataset.originalName;
            }
        });
        searchMatches = [];
        currentSearchIndex = -1;
        if(searchCounter) searchCounter.innerText = '0/0';
    };

    window.performSearch = (direction = 0) => {
        if (!searchInput) return;
        const term = searchInput.value.trim().toUpperCase();

        if (!term) {
            window.clearSearchHighlights();
            window.lastSearchTerm = '';
            return;
        }

        if (term !== window.lastSearchTerm) {
            window.clearSearchHighlights();
            window.lastSearchTerm = term;
            const els = document.querySelectorAll('.searchable-name');
            searchMatches = [];

            els.forEach(el => {
                const original = el.dataset.originalName || el.innerText;
                el.dataset.originalName = original; 

                const upperOriginal = original.toUpperCase();
                const index = upperOriginal.indexOf(term);

                if (index > -1) {
                    const before = original.substring(0, index);
                    const matchText = original.substring(index, index + term.length);
                    const after = original.substring(index + term.length);

                    el.innerHTML = `${before}<span class="highlight-match">${matchText}</span>${after}`;
                    searchMatches.push(el);
                }
            });
            currentSearchIndex = searchMatches.length > 0 ? 0 : -1;
        } else {
            if (searchMatches.length > 0 && direction !== 0) {
                currentSearchIndex += direction;
                if (currentSearchIndex >= searchMatches.length) currentSearchIndex = 0;
                if (currentSearchIndex < 0) currentSearchIndex = searchMatches.length - 1;
            }
        }

        if (searchMatches.length > 0) {
            if(searchCounter) searchCounter.innerText = `${currentSearchIndex + 1}/${searchMatches.length}`;

            document.querySelectorAll('.highlight-active').forEach(el => {
                el.className = 'highlight-match';
            });

            const activeMatch = searchMatches[currentSearchIndex];
            const span = activeMatch.querySelector('.highlight-match');
            if (span) {
                span.className = 'highlight-active';
                activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else {
            if(searchCounter) searchCounter.innerText = '0/0';
        }
    };

    if (searchInput) {
        searchInput.addEventListener('input', () => window.performSearch(0));
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                window.performSearch(e.shiftKey ? -1 : 1);
            }
        });
    }

    if (btnSearchNext) btnSearchNext.addEventListener('click', () => window.performSearch(1));
    if (btnSearchPrev) btnSearchPrev.addEventListener('click', () => window.performSearch(-1));
    
    if (btnSearchClose) {
        btnSearchClose.addEventListener('click', () => {
            searchInput.value = '';
            window.clearSearchHighlights();
        });
    }

    window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
            e.preventDefault();
            if(floatingSearchBar) floatingSearchBar.classList.remove('hidden');
            if(searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }
        if (e.key === 'Escape') {
            if(searchInput) searchInput.blur();
        }
    });
});