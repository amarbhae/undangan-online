/* =====================================================
   SCROLL INTRO
   The script in <head> of index.html decides whether it
   is shown; this file unrolls it and closes it.
===================================================== */

(function () {
    "use strict";

    const root = document.documentElement;
    const intro = document.getElementById("scrollIntro");

    if (!root.classList.contains("show-intro")) {
        intro.remove();
        return;
    }

    const viewport = document.getElementById("introViewport");
    const paper = document.getElementById("introPaper");
    const content = document.getElementById("introContent");
    const rod = document.getElementById("introRod");
    const stars = document.getElementById("introStars");

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const SPEED = 80;          // Pixels per second, slow enough to read along
    const START_DELAY = 1000;  // Let the closed scroll arrive first
    const ROLL_MAX = 48;       // Thickness of the bottom roll, closed
    const ROLL_MIN = 28;       // Thickness of the bottom roll, open

    const STORAGE_KEY = "amarMariamIntroSeen";

    // Public setting, changed from the admin page (menu "Pengaturan")
    const SETTING_URL =
        "https://firestore.googleapis.com/v1/projects/undangan-amariam" +
        "/databases/(default)/documents/pengaturan/undangan";
    const SETTING_TIMEOUT = 2500;

    let height = 0;
    let follow = true;
    let closing = false;
    let frame = 0;
    let last = 0;

    // Scattered stars in the background
    for (let i = 0; i < 60; i++) {
        const star = document.createElement("span");
        const size = 1 + Math.random() * 2;

        star.style.cssText =
            `left:${Math.random() * 100}%;top:${Math.random() * 100}%;` +
            `width:${size}px;height:${size}px;` +
            `animation-delay:-${Math.random() * 4}s`;
        stars.appendChild(star);
    }

    function render() {
        const full = content.offsetHeight;
        const share = Math.min(height / full, 1);

        paper.style.height = height + "px";
        rod.style.setProperty(
            "--roll",
            ROLL_MAX - (ROLL_MAX - ROLL_MIN) * share + "px"
        );
    }

    function unroll(now) {
        const full = content.offsetHeight;
        const delta = Math.min((now - last) / 1000, 0.05);

        last = now;

        // Start softly; go faster once the visitor scrolls by hand
        const start = Math.min(0.35 + height / 160, 1);

        height = Math.min(height + SPEED * start * (follow ? 1 : 5) * delta, full);
        render();

        // Keep the bottom roll in view
        if (follow) {
            viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
        }

        if (height < full) {
            frame = requestAnimationFrame(unroll);
        } else {
            // Natural height from here, for example after rotating the phone
            paper.style.height = "auto";
        }
    }

    function finish() {
        intro.classList.add("is-leaving");

        // The cover animation starts while the night sky fades out
        root.classList.remove("show-intro");
        intro.style.cssText =
            "position:fixed;inset:0;z-index:100010;display:block;" +
            "background:linear-gradient(#10172b,#1d2440 45%,#3a2a34);" +
            "transition:opacity .9s ease";

        setTimeout(function () {
            intro.remove();
        }, reduceMotion ? 0 : 950);
    }

    // Ticked: never show again on this device. Not ticked: show next time.
    function savePreference() {
        try {
            if (document.getElementById("introRemember").checked) {
                localStorage.setItem(STORAGE_KEY, "true");
            } else {
                localStorage.removeItem(STORAGE_KEY);
            }
        } catch (error) {
            console.error("Failed to save the intro preference:", error);
        }
    }

    // Roll the paper up again, then reveal the cover
    function close() {
        if (closing) return;

        closing = true;
        savePreference();
        cancelAnimationFrame(frame);

        if (reduceMotion) {
            finish();
            return;
        }

        const from = paper.offsetHeight;
        const scrollFrom = viewport.scrollTop;
        const begin = performance.now();
        const duration = 900;

        (function roll(now) {
            const progress = Math.min(Math.max(now - begin, 0) / duration, 1);
            const eased = 1 - Math.pow(progress, 3);

            height = from * eased;
            render();
            viewport.scrollTop = scrollFrom * eased;

            if (progress < 1) requestAnimationFrame(roll);
            else finish();
        })(begin);
    }

    function takeOver() {
        follow = false;
    }

    document.getElementById("introSkip").addEventListener("click", close);
    document.getElementById("introEnter").addEventListener("click", close);

    viewport.addEventListener("wheel", takeOver, { passive: true });
    viewport.addEventListener("touchmove", takeOver, { passive: true });

    intro.addEventListener("keydown", function (event) {
        if (event.key === "Escape") close();
        if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", " "].includes(event.key)) takeOver();
    });

    // The intro is on unless the admin has turned it off. When the
    // setting cannot be read in time, the intro is shown.
    async function isEnabled() {
        const controller = new AbortController();
        const timer = setTimeout(function () { controller.abort(); }, SETTING_TIMEOUT);

        try {
            const response = await fetch(SETTING_URL, {
                signal: controller.signal,
                cache: "no-store"
            });

            if (!response.ok) return true;

            const setting = await response.json();

            return setting.fields?.tampilkanGulungan?.booleanValue !== false;
        } catch (error) {
            return true;
        } finally {
            clearTimeout(timer);
        }
    }

    // Turned off by the admin: fade from cream straight into the cover
    function leaveQuietly() {
        intro.replaceChildren();
        intro.style.cssText =
            "position:fixed;inset:0;z-index:100010;display:block;" +
            "background:#f8f1e7;transition:opacity .6s ease";
        root.classList.remove("show-intro", "intro-checking");

        requestAnimationFrame(function () {
            intro.classList.add("is-leaving");
        });

        setTimeout(function () { intro.remove(); }, reduceMotion ? 0 : 650);
    }

    function start() {
        root.classList.remove("intro-checking");
        intro.focus({ preventScroll: true });

        if (reduceMotion) {
            paper.style.height = "auto";
            return;
        }

        render();

        setTimeout(function () {
            if (closing) return;

            last = performance.now();
            frame = requestAnimationFrame(unroll);
        }, START_DELAY);
    }

    if (root.classList.contains("intro-checking")) {
        isEnabled().then(function (enabled) {
            if (enabled) start();
            else leaveQuietly();
        });
    } else {
        start();
    }
})();
