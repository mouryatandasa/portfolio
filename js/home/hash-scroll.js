// Where the home page starts when it opens.
//  - index.html#about etc. → smooth scroll to that section
//  - index.html#home       → the very top of the page (the #home element itself
//                            starts below the header space, so it would stop short)
//  - refresh (no hash)     → the very top, instead of the browser putting the page
//                            back where it was scrolled to
(function () {
    var hash = window.location.hash || '';

    // On refresh, stop the browser restoring the old scroll position. It is switched
    // back to 'auto' after load so the Back button still returns to where you were.
    try {
        var nav = performance.getEntriesByType('navigation')[0];
        if (nav && nav.type === 'reload' && (!hash || hash === '#home') && 'scrollRestoration' in history) {
            history.scrollRestoration = 'manual';
            window.scrollTo(0, 0);
            window.addEventListener('load', function () {
                setTimeout(function () { history.scrollRestoration = 'auto'; }, 0);
            });
        }
    } catch (e) {
        // ignore errors
    }

    // Arriving with #home (e.g. the Home link on a project page): drop the hash so the
    // browser doesn't jump to the #home element, and stay at the very top.
    if (hash === '#home') {
        try {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch (e) {
            // ignore errors
        }
        var toTop = function () { window.scrollTo(0, 0); };
        toTop();
        document.addEventListener('DOMContentLoaded', toTop);
        window.addEventListener('load', toTop);
        return;
    }

    document.addEventListener('DOMContentLoaded', function () {
        try {
            if (!hash) return;
            var el = document.getElementById(hash.slice(1));
            if (el) {
                // Small timeout to ensure layout and fixed header sizing are applied
                setTimeout(function () {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 50);
            }
        } catch (e) {
            // ignore errors
        }
    });
})();
