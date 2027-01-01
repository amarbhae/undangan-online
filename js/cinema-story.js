/* =====================================================
   PAGE 3 STORY
   Captions, night sky, moon, fireflies, stars, and petals that
   follow the song. Everything depends on the music time,
   so moving the timeline also moves the story.
===================================================== */

(function () {
    "use strict";

    const audio = document.getElementById("weddingAudio");
    const stage = document.querySelector(".cinematic");
    const photo = document.getElementById("couplePhoto");
    const switcher = document.querySelector(".music-switcher");

    if (!audio || !stage || !photo) return;

    const body = document.body;
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;


    /* ========================================
       1. STORY SETTINGS (times in seconds)
       The photo gets its color at second 49
    ======================================== */

    const STORY = [
        { from: 6, to: 14.5, text: "Jauh sebelum kami saling mengenal," },
        { from: 17, to: 26, text: "Allah telah lebih dulu menuliskan nama kami berdampingan." },
        { from: 29, to: 35.5, text: "Kami berjalan di jalan yang berbeda," },
        { from: 38, to: 47, text: "dengan keyakinan dan doa yang diam-diam menuju arah yang sama." },
        { from: 56, to: 65.5, text: "Hingga tiba waktu terbaik menurut-Nya," },
        { from: 68, to: 78, text: "dua jalan itu dipertemukan menjadi satu." },
        { from: 100, to: 110.5, text: "Semoga Allah menjadikan rumah kami tempat pulang yang tenang," },
        { from: 113, to: 124, text: "penuh cinta, dan penuh kasih sayang-Nya." },
        { from: 158, to: Infinity, text: "Terima kasih telah menjadi bagian dari doa kami.", closing: true }
    ];

    // Each effect grows between the first two times and fades between the last two
    const FIREFLIES = [52, 64, 1e6, 1e6];
    const MOON = [66, 92, 1e6, 1e6];
    const NIGHT = [60, 88, 1e6, 1e6];
    const STARS = [70, 92, 1e6, 1e6];
    const PETALS = [138, 150, 1e6, 1e6];

    // Loudness of the song, four values per second, from 0 to 9
    const LOUDNESS = "200004324344321004424245220011100244441101131232100145342432211333211411332411206665554432223332232224566555444332244433321111364444776544234321120013754645876443454232410026455438666444334444100044443477444675566776678698834677888899989999988998778774679897674545256676466646475544475431443496863733556667776665875546898979866755766368677555452697976786578786644544544446544445643543656664757999898888858887766655769787846668665755565335897898776756989998787885887787756799888787745699999989877899799878788788979888568898889999899960000132113300000000001011000001002100235557679955678877899578899686587776767776877655898987987566786859778756577489999888977598898777777785877798766899875977888989888899966988";

    // Faces in the photo (share of its width and height): kept free of effects
    const FACES = [
        { x: 0.33, y: 0.23, r: 0.105 },
        { x: 0.697, y: 0.165, r: 0.105 }
    ];

    const IDLE_TIME = 6000;

    // How slowly a sentence dims away, in milliseconds.
    // The next sentence waits until the previous one is gone.
    const CAPTION_FADE = 2800;


    /* ========================================
       2. LAYERS
    ======================================== */

    function add(tag, className) {
        const element = document.createElement(tag);

        element.className = className;
        element.setAttribute("aria-hidden", "true");
        stage.appendChild(element);
        return element;
    }

    const night = add("canvas", "story-night");
    const glow = add("div", "story-glow");
    const shade = add("div", "story-shade");
    const canvas = add("canvas", "story-canvas");
    const caption = add("div", "story-caption");
    const ctx = canvas.getContext("2d");

    caption.removeAttribute("aria-hidden");
    caption.setAttribute("aria-live", "polite");

    let width = 0;
    let height = 0;
    let faces = [];
    let photoLeft = 0;
    let photoWidth = 0;
    let photoTop = 0;
    let photoHeight = 0;
    let customPhoto = false;

    // Where the faces are on the screen for "cover" and "contain"
    function locateFaces() {
        const boxWidth = photo.offsetWidth;
        const boxHeight = photo.offsetHeight;
        const style = getComputedStyle(photo);
        const ratioX = boxWidth / (photo.naturalWidth || 1086);
        const ratioY = boxHeight / (photo.naturalHeight || 1448);
        const scale = style.objectFit === "cover"
            ? Math.max(ratioX, ratioY)
            : Math.min(ratioX, ratioY);
        const imageWidth = (photo.naturalWidth || 1086) * scale;
        const imageHeight = (photo.naturalHeight || 1448) * scale;
        const position = style.objectPosition.split(" ").map(parseFloat);
        const left = photo.offsetLeft + (boxWidth - imageWidth) * position[0] / 100;
        const top = photo.offsetTop + (boxHeight - imageHeight) * position[1] / 100;

        photoLeft = left;
        photoWidth = imageWidth;
        photoTop = top;
        photoHeight = imageHeight;

        // In a photo chosen by the super admin the faces are elsewhere
        customPhoto = photo.classList.contains("is-custom");
        faces = (customPhoto ? [] : FACES).map(function (face) {
            return {
                x: left + face.x * imageWidth,
                y: top + face.y * imageHeight,
                r: face.r * imageWidth
            };
        });
    }

    // 0 on a face, 1 away from it
    function clearOfFaces(x, y) {
        return faces.reduce(function (value, face) {
            const distance = Math.hypot(x - face.x, y - face.y) / face.r;
            return Math.min(value, Math.max(0, Math.min(1, distance - 1)));
        }, 1);
    }

    // Dusk color, multiplied over the photo, a little lighter on the faces only.
    // The openings stay inside the face, so no halo appears around the head
    function paintNight() {
        const scale = 0.25;
        const brush = night.getContext("2d");

        night.width = Math.ceil(width * scale);
        night.height = Math.ceil(height * scale);
        brush.setTransform(scale, 0, 0, scale, 0, 0);

        const sky = brush.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, "rgba(22, 30, 74, 1)");
        sky.addColorStop(0.3, "rgba(52, 52, 112, 0.86)");
        sky.addColorStop(0.62, "rgba(96, 74, 120, 0.58)");
        sky.addColorStop(1, "rgba(40, 30, 66, 0.86)");
        brush.fillStyle = sky;
        brush.fillRect(0, 0, width, height);

        brush.globalCompositeOperation = "destination-out";
        faces.forEach(function (face) {
            const opening = brush.createRadialGradient(
                face.x, face.y, face.r * 0.2, face.x, face.y, face.r * 0.72
            );
            opening.addColorStop(0, "rgba(0, 0, 0, 0.5)");
            opening.addColorStop(1, "rgba(0, 0, 0, 0)");
            brush.fillStyle = opening;
            brush.fillRect(0, 0, width, height);
        });
    }

    function resize() {
        width = stage.clientWidth;
        height = stage.clientHeight;

        const ratio = Math.min(window.devicePixelRatio || 1, 1.75);

        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        locateFaces();
        paintNight();
    }


    /* ========================================
       3. CAPTIONS
    ======================================== */

    let activeLine = null;
    let hiddenSince = -Infinity;

    caption.style.setProperty("--fade", CAPTION_FADE + "ms");

    function updateCaption(time) {
        const line = STORY.find(function (item) {
            return time >= item.from && time < item.to;
        }) || null;

        if (line === activeLine) return;

        activeLine = line;

        if (caption.classList.contains("is-visible")) {
            caption.classList.remove("is-visible");
            hiddenSince = performance.now();
        }

        shade.classList.toggle("is-visible", Boolean(line));
        body.classList.toggle("is-closing", Boolean(line && line.closing));

        if (!line) return;

        // Let the previous sentence dim away completely first
        const wait = Math.max(0, CAPTION_FADE - (performance.now() - hiddenSince));

        setTimeout(function () {
            if (activeLine !== line) return;

            caption.textContent = line.text;

            if (line.closing) {
                const names = document.createElement("strong");

                names.textContent = "Amar & Mariam";
                caption.appendChild(names);
            }

            caption.classList.add("is-visible");
        }, wait);
    }


    /* ========================================
       4. MOON, FIREFLIES, STARS, PETALS, AND TOUCH HEARTS
    ======================================== */

    function random(min, max) {
        return min + Math.random() * (max - min);
    }

    function level(times, time) {
        const rise = (time - times[0]) / (times[1] - times[0]);
        const fall = 1 - (time - times[2]) / (times[3] - times[2] || 1);

        return Math.max(0, Math.min(1, rise, fall));
    }

    // Drawn once, then copied: much lighter than drawing glows every frame
    function sprite(size, paint) {
        const image = document.createElement("canvas");

        image.width = image.height = size;
        paint(image.getContext("2d"), size);
        return image;
    }

    const fireflyImage = sprite(64, function (brush) {
        const light = brush.createRadialGradient(32, 32, 0, 32, 32, 32);

        light.addColorStop(0, "rgba(255, 253, 220, 1)");
        light.addColorStop(0.09, "rgba(255, 238, 140, 0.95)");
        light.addColorStop(0.28, "rgba(240, 208, 84, 0.32)");
        light.addColorStop(1, "rgba(220, 200, 80, 0)");
        brush.fillStyle = light;
        brush.fillRect(0, 0, 64, 64);
    });

    // A quiet full moon with a small, soft glow
    const moonImage = sprite(300, function (brush) {
        const halo = brush.createRadialGradient(150, 150, 58, 150, 150, 148);

        halo.addColorStop(0, "rgba(255, 244, 210, 0.5)");
        halo.addColorStop(0.4, "rgba(255, 240, 200, 0.14)");
        halo.addColorStop(1, "rgba(255, 240, 200, 0)");
        brush.fillStyle = halo;
        brush.fillRect(0, 0, 300, 300);

        const disc = brush.createRadialGradient(132, 130, 8, 150, 150, 66);

        disc.addColorStop(0, "#fffdf2");
        disc.addColorStop(0.7, "#fbeecb");
        disc.addColorStop(1, "#ecd6a2");
        brush.fillStyle = disc;
        brush.beginPath();
        brush.arc(150, 150, 64, 0, 6.283);
        brush.fill();
        brush.clip();

        // Pale seas on the surface
        [[130, 128, 23, 0.8], [160, 116, 17, 0.8], [172, 150, 25, 0.85],
            [134, 168, 19, 0.75], [154, 186, 20, 0.55], [112, 150, 13, 1.3]].forEach(function (sea) {
            brush.save();
            brush.translate(sea[0], sea[1]);
            brush.scale(1, sea[3]);

            const tone = brush.createRadialGradient(0, 0, 0, 0, 0, sea[2]);

            tone.addColorStop(0, "rgba(190, 162, 108, 0.42)");
            tone.addColorStop(0.55, "rgba(190, 162, 108, 0.3)");
            tone.addColorStop(1, "rgba(190, 162, 108, 0)");
            brush.fillStyle = tone;
            brush.fillRect(-sea[2], -sea[2], sea[2] * 2, sea[2] * 2);
            brush.restore();
        });
    });

    const heart = new Path2D("M0 9C-13 0-9-10-3-9C-1-9 0-7 0-6C0-7 1-9 3-9C9-10 13 0 0 9Z");
    const petal = new Path2D("M0 9C-9 4-9-7-2-9C-1-7 1-7 2-9C9-7 9 4 0 9Z");
    const petalColors = ["#ee9db4", "#f6bccb", "#e27f9d", "#fbd5dd"];

    // Upper bodies in the photo, also kept free of fireflies
    const BODIES = [
        { x: 0.33, y: 0.4, r: 0.15 },
        { x: 0.72, y: 0.38, r: 0.15 }
    ];

    function createFirefly() {
        let x = 0;
        let y = 0;

        // Look for a place beside, between, or below the couple
        for (let i = 0; i < 25; i++) {
            x = random(0.02, 0.98) * width;
            y = random(0.14, 0.94) * height;

            // Unknown photo: stay low, near the feet and the ground
            const free = customPhoto ? y > height * 0.68 : clearOfFaces(x, y) === 1 && BODIES.every(function (part) {
                return Math.hypot(
                    x - photoLeft - part.x * photoWidth,
                    y - photoTop - part.y * photoHeight
                ) > part.r * photoWidth + 16;
            });

            if (free) break;
        }

        return {
            x: x / width,
            y: y / height,
            size: random(15, 34),
            reach: random(10, 26),
            pace: random(0.16, 0.4),
            phase: random(0, 6.28),
            blink: random(0.7, 1.3),
            order: Math.random()
        };
    }

    let fireflies = [];
    let petals = [];
    let stars = [];
    let hearts = [];
    let shooting = null;
    let nextShooting = 5;

    function fill() {
        const wide = width > 700;

        fireflies = Array.from({ length: wide ? 46 : 26 }, createFirefly);
        stars = Array.from({ length: wide ? 90 : 50 }, function () {
            return {
                x: Math.random(),
                y: Math.pow(Math.random(), 1.5) * 0.42,
                r: random(0.6, 1.7),
                phase: random(0, 6.28)
            };
        });
        petals = Array.from({ length: wide ? 30 : 18 }, function () {
            return {
                x: Math.random(),
                y: Math.random(),
                size: random(0.7, 1.3),
                speed: random(0.05, 0.1),
                phase: random(0, 6.28),
                spin: random(-1, 1),
                color: petalColors[Math.floor(Math.random() * 4)],
                order: Math.random()
            };
        });
    }

    function drawStars(amount, clock, delta) {
        ctx.fillStyle = "#fff6dc";
        stars.forEach(function (star) {
            const x = star.x * width;
            const y = star.y * height;

            ctx.globalAlpha = amount * clearOfFaces(x, y) *
                (1 - star.y / 0.46) * (0.45 + 0.55 * Math.sin(clock * 1.3 + star.phase));
            if (ctx.globalAlpha <= 0) return;

            ctx.beginPath();
            ctx.arc(x, y, star.r, 0, 6.283);
            ctx.fill();
        });

        // Now and then a shooting star crosses the top of the sky
        nextShooting -= delta * (amount > 0.7 ? 1 : 0);

        if (nextShooting <= 0) {
            shooting = { age: 0, x: random(0.25, 0.95), y: random(0.015, 0.07) };
            nextShooting = random(8, 13);
        }

        if (shooting) {
            shooting.age += delta / 1.3;

            const x = (shooting.x - shooting.age * 0.4) * width;
            const y = shooting.y * height + shooting.age * height * 0.07;
            const tail = ctx.createLinearGradient(x, y, x + 90, y - 20);

            tail.addColorStop(0, "rgba(255, 250, 225, 1)");
            tail.addColorStop(1, "rgba(255, 250, 225, 0)");
            ctx.globalAlpha = amount * Math.max(0, Math.sin(Math.min(shooting.age, 1) * Math.PI));
            ctx.strokeStyle = tail;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 90, y - 20);
            ctx.stroke();

            if (shooting.age >= 1) shooting = null;
        }
    }

    // Rises slowly between the couple; beside the photo on wide screens
    function drawMoon(amount) {
        if (!amount) return;

        const wide = width > height;
        const x = wide
            ? (photoLeft + photoWidth + width) / 2
            : customPhoto ? width * 0.84 : photoLeft + photoWidth * 0.515;
        const top = wide ? height * 0.24
            : customPhoto ? height * 0.2 : photoTop + photoHeight * 0.155;
        const radius = wide ? Math.min(width * 0.045, 58) : photoWidth * 0.05;
        const ease = 1 - Math.pow(1 - amount, 3);
        const size = radius * 300 / 64;

        ctx.globalAlpha = Math.min(1, amount * 1.6) * 0.96;
        ctx.drawImage(
            moonImage,
            x - size / 2,
            top + (1 - ease) * height * 0.13 - size / 2,
            size,
            size
        );
    }

    function drawFireflies(amount, clock) {
        fireflies.forEach(function (item) {
            // They appear one after another
            const share = Math.max(0, Math.min(1, (amount - item.order * 0.75) * 4));
            if (!share) return;

            const turn = clock * item.pace + item.phase;
            const x = item.x * width + Math.sin(turn) * item.reach + Math.sin(turn * 2.3) * 7;
            const y = item.y * height + Math.cos(turn * 1.4) * item.reach * 0.8;
            const light = Math.pow(0.5 + 0.5 * Math.sin(clock * item.blink + item.phase * 3), 1.6);

            ctx.globalAlpha = share * (0.08 + 0.92 * light) * clearOfFaces(x, y);
            if (ctx.globalAlpha > 0.01) {
                ctx.drawImage(fireflyImage, x - item.size / 2, y - item.size / 2, item.size, item.size);
            }
        });
    }

    function drawPetals(amount, clock, delta) {
        petals.forEach(function (item) {
            item.y += item.speed * delta;
            if (item.y > 1.05) {
                item.y = -0.05;
                item.x = Math.random();
            }

            const x = item.x * width + Math.sin(clock * 0.8 + item.phase) * 26;
            const y = item.y * height;
            const share = Math.max(0, Math.min(1, (amount - item.order * 0.75) * 4));

            ctx.globalAlpha = share * 0.88 * clearOfFaces(x, y);
            if (ctx.globalAlpha <= 0) return;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(item.phase + clock * item.spin);
            ctx.scale(item.size * (0.35 + 0.65 * Math.abs(Math.cos(clock + item.phase))), item.size);
            ctx.fillStyle = item.color;
            ctx.fill(petal);
            ctx.restore();
        });
    }

    function drawHearts(delta) {
        hearts = hearts.filter(function (item) {
            item.age += delta / item.life;
            if (item.age >= 1) return false;

            item.x += item.vx * delta;
            item.y += item.vy * delta;
            item.vy += 14 * delta;
            item.angle += item.spin * delta;

            ctx.save();
            ctx.globalAlpha = Math.min(1, (1 - item.age) * 1.6);
            ctx.translate(item.x, item.y);
            ctx.rotate(item.angle);
            ctx.scale(item.size, item.size);
            ctx.fillStyle = item.color;
            ctx.fill(item.isHeart ? heart : petal);
            ctx.restore();
            return true;
        });
    }

    function burst(x, y) {
        for (let i = 0; i < 9 && hearts.length < 90; i++) {
            const isHeart = i < 5;

            hearts.push({
                x: x,
                y: y,
                vx: random(-58, 58),
                vy: random(-105, -40),
                angle: random(-0.5, 0.5),
                spin: random(-1.2, 1.2),
                size: random(0.7, isHeart ? 1.5 : 1.1),
                life: random(1.5, 2.5),
                age: 0,
                isHeart: isHeart,
                color: isHeart
                    ? ["#ff8fa8", "#ffd48a", "#fff0e0"][i % 3]
                    : petalColors[i % 4]
            });
        }
    }


    /* ========================================
       5. ANIMATION LOOP
    ======================================== */

    let frame = 0;
    let last = 0;
    let started = false;
    let glowLevel = 0;
    let nightLevel = 0;

    function follow(current, target, delta, speed) {
        return current + (target - current) * Math.min(1, delta * speed);
    }

    function draw(now) {
        const delta = Math.min((now - last) / 1000, 0.05);
        const clock = now / 1000;
        const time = audio.currentTime;

        last = now;

        // The light follows how loud the song is
        const loudness = audio.paused
            ? 0.15
            : Number(LOUDNESS[Math.floor(time * 4)] || 0) / 9;

        glowLevel = follow(glowLevel, loudness, delta, 3.2);
        nightLevel = follow(nightLevel, level(NIGHT, time), delta, 1.5);

        // Hardly visible in the black-and-white part, stronger afterwards
        glow.style.opacity = ((0.12 + 0.5 * level([46, 54, 1e6, 1e6], time)) * glowLevel).toFixed(3);
        glow.style.transform = `scale(${(1 + glowLevel * 0.12).toFixed(3)})`;
        night.style.opacity = (nightLevel * 0.66).toFixed(3);

        if (!reduceMotion) {
            ctx.clearRect(0, 0, width, height);
            drawStars(level(STARS, time), clock, delta);
            drawMoon(level(MOON, time));
            drawFireflies(level(FIREFLIES, time), clock);
            drawPetals(level(PETALS, time), clock, delta);
            drawHearts(delta);
            ctx.globalAlpha = 1;
        }

        updateCaption(time);
        frame = requestAnimationFrame(draw);
    }

    function run() {
        cancelAnimationFrame(frame);

        // Save battery while the tab is in the background
        if (!started || document.hidden) return;

        last = performance.now();
        frame = requestAnimationFrame(draw);
    }

    function begin() {
        if (started) return;

        started = true;
        resize();
        fill();
        run();
        wake();
    }

    if (!photo.complete) {
        photo.addEventListener("load", function () {
            if (started) resize();
        });
    }

    window.addEventListener("resize", function () {
        if (!started) return;

        resize();
        fireflies = fireflies.map(createFirefly);
    });
    document.addEventListener("mulaiMusikHalamanTiga", begin);
    audio.addEventListener("play", begin);


    /* ========================================
       6. CINEMA MODE
       The controls fade away while the music plays
       and return as soon as the screen is touched
    ======================================== */

    let idleTimer = 0;

    function wake() {
        body.classList.remove("is-cinema");
        clearTimeout(idleTimer);

        idleTimer = setTimeout(function () {
            const busy =
                audio.paused ||
                switcher?.classList.contains("is-open") ||
                document.querySelector(".music-panel :focus-visible, .music-switcher :focus-visible");

            if (busy) wake();
            else body.classList.add("is-cinema");
        }, IDLE_TIME);
    }

    ["pointerdown", "pointermove", "keydown"].forEach(function (name) {
        document.addEventListener(name, function () {
            if (started) wake();
        }, { passive: true });
    });
    audio.addEventListener("pause", wake);

    stage.addEventListener("pointerdown", function (event) {
        if (!started || reduceMotion || event.target.closest(".music-panel")) return;

        burst(event.clientX, event.clientY);
    });


    /* ========================================
       7. KEEP THE SCREEN ON WHILE THE SONG PLAYS
    ======================================== */

    let screenLock = null;

    async function keepScreenOn() {
        try {
            if (audio.paused || document.hidden || screenLock) return;

            screenLock = await navigator.wakeLock.request("screen");
            screenLock.addEventListener("release", function () {
                screenLock = null;
            });

            // The song may have stopped while waiting
            if (audio.paused) screenLock?.release();
        } catch (error) {
            // Not supported or refused, for example in battery saver mode
            screenLock = null;
        }
    }

    audio.addEventListener("play", keepScreenOn);
    audio.addEventListener("pause", function () {
        screenLock?.release();
    });
    document.addEventListener("visibilitychange", function () {
        run();
        keepScreenOn();
    });

    // The song may already be playing. Last, because everything above
    // must be ready first
    if (!audio.paused) {
        begin();
        keepScreenOn();
    }
})();
