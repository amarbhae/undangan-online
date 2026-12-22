
document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // 1. MUSIC SWITCHER ELEMENTS
    // =========================================

    const musicSwitcher = document.querySelector(".music-switcher");
    const musicSwitcherToggle = document.getElementById("musicSwitcherToggle");

    if (!musicSwitcher || !musicSwitcherToggle) {
        console.error("Music Switcher menu tidak ditemukan!");
        return;
    }


    // Keep the guest name when moving between the three pages
    const guestName = new URLSearchParams(window.location.search).get("to");

    if (guestName) {
        musicSwitcher.querySelectorAll(".music-page-link").forEach(function (link) {
            const url = new URL(link.getAttribute("href"), window.location.href);

            url.searchParams.set("to", guestName);
            link.href = url.href;
        });
    }


    // =========================================
    // 2. ADMIN CONFIGURATION
    // =========================================

    // The URL adapts automatically to Live Server and GitHub Pages
    const adminURL = new URL(
        "./admin/index.html",
        window.location.href
    ).href;

    // How long to hold the CD to open the admin popup
    const LONG_PRESS_DURATION = 3000;

    let longPressTimer = null;
    let longPressTriggered = false;


    // =========================================
    // 3. ADMIN POPUP CSS
    // =========================================

    const adminStyle = document.createElement("style");

    adminStyle.textContent = `
        .admin-access-overlay {
            position: fixed;
            inset: 0;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(30, 22, 16, 0.65);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);

            opacity: 0;
            visibility: hidden;
            pointer-events: none;

            transition:
                opacity 0.3s ease,
                visibility 0.3s ease;
        }

        .admin-access-overlay.active {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
        }

        .admin-access-popup {
            position: relative;
            width: 100%;
            max-width: 360px;
            padding: 30px 24px;
            border-radius: 20px;

            background: #f8f1e7;
            color: #5b4636;

            text-align: center;
            font-family: Georgia, "Times New Roman", serif;

            box-shadow: 0 15px 45px rgba(0, 0, 0, 0.25);

            transform: translateY(20px) scale(0.96);
            transition: transform 0.3s ease;
        }

        .admin-access-overlay.active .admin-access-popup {
            transform: translateY(0) scale(1);
        }

        .admin-access-close {
            position: absolute;
            top: 10px;
            right: 14px;

            width: 32px;
            height: 32px;

            border: none;
            background: transparent;

            color: #5b4636;
            font-size: 26px;
            line-height: 1;

            cursor: pointer;
        }

        .admin-access-icon {
            font-size: 35px;
            margin-bottom: 10px;
        }

        .admin-access-title {
            margin: 0 0 10px;
            font-size: 23px;
            font-weight: normal;
        }

        .admin-access-description {
            margin: 0 0 22px;
            font-size: 14px;
            line-height: 1.7;
        }

        .admin-slider-container {
            position: relative;
            width: 100%;
            height: 54px;

            border-radius: 50px;
            background: #e5d5c3;

            overflow: hidden;
            user-select: none;
            -webkit-user-select: none;
        }

        .admin-slider-text {
            position: absolute;
            inset: 0;

            display: flex;
            align-items: center;
            justify-content: center;

            font-size: 13px;
            letter-spacing: 0.3px;

            color: #806b58;
            pointer-events: none;
        }

        .admin-slider {
            position: absolute;
            inset: 0;

            width: 100%;
            height: 100%;

            margin: 0;
            padding: 0;

            appearance: none;
            -webkit-appearance: none;

            background: transparent;
            outline: none;

            cursor: grab;
            z-index: 2;
        }

        .admin-slider:active {
            cursor: grabbing;
        }

        .admin-slider::-webkit-slider-thumb {
            appearance: none;
            -webkit-appearance: none;

            width: 48px;
            height: 48px;

            border-radius: 50%;
            border: 2px solid #f8f1e7;

            background: #5b4636;

            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);

            cursor: grab;
        }

        .admin-slider::-moz-range-thumb {
            width: 44px;
            height: 44px;

            border-radius: 50%;
            border: 2px solid #f8f1e7;

            background: #5b4636;

            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);

            cursor: grab;
        }

        .admin-access-note {
            margin-top: 16px;
            font-size: 11px;
            line-height: 1.6;
            opacity: 0.75;
        }

        @media (max-width: 480px) {
            .admin-access-popup {
                max-width: 320px;
                padding: 28px 20px;
            }

            .admin-access-title {
                font-size: 21px;
            }
        }
    `;

    document.head.appendChild(adminStyle);


    // =========================================
    // 4. CREATE THE ADMIN POPUP
    // =========================================

    const adminOverlay = document.createElement("div");

    adminOverlay.className = "admin-access-overlay";

    adminOverlay.innerHTML = `
        <div class="admin-access-popup">

            <button
                type="button"
                class="admin-access-close"
                aria-label="Tutup popup"
            >
                &times;
            </button>

            <div class="admin-access-icon">
                ♡
            </div>

            <h2 class="admin-access-title">
                Akses Admin
            </h2>

            <p class="admin-access-description">
                Geser tombol ke kanan untuk membuka
                halaman admin undangan.
            </p>

            <div class="admin-slider-container">

                <div class="admin-slider-text">
                    Geser ke kanan&nbsp; →
                </div>

                <input
                    type="range"
                    class="admin-slider"
                    min="0"
                    max="100"
                    value="0"
                    aria-label="Geser untuk masuk admin"
                >

            </div>

            <p class="admin-access-note">
                Akses ini hanya membuka halaman login admin.
            </p>

        </div>
    `;

    document.body.appendChild(adminOverlay);


    // =========================================
    // 5. POPUP ELEMENTS
    // =========================================

    const adminCloseButton = adminOverlay.querySelector(
        ".admin-access-close"
    );

    const adminSlider = adminOverlay.querySelector(
        ".admin-slider"
    );


    // =========================================
    // 6. FUNCTION TO OPEN THE ADMIN POPUP
    // =========================================

    function openAdminPrompt() {

        adminOverlay.classList.add("active");

        adminSlider.value = 0;

        document.body.style.overflow = "hidden";

    }


    // =========================================
    // 7. FUNCTION TO CLOSE THE ADMIN POPUP
    // =========================================

    function closeAdminPrompt() {

        adminOverlay.classList.remove("active");

        adminSlider.value = 0;

        document.body.style.overflow = "";

    }


    // =========================================
    // 8. CLOSE THE POPUP WITH THE X BUTTON
    // =========================================

    adminCloseButton.addEventListener(
        "click",
        function (event) {

            event.preventDefault();
            event.stopPropagation();

            closeAdminPrompt();

        }
    );


