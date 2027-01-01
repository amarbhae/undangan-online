/* =====================================================
   ACTIVITY LOG
   Notes which invitation opened which page, and the main
   actions: sending a greeting, opening the map, saving the
   date, copying an account number, and opening the QRIS,
   so the couple can return the kindness. Only the name from the invitation link, the
   action, the page, and the time are stored: nothing about
   the phone or the location.
   Shown to the super admin in the menu "Log Aktivitas".
===================================================== */

(function () {
    "use strict";

    const PROJECT = "projects/undangan-amariam/databases/(default)/documents";
    const LOG_URL = `https://firestore.googleapis.com/v1/${PROJECT}:commit`;

    // The same action on the same phone counts once in this time.
    // Other phones and other names are always noted.
    const QUIET_TIME = 30 * 60 * 1000;
    const STORAGE_KEY = "amarMariamVisits";

    // Set by the admin page, so visits by an admin are marked as such
    const ADMIN_NAME_KEY = "amarMariamAdminName";

    const path = window.location.pathname;
    const page = /undangan-ketiga(\.html)?$/.test(path) ? "Halaman 3"
        : /undangan-kedua(\.html)?$/.test(path) ? "Halaman 2"
        : "Halaman 1";

    function readVisits() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
        } catch (error) {
            return {};
        }
    }

    function saveVisit(key) {
        try {
            const now = Date.now();
            const visits = readVisits();

            // Forget old entries, so this never grows
            Object.keys(visits).forEach(function (name) {
                if (now - visits[name] > QUIET_TIME) delete visits[name];
            });

            visits[key] = now;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
        } catch (error) {
            // Without browser storage every visit is noted
        }
    }

    function readAdminName() {
        try {
            return localStorage.getItem(ADMIN_NAME_KEY);
        } catch (error) {
            return null;
        }
    }

    // The Firestore rules only accept the actions used in this file
    async function noteActivity(action, typedName) {
        const settings = await window.invitationSettings;

        // Turned off by the super admin, or this page is being left
        if (settings?.catatAktivitas?.booleanValue === false) return;
        if (window.invitationPageClosed) return;

        const adminName = readAdminName();
        const guestName = (
            new URLSearchParams(window.location.search).get("to") || ""
        ).trim();
        const name = (
            adminName || guestName || typedName || "Tamu tanpa nama"
        ).slice(0, 60);
        const key = `${action}|${page}|${name}`;

        if (Date.now() - (readVisits()[key] || 0) < QUIET_TIME) return;

        const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (part) {
            return part.toString(16).padStart(2, "0");
        }).join("");

        try {
            const response = await fetch(LOG_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                keepalive: true,
                body: JSON.stringify({
                    writes: [{
                        update: {
                            name: `${PROJECT}/log_aktivitas/${id}`,
                            fields: {
                                name: { stringValue: name },
                                role: { stringValue: adminName ? "admin" : "tamu" },
                                action: { stringValue: action },
                                page: { stringValue: page }
                            }
                        },
                        updateTransforms: [{
                            fieldPath: "createdAt",
                            setToServerValue: "REQUEST_TIME"
                        }],
                        currentDocument: { exists: false }
                    }]
                })
            });

            if (response.ok) saveVisit(key);
        } catch (error) {
            // The log must never disturb the invitation
        }
    }

    noteActivity("Membuka halaman");

    document.addEventListener("click", function (event) {
        if (event.target.closest(".maps-card, .maps-button")) {
            noteActivity("Membuka lokasi acara");
        } else if (event.target.closest("#saveCalendar")) {
            noteActivity("Menyimpan ke kalender");
        } else if (event.target.closest(".copy-account")) {
            noteActivity(
                event.target.closest(".digital-card-siti-alviah")
                    ? "Menyalin rekening BCA"
                    : "Menyalin rekening SeaBank"
            );
        } else if (event.target.closest("[data-open-qris]")) {
            noteActivity("Membuka QRIS");
        } else if (event.target.closest(".qris-download-button")) {
            noteActivity("Mengunduh QRIS");
        }
    });

    // Used by the greeting forms after a greeting has been saved
    window.noteGreeting = function (name) {
        noteActivity("Mengirim ucapan", name);
    };
})();
