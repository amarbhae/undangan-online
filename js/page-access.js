/* =====================================================
   PAGE ACCESS
   Page 2 and page 3 can be turned off in the admin page
   (menu "Pengaturan"). Loaded in the <head> of every page.
===================================================== */

(function () {
    "use strict";

    const SETTING_URL =
        "https://firestore.googleapis.com/v1/projects/undangan-amariam" +
        "/databases/(default)/documents/pengaturan/undangan";
    const SETTING_TIMEOUT = 4000;

    // The last known answer, so a closed page does not flash on the screen
    const STORAGE_KEY = "amarMariamClosedPages";

    const PAGES = [
        { number: 2, field: "halaman2", file: /undangan-kedua(\.html)?$/ },
        { number: 3, field: "halaman3", file: /undangan-ketiga(\.html)?$/ }
    ];

    const root = document.documentElement;
    const currentPage = PAGES.find(function (page) {
        return page.file.test(window.location.pathname);
    });

    const style = document.createElement("style");

    style.textContent =
        ".page-2-off .music-page-link.page-two," +
        ".page-3-off .music-page-link.page-three { display: none !important; }" +
        ".page-checking body { visibility: hidden !important; }";
    document.head.append(style);

    function readClosedPages() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            return [];
        }
    }

    function saveClosedPages(closed) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(closed));
        } catch (error) {
            // Only means that the answer is asked again next time
        }
    }

    // Hide the numbers of closed pages in the CD menu
    function showOpenPages(closed) {
        PAGES.forEach(function (page) {
            root.classList.toggle(
                "page-" + page.number + "-off",
                closed.includes(page.number)
            );
        });
    }

    // Back to page 1, with the guest name from the invitation link
    function leaveClosedPage() {
        window.invitationPageClosed = true;

        const target = new URL("index.html", window.location.href);
        const guestName = new URLSearchParams(window.location.search).get("to");

        if (guestName) target.searchParams.set("to", guestName);
        window.location.replace(target.href);
    }

    async function loadSettings() {
        const controller = new AbortController();
        const timer = setTimeout(function () { controller.abort(); }, SETTING_TIMEOUT);

        try {
            const response = await fetch(SETTING_URL, {
                signal: controller.signal,
                cache: "no-store"
            });

            // Nothing saved yet: every setting has its normal value
            if (response.status === 404) return {};
            if (!response.ok) return null;

            return (await response.json()).fields || {};
        } catch (error) {
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    let closedPages = readClosedPages();

    showOpenPages(closedPages);

    if (currentPage && closedPages.includes(currentPage.number)) {
        root.classList.add("page-checking");
    }

    // Also used by js/scroll-intro.js, so the settings are read only once
    window.invitationSettings = loadSettings();

    window.invitationSettings.then(function (settings) {
        // No answer: keep the last known state
        if (settings) {
            closedPages = PAGES.filter(function (page) {
                return settings[page.field]?.booleanValue === false;
            }).map(function (page) { return page.number; });

            saveClosedPages(closedPages);
            showOpenPages(closedPages);
        }

        if (currentPage && closedPages.includes(currentPage.number)) {
            leaveClosedPage();
            return;
        }

        root.classList.remove("page-checking");
    });
})();
