
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. GET MUSIC SWITCHER MENU ELEMENTS
    // ==========================================

    const musicSwitcher = document.querySelector(".music-switcher");
    const musicSwitcherToggle = document.getElementById("musicSwitcherToggle");

    if (!musicSwitcher || !musicSwitcherToggle) {
        console.error("Music Switcher menu not found!");
        return;
    }

    // ==========================================
    // 2. OPEN AND CLOSE THE MENU
    // ==========================================

    musicSwitcherToggle.onclick = function (event) {

        event.preventDefault();
        event.stopPropagation();

        musicSwitcher.classList.toggle("is-open");

        const isOpen = musicSwitcher.classList.contains("is-open");

        musicSwitcherToggle.setAttribute("aria-expanded", isOpen);

        console.log("Menu status:", isOpen);
    };

    // ==========================================
    // 3. CLOSE MENU WHEN CLICKING OUTSIDE
    // ==========================================

    document.addEventListener("click", function (event) {

        if (!musicSwitcher.contains(event.target)) {

            musicSwitcher.classList.remove("is-open");

            musicSwitcherToggle.setAttribute(
                "aria-expanded",
                "false"
            );
        }

    });

    // ==========================================
    // 4. CLOSE MENU USING ESCAPE KEY
    // ==========================================

    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape") {

            musicSwitcher.classList.remove("is-open");

            musicSwitcherToggle.setAttribute(
                "aria-expanded",
                "false"
            );
        }

    });

    // ==========================================
    // 5. INITIAL MENU STATE
    // ==========================================

    musicSwitcherToggle.setAttribute("aria-expanded", "false");

});
