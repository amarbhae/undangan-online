/* =====================================================
   ACTIVITY LOG
   Notes which invitation opened which page, and the main
   actions: sending a greeting, opening the map, saving the
   date, copying an account number, and opening the QRIS,
   so the couple can return the kindness. Also noted is who
   opens the developer tools of the browser. Stored are the name
   from the invitation link, the action, the page, the time,
   and the kind of device (brand, type, system, browser), to
   find out on which phones a problem happens. Never stored:
   the location, the phone number, or an address of the phone.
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

    // Model codes that do not contain the name of the brand
    const PHONE_BRANDS = [
        [/^(SM|GT)-/i, "Samsung"],
        [/^CPH\d/i, "OPPO"],
        [/^RMX\d/i, "realme"],
        [/^V\d{4}/i, "vivo"],
        [/^I2\d{3}$/i, "iQOO"],
        [/^(Redmi|POCO|Mi )/i, "Xiaomi"],
        [/^M?2\d{3,}[A-Z]/i, "Xiaomi"],
        [/^Pixel/i, "Google"]
    ];

    // The first match counts: most browsers also call themselves Chrome or Safari
    const BROWSERS = [
        [/Instagram ([\d]+)/, "Instagram"],
        [/FBAV\/(\d+)/, "Facebook"],
        [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
        [/MiuiBrowser\/(\d+)/, "Mi Browser"],
        [/HeyTapBrowser\/(\d+)/, "Browser OPPO/realme"],
        [/VivoBrowser\/(\d+)/, "Browser vivo"],
        [/UCBrowser\/(\d+)/, "UC Browser"],
        [/(?:OPR|OPT)\/(\d+)/, "Opera"],
        [/Edg(?:A|iOS)?\/(\d+)/, "Edge"],
        [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
        [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
        [/Version\/(\d+).*Safari/, "Safari"]
    ];

    function getBrowser(agent) {
        for (const [pattern, browser] of BROWSERS) {
            const match = agent.match(pattern);

            if (match) return `${browser} ${match[1]}`;
        }

        return "Browser lain";
    }

    // Example: "Samsung SM-A546E, Android 14, Chrome 140".
    // An iPhone never tells its type, only that it is an iPhone.
    async function readDevice() {
        const agent = navigator.userAgent;
        const browser = getBrowser(agent);

        if (/iPhone/.test(agent)) return `iPhone, ${browser}`;

        // An iPad calls itself a Mac, but a Mac has no touch screen
        if (/iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) {
            return `iPad, ${browser}`;
        }

        if (!/Android/.test(agent)) {
            const system = /Windows/.test(agent) ? "Windows"
                : /Macintosh/.test(agent) ? "Mac"
                : /CrOS/.test(agent) ? "Chromebook"
                : /Linux/.test(agent) ? "Linux"
                : "sistem lain";

            return `Komputer ${system}, ${browser}`;
        }

        // Chrome hides the type in the ordinary text ("Android 10; K")
        // and only gives the real one when it is asked for
        let model = "";
        let version = "";

        try {
            const details = await navigator.userAgentData
                ?.getHighEntropyValues(["model", "platformVersion"]);

            model = details?.model || "";
            version = (details?.platformVersion || "").split(".")[0];
        } catch (error) {
            // The ordinary text below is used
        }

        if (!model) {
            const match = agent.match(/Android (\d+)[^;)]*; ([^;)]+)/);
            const text = (match?.[2] || "").replace(/ Build\/.*/, "").trim();

            // "K" is the placeholder; Firefox writes "Mobile" or "Tablet"
            if (text && !/^(K|Mobile|Tablet|wv|rv:.*)$/.test(text)) {
                model = text;
                version = version || match[1];
            }
        }

        const brand = PHONE_BRANDS.find(([pattern]) => pattern.test(model))?.[1];

        if (!model) return `HP Android (tipe tidak diketahui), ${browser}`;

        const phone = brand && !model.toLowerCase().startsWith(brand.toLowerCase())
            ? `${brand} ${model}`
            : model;

        return `${phone}, Android${version ? ` ${version}` : ""}, ${browser}`;
    }

    // Read once, so it is ready when a button is pressed
    const device = readDevice().catch(function () {
        return "";
    });

    // The admin page only needs the device; admin.js writes its own log
    if (/\/admin\//.test(path)) {
        window.adminDevice = device;
        return;
    }

    function sendEntry(fields) {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (part) {
            return part.toString(16).padStart(2, "0");
        }).join("");

        return fetch(LOG_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            keepalive: true,
            body: JSON.stringify({
                writes: [{
                    update: {
                        name: `${PROJECT}/log_aktivitas/${id}`,
                        fields
                    },
                    updateTransforms: [{
                        fieldPath: "createdAt",
                        setToServerValue: "REQUEST_TIME"
                    }],
                    currentDocument: { exists: false }
                }]
            })
        });
    }

    // Being sent right now, so a quick second press is not noted twice
    const sending = new Set();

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

        if (sending.has(key)) return;
        if (Date.now() - (readVisits()[key] || 0) < QUIET_TIME) return;

        sending.add(key);

        const fields = {
            name: { stringValue: name },
            role: { stringValue: adminName ? "admin" : "tamu" },
            action: { stringValue: action },
            page: { stringValue: page }
        };
        // The super admin reads the log, so the own phone is not noted
        const isSuperAdmin = /Super Admin\)?$/.test(adminName || "");
        const deviceName = isSuperAdmin ? "" : (await device).slice(0, 120);

        try {
            let response = await sendEntry(
                deviceName
                    ? { ...fields, device: { stringValue: deviceName } }
                    : fields
            );

            // Older Firestore rules refuse the device: note the rest
            if (response.status === 403 && deviceName) {
                response = await sendEntry(fields);
            }

            if (response.ok) saveVisit(key);
        } catch (error) {
            // The log must never disturb the invitation
        } finally {
            sending.delete(key);
        }
    }

    // Page 3 stays locked until a greeting has been sent. Only looking at
    // the form does not count: it is noted when the page really opens.
    if (document.body.classList.contains("menunggu-validasi")) {
        document.addEventListener("mulaiMusikHalamanTiga", function () {
            noteActivity("Membuka halaman");
        }, { once: true });
    } else {
        noteActivity("Membuka halaman");
    }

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

    // The browser does not tell that its developer tools are open. What can
    // be seen are the keys, and a right click after which the page suddenly
    // gets smaller while the window stays the same ("Inspect").
    const CODE_VIEW = "Membuka pemeriksa kode (F12)";
    let menuView = null;

    document.addEventListener("keydown", function (event) {
        const isMac = /Macintosh/.test(navigator.userAgent);
        const withTools = isMac
            ? event.metaKey && event.altKey
            : event.ctrlKey && event.shiftKey;
        const withSource = isMac ? withTools : event.ctrlKey && !event.shiftKey && !event.altKey;

        if (
            event.key === "F12" ||
            (withTools && ["KeyI", "KeyJ", "KeyC", "KeyK"].includes(event.code))
        ) {
            noteActivity(CODE_VIEW);
        } else if (withSource && event.code === "KeyU") {
            noteActivity("Melihat sumber halaman");
        }
    }, true);

    document.addEventListener("contextmenu", function () {
        if (!window.matchMedia("(pointer: fine)").matches) return;

        menuView = {
            time: Date.now(),
            inner: [window.innerWidth, window.innerHeight],
            outer: `${window.outerWidth} ${window.outerHeight} ${window.devicePixelRatio}`
        };
    }, true);

    window.addEventListener("resize", function () {
        if (!menuView || Date.now() - menuView.time > 15000) return;

        // Zooming or resizing the window is something else
        const isSameWindow = menuView.outer ===
            `${window.outerWidth} ${window.outerHeight} ${window.devicePixelRatio}`;
        const isSmaller = menuView.inner[0] - window.innerWidth > 120 ||
            menuView.inner[1] - window.innerHeight > 120;

        if (isSameWindow && isSmaller) {
            menuView = null;
            noteActivity(CODE_VIEW);
        }
    });

    // Used by the greeting forms after a greeting has been saved
    window.noteGreeting = function (name) {
        noteActivity("Mengirim ucapan", name);

        // The form was filled with the name from the link: note it when
        // the guest sent the greeting under another name. The entry itself
        // keeps the name from the link, so it is clear who it was.
        const tidy = text => text.replace(/[+\s]+/g, " ").trim();
        const linkName = tidy(
            (new URLSearchParams(window.location.search).get("to") || "").slice(0, 60)
        );

        if (linkName && tidy(name) !== linkName) {
            noteActivity(`Mengubah nama ucapan menjadi "${tidy(name)}"`);
        }
    };
})();
