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
    const controls = intro.querySelector(".intro-controls");
    const upButton = document.getElementById("introUp");
    const downButton = document.getElementById("introDown");
    const toggleButton = document.getElementById("introToggle");

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const SPEED = 80;          // Pixels per second, slow enough to read along
    const START_DELAY = 1000;  // Let the closed scroll arrive first
    const MANUAL_SPEED = 640;  // How fast the paper opens ahead of the visitor
    const STEP = 0.4;          // One press on an arrow, as a share of the screen
    const HOLD_DELAY = 280;    // Longer than this and the arrow keeps moving
    const ROLL_MAX = 48;       // Thickness of the bottom roll, closed
    const ROLL_MIN = 28;       // Thickness of the bottom roll, open

    const STORAGE_KEY = "amarMariamIntroSeen";

    // Public setting, changed from the admin page (menu "Pengaturan")
    const SETTING_URL =
        "https://firestore.googleapis.com/v1/projects/undangan-amariam" +
        "/databases/(default)/documents/pengaturan/undangan";
    const SETTING_TIMEOUT = 2500;

    let height = 0;
    let opened = false;     // The paper is completely unrolled
    let auto = true;        // The scroll moves by itself
    let reading = false;    // The visitor scrolls down by hand
    let glide = 0;          // Distance still to travel after pressing an arrow
    let holding = 0;        // -1 or 1 while an arrow is held down
    let position = 0;       // Exact scroll position, browsers round scrollTop
    let closing = false;
    let frame = 0;
    let last = 0;
    let lastTop = 0;
    let touchY = 0;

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

    function bottom() {
        return Math.max(viewport.scrollHeight - viewport.clientHeight, 0);
    }

    // Unroll the paper a little further
    function open(distance) {
        height = Math.min(height + distance, content.offsetHeight);
        opened = height >= content.offsetHeight;
        render();

        // Natural height from here, for example after rotating the phone
        if (opened) paper.style.height = "auto";
    }

    // Move down (or up), unrolling the paper when its end is reached
    function move(distance) {
        const missing = position + distance - bottom();

        if (missing > 0 && !opened) {
            open(missing);
            signal(1);
        }

        position = Math.min(Math.max(position + distance, 0), bottom());
        viewport.scrollTop = position;
    }

    function setAuto(value) {
        auto = value;
        toggleButton.classList.toggle("is-stopped", !value);
        toggleButton.setAttribute(
            "aria-label",
            value ? "Hentikan gulungan" : "Jalankan gulungan"
        );
    }

    function step(now) {
        const delta = Math.min(Math.max(now - last, 0) / 1000, 0.05);

        last = now;
        frame = 0;

        if (holding && Math.abs(glide) < 100) glide = holding * 100;

        if (glide) {
            const distance = glide * (1 - Math.exp(-6 * delta));

            glide = Math.abs(glide) < 1 ? 0 : glide - distance;
            move(distance);

            // Rewound to the top: start again from the beginning
            if (auto && position <= 0) glide = 0;
        } else if (auto) {
            // Start softly
            move(SPEED * Math.min(0.35 + height / 160, 1) * delta);

            if (opened && position >= bottom() - 1) setAuto(false);
        } else if (reading && !opened) {
            // Keep more than one screen of open paper below the visitor
            if (bottom() - viewport.scrollTop < viewport.clientHeight * 1.3) {
                open(MANUAL_SPEED * delta);
            } else {
                reading = false;
            }
        }

        updateEnds();

        if (auto || glide || holding || (reading && !opened)) wake();
    }

    function wake() {
        if (frame || closing) return;

        frame = requestAnimationFrame(step);
    }

    // Start the movement loop with a fresh clock
    function run() {
        if (!frame) last = performance.now();
        wake();
    }

    // Light up the arrow of the current direction for a moment
    const signalTimers = new Map();

    function signal(direction) {
        const button = direction > 0 ? downButton : upButton;
        const other = direction > 0 ? upButton : downButton;

        other.classList.remove("is-moving");
        button.classList.add("is-moving");
        clearTimeout(signalTimers.get(button));
        signalTimers.set(button, setTimeout(function () {
            button.classList.remove("is-moving");
        }, 450));
    }

    function updateEnds() {
        upButton.classList.toggle("is-end", viewport.scrollTop <= 1);
        downButton.classList.toggle(
            "is-end",
            opened && viewport.scrollTop >= bottom() - 1
        );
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
        controls.classList.add("is-gone");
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

    // The visitor scrolls by hand: stop the automatic movement
    function takeOver(direction) {
        if (closing || !direction) return;

        setAuto(false);
        glide = 0;
        reading = direction > 0;
        run();
    }

    function press(direction) {
        if (closing) return;

        setAuto(false);
        reading = false;

        // Turning around cancels what is left of the other direction
        if (glide * direction < 0) glide = 0;

        glide += direction * viewport.clientHeight * STEP;
        run();
    }

    // A short press moves one step, holding the button keeps moving
    function setUpArrow(button, direction) {
        let timer = 0;
        let held = false;

        function release() {
            clearTimeout(timer);
            if (holding === direction) holding = 0;
        }

        button.addEventListener("pointerdown", function (event) {
            if (event.button) return;

            held = false;
            timer = setTimeout(function () {
                if (closing) return;

                held = true;
                holding = direction;
                setAuto(false);
                reading = false;
                glide = 0;
                run();
            }, HOLD_DELAY);
        });

        ["pointerup", "pointercancel", "pointerleave"].forEach(function (name) {
            button.addEventListener(name, release);
        });

        button.addEventListener("contextmenu", function (event) {
            event.preventDefault();
        });

        button.addEventListener("click", function () {
            if (!held) press(direction);
            held = false;
        });
    }

    setUpArrow(upButton, -1);
    setUpArrow(downButton, 1);

    toggleButton.addEventListener("click", function () {
        if (closing) return;

        const atEnd = opened && viewport.scrollTop >= bottom() - 1;

        reading = false;
        glide = 0;
        position = viewport.scrollTop;
        setAuto(!auto);

        // Everything has been read: go back to the top and start again
        if (auto && atEnd) glide = -position * 1.02;
        if (auto) run();
    });

    // Also follows the finger, so the arrows show the manual direction
    viewport.addEventListener("scroll", function () {
        const top = Math.min(Math.max(viewport.scrollTop, 0), bottom());

        if (Math.abs(top - lastTop) >= 0.5) signal(top - lastTop);
        lastTop = top;

        // Moved by the visitor and not by this script
        if (Math.abs(top - position) > 1.5) position = top;

        if (!closing) updateEnds();
    }, { passive: true });

    document.getElementById("introSkip").addEventListener("click", close);
    document.getElementById("introEnter").addEventListener("click", close);

    viewport.addEventListener("wheel", function (event) {
        takeOver(event.deltaY);
    }, { passive: true });

    viewport.addEventListener("touchstart", function (event) {
        touchY = event.touches[0].clientY;
    }, { passive: true });

    viewport.addEventListener("touchmove", function (event) {
        const y = event.touches[0].clientY;

        takeOver(touchY - y);
        touchY = y;
    }, { passive: true });

    intro.addEventListener("keydown", function (event) {
        if (event.key === "Escape") close();

        // Space on a button presses that button
        if (event.key === " " && event.target.closest("button, input")) return;

        if (["ArrowDown", "PageDown", "End", " "].includes(event.key)) takeOver(1);
        if (["ArrowUp", "PageUp", "Home"].includes(event.key)) takeOver(-1);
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
            open(Infinity);
            setAuto(false);
            updateEnds();
            return;
        }

        render();
        updateEnds();

        setTimeout(function () {
            if (auto) run();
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