adminSlider.addEventListener("input", function () {

    if (Number(adminSlider.value) >= 90) {

        adminSlider.value = 100;

        console.log("Membuka halaman admin:", adminURL);

        window.location.assign(adminURL);

    }

});

   


    // =========================================
    // 10. CLOSE THE POPUP WHEN CLICKING OUTSIDE
    // =========================================

    adminOverlay.addEventListener(
        "click",
        function (event) {

            if (event.target === adminOverlay) {

                closeAdminPrompt();

            }

        }
    );


    // =========================================
    // 11. CLOSE THE POPUP WITH THE ESC KEY
    // =========================================

    document.addEventListener(
        "keydown",
        function (event) {

            if (event.key === "Escape") {

                closeAdminPrompt();

            }

        }
    );


    // =========================================
    // 12. START THE TIMER WHEN THE CD IS PRESSED
    // =========================================

    function startLongPress() {

        clearTimeout(longPressTimer);

        longPressTriggered = false;

        longPressTimer = setTimeout(
            function () {

                longPressTriggered = true;

                openAdminPrompt();

            },
            LONG_PRESS_DURATION
        );

    }


    // =========================================
    // 13. CANCEL THE TIMER
    // =========================================

    function cancelLongPress() {

        clearTimeout(longPressTimer);

        longPressTimer = null;

    }


    // =========================================
    // 14. CD PRESS EVENT
    // =========================================

    musicSwitcherToggle.addEventListener(
        "pointerdown",
        function (event) {

            // Primary mouse button or touch only
            if (event.button !== 0) {
                return;
            }

            startLongPress();

        }
    );


    // =========================================
    // 15. CD RELEASE EVENT
    // =========================================

    document.addEventListener(
        "pointerup",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 16. TOUCH CANCEL EVENT
    // =========================================

    document.addEventListener(
        "pointercancel",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 17. POINTER LEAVES THE CD EVENT
    // =========================================

    musicSwitcherToggle.addEventListener(
        "pointerleave",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 18. NORMAL CD CLICK
    // =========================================

    musicSwitcherToggle.addEventListener(
        "click",
        function (event) {

            // If the CD was just held down,
            // do not run the music menu.
            if (longPressTriggered) {

                event.preventDefault();
                event.stopPropagation();

                longPressTriggered = false;

                return;

            }

            // A normal click still opens/closes the music menu
            const isOpen = musicSwitcher.classList.toggle(
                "is-open"
            );

            musicSwitcherToggle.setAttribute(
                "aria-expanded",
                isOpen ? "true" : "false"
            );

        }
    );


    // =========================================
    // 19. CLICK OUTSIDE THE MUSIC MENU
    // =========================================

    document.addEventListener(
        "click",
        function (event) {

            // Do not close the popup while interacting
            // with the admin popup content.
            if (adminOverlay.contains(event.target)) {
                return;
            }

            // If the click is outside the music switcher,
            // close the music menu.
            if (!musicSwitcher.contains(event.target)) {

                musicSwitcher.classList.remove("is-open");

                musicSwitcherToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        }
    );


    // =========================================
    // 20. INITIAL MUSIC MENU STATE
    // =========================================

    musicSwitcherToggle.setAttribute(
        "aria-expanded",
        musicSwitcher.classList.contains("is-open")
            ? "true"
            : "false"
    );


    console.log("Music Switcher dan akses admin berhasil dimuat.");

});
