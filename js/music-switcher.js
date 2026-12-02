
document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // 1. ELEMENT MUSIC SWITCHER
    // =========================================

    const musicSwitcher = document.querySelector(".music-switcher");
    const musicSwitcherToggle = document.getElementById("musicSwitcherToggle");

    if (!musicSwitcher || !musicSwitcherToggle) {
        console.error("Music Switcher menu tidak ditemukan!");
        return;
    }


    // =========================================
    // 2. KONFIGURASI ADMIN
    // =========================================

    // URL otomatis menyesuaikan Live Server dan GitHub Pages
    const adminURL = new URL(
        "./admin/index.html",
        window.location.href
    ).href;

    // Waktu menahan CD untuk membuka popup admin
    const LONG_PRESS_DURATION = 3000;

    let longPressTimer = null;
    let longPressTriggered = false;


    // =========================================
    // 3. CSS POPUP ADMIN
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
    // 4. MEMBUAT POPUP ADMIN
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
    // 5. ELEMENT POPUP
    // =========================================

    const adminCloseButton = adminOverlay.querySelector(
        ".admin-access-close"
    );

    const adminSlider = adminOverlay.querySelector(
        ".admin-slider"
    );


    // =========================================
    // 6. FUNGSI MEMBUKA POPUP ADMIN
    // =========================================

    function openAdminPrompt() {

        adminOverlay.classList.add("active");

        adminSlider.value = 0;

        document.body.style.overflow = "hidden";

    }


    // =========================================
    // 7. FUNGSI MENUTUP POPUP ADMIN
    // =========================================

    function closeAdminPrompt() {

        adminOverlay.classList.remove("active");

        adminSlider.value = 0;

        document.body.style.overflow = "";

    }


    // =========================================
    // 8. TUTUP POPUP DENGAN TOMBOL X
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

    console.log("Nilai slider:", adminSlider.value);

    if (Number(adminSlider.value) >= 90) {

        adminSlider.value = 100;

        console.log("Membuka halaman admin:", adminURL);

        window.location.assign(adminURL);

    }

});

   


    // =========================================
    // 10. MENUTUP POPUP JIKA KLIK DI LUAR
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
    // 11. MENUTUP POPUP DENGAN TOMBOL ESC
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
    // 12. MULAI TIMER SAAT CD DITEKAN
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
    // 13. MEMBATALKAN TIMER
    // =========================================

    function cancelLongPress() {

        clearTimeout(longPressTimer);

        longPressTimer = null;

    }


    // =========================================
    // 14. EVENT SAAT CD DITEKAN
    // =========================================

    musicSwitcherToggle.addEventListener(
        "pointerdown",
        function (event) {

            // Hanya tombol utama mouse atau sentuhan
            if (event.button !== 0) {
                return;
            }

            startLongPress();

        }
    );


    // =========================================
    // 15. EVENT SAAT CD DILEPAS
    // =========================================

    document.addEventListener(
        "pointerup",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 16. EVENT SAAT SENTUHAN DIBATALKAN
    // =========================================

    document.addEventListener(
        "pointercancel",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 17. EVENT SAAT POINTER KELUAR DARI CD
    // =========================================

    musicSwitcherToggle.addEventListener(
        "pointerleave",
        function () {

            cancelLongPress();

        }
    );


    // =========================================
    // 18. KLIK BIASA CD
    // =========================================

    musicSwitcherToggle.addEventListener(
        "click",
        function (event) {

            // Jika sebelumnya menahan CD,
            // jangan jalankan menu musik.
            if (longPressTriggered) {

                event.preventDefault();
                event.stopPropagation();

                longPressTriggered = false;

                return;

            }

            // Klik biasa tetap membuka/menutup menu musik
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
    // 19. KLIK DI LUAR MENU MUSIK
    // =========================================

    document.addEventListener(
        "click",
        function (event) {

            // Jangan menutup popup saat berinteraksi
            // dengan isi popup admin.
            if (adminOverlay.contains(event.target)) {
                return;
            }

            // Jika klik di luar music switcher,
            // tutup menu musik.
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
    // 20. KONDISI AWAL MENU MUSIK
    // =========================================

    musicSwitcherToggle.setAttribute(
        "aria-expanded",
        musicSwitcher.classList.contains("is-open")
            ? "true"
            : "false"
    );


    console.log("Music Switcher dan akses admin berhasil dimuat.");

});
