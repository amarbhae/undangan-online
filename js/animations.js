/* =====================================================
   ANIMATIONS FOR ALL INVITATION PAGES
   1. Cover exit   2. Reveal on scroll
   3. Countdown digits   4. Falling particles
===================================================== */

(function () {
    "use strict";

    const body = document.body;
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const page = body.classList.contains("undangan-kedua")
        ? "roses"
        : body.classList.contains("undangan-ketiga")
            ? "cinema"
            : "autumn";


    /* ========================================
       1. COVER EXIT
       Page 1 opens like a gate, page 2 melts away
    ======================================== */

    window.playCoverExit = function (cover) {
        if (reduceMotion) {
            cover.style.display = "none";
            return;
        }

        const layer = document.createElement("div");

        if (page === "roses") {
            layer.className = "cover-veil scene-copy";
        } else {
            layer.className = "cover-gate";
            layer.innerHTML =
                '<div class="gate-leaf"><div class="scene-copy"></div></div>' +
                '<div class="gate-leaf is-right"><div class="scene-copy"></div></div>';
        }

        cover.prepend(layer);
        cover.classList.add("is-leaving");

        setTimeout(function () {
            cover.style.display = "none";
            layer.remove();
        }, page === "roses" ? 1800 : 2150);
    };


    /* ========================================
       2. REVEAL ON SCROLL
    ======================================== */

    const revealObserver = "IntersectionObserver" in window && !reduceMotion
        ? new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;

                entry.target.classList.add("in");
                revealObserver.unobserve(entry.target);

                // Clean up so hover transitions react immediately again
                setTimeout(function () {
                    entry.target.classList.remove(
                        "rv", "in", "rv-zoom", "rv-left", "rv-right", "rv-write"
                    );
                }, 2600);
            });
        }, { rootMargin: "0px 0px -9% 0px" })
        : null;

    // Also used by gallery.js for photos added later
    window.revealOnScroll = function (elements, variant) {
        if (!revealObserver) return;

        Array.from(elements).forEach(function (element, index) {
            element.classList.add("rv");
            if (variant) element.classList.add(variant);
            element.style.setProperty("--d", Math.min(index * 0.11, 0.8) + "s");
            revealObserver.observe(element);
        });
    };

    if (page !== "cinema") {
        const find = function (selector) {
            return document.querySelectorAll(selector);
        };

        const reveal = window.revealOnScroll;

        reveal(find(".hero > :not(h2)"));
        reveal(find(".hero h2"), "rv-write");
        reveal(find(".section > .subtitle, .section > h2"));
        reveal(find(".person h4, .person h3, .person p"));
        reveal(find(".photo-frame"), "rv-zoom");
        reveal(find(".couple .and"), "rv-zoom");
        reveal(find(".quote-arab h1, .quote-section h5, .quote-source"));
        reveal(find(".countdown > div"), "rv-zoom");
        reveal(find(".maps-card, .calendar-button"));
        reveal(find("#akad .event:nth-of-type(odd)"), "rv-left");
        reveal(find("#akad .event:nth-of-type(even)"), "rv-right");
        reveal(find(".guestbook-container > :not([hidden]):not(.digital-card-section):not(.qris-modal)"));
        reveal(find(".digital-card-section > :not([hidden]):not(.qris-modal)"));
        reveal(find(".closing > p, .closing > h4"));
        reveal(find(".closing > .nama-cover, .closing > .nama-penutup"), "rv-write");
    }


    /* ========================================
       3. COUNTDOWN DIGITS
       Each number turns over when it changes
    ======================================== */

    if (!reduceMotion && "MutationObserver" in window) {
        document.querySelectorAll(".countdown span").forEach(function (span) {
            let previous = span.textContent;

            new MutationObserver(function () {
                if (span.textContent === previous) return;

                previous = span.textContent;

                span.animate(
                    [
                        { transform: "translateY(-45%) rotateX(80deg)", opacity: 0 },
                        { transform: "none", opacity: 1 }
                    ],
                    { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" }
                );
            }).observe(span, { childList: true, characterData: true, subtree: true });
        });
    }


    /* ========================================
       4. FALLING PARTICLES
       Autumn leaves, rose petals, or gold dust
    ======================================== */

    if (reduceMotion) return;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    canvas.className = "fall-canvas";
    canvas.setAttribute("aria-hidden", "true");
    (document.querySelector(".cinematic") || body).appendChild(canvas);

    const palette = {
        autumn: ["#d98a2b", "#e6a94a", "#c66a24", "#b98a3a"],
        roses: ["#ee9db4", "#f6bccb", "#e27f9d", "#fbd5dd"],
        cinema: ["#ffe2a0", "#f4c873", "#fff3d2"]
    }[page];

    const leaf = new Path2D("M0-10C7-6 8 3 0 11C-8 3-7-6 0-10Z");
    const petal = new Path2D("M0 9C-9 4-9-7-2-9C-1-7 1-7 2-9C9-7 9 4 0 9Z");

    let width = 0;
    let height = 0;
    let items = [];
    let frame = 0;
    let last = 0;

    function random(min, max) {
        return min + Math.random() * (max - min);
    }

    function create(anywhere) {
        const dust = page === "cinema";

        return {
            x: random(0, width),
            y: anywhere ? random(0, height) : dust ? height + 10 : -20,
            size: dust ? random(0.8, 2.4) : random(0.55, 1.15),
            speed: dust ? random(-26, -8) : random(24, 52),
            sway: random(14, 42),
            phase: random(0, 6.28),
            spin: random(-0.9, 0.9),
            angle: random(0, 6.28),
            alpha: dust ? random(0.3, 0.9) : random(0.55, 0.9),
            color: palette[Math.floor(Math.random() * palette.length)]
        };
    }

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);

        // Ignore the small height changes caused by the phone address bar
        const sameSize =
            window.innerWidth === width &&
            Math.abs(window.innerHeight - height) < 120;

        if (sameSize) return;

        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

        const amount = page === "cinema"
            ? (width < 700 ? 34 : 60)
            : (width < 700 ? 13 : 24);

        items = Array.from({ length: amount }, function () {
            return create(true);
        });
    }

    function draw(now) {
        const delta = Math.min((now - last) / 1000, 0.05);
        const time = now / 1000;

        last = now;
        ctx.clearRect(0, 0, width, height);

        items.forEach(function (item, index) {
            item.y += item.speed * delta;
            item.angle += item.spin * delta;

            if (item.y > height + 25 || item.y < -25) {
                items[index] = create(false);
                return;
            }

            const x = item.x + Math.sin(time * 0.8 + item.phase) * item.sway;

            ctx.save();
            ctx.translate(x, item.y);
            ctx.fillStyle = item.color;

            if (page === "cinema") {
                // Twinkling dust: a soft halo with a bright core
                ctx.globalAlpha =
                    item.alpha * (0.45 + 0.55 * Math.sin(time * 1.6 + item.phase)) * 0.25;

                if (ctx.globalAlpha > 0 && Math.sin(time * 1.6 + item.phase) > -0.8) {
                    ctx.beginPath();
                    ctx.arc(0, 0, item.size * 3, 0, 6.283);
                    ctx.fill();
                    ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 4);
                    ctx.beginPath();
                    ctx.arc(0, 0, item.size, 0, 6.283);
                    ctx.fill();
                }
            } else {
                ctx.globalAlpha = item.alpha;
                ctx.rotate(item.angle);
                // Squeezing one axis looks like the leaf is tumbling
                ctx.scale(
                    item.size * (0.35 + 0.65 * Math.abs(Math.cos(time + item.phase))),
                    item.size
                );
                ctx.fill(page === "roses" ? petal : leaf);

                if (page === "autumn") {
                    ctx.strokeStyle = "rgba(110, 60, 15, 0.45)";
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    ctx.moveTo(0, -8);
                    ctx.lineTo(0, 15);
                    ctx.stroke();
                }
            }

            ctx.restore();
        });

        frame = requestAnimationFrame(draw);
    }

    function start() {
        cancelAnimationFrame(frame);

        // Save battery while the tab is hidden
        if (document.hidden) return;

        last = performance.now();
        frame = requestAnimationFrame(draw);
    }

    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", start);
})();
