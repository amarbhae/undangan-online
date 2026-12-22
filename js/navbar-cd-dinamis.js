
/* =========================================================
   DYNAMIC NAVBAR + CD
   FOR THE FIRST AND SECOND INVITATIONS
========================================================= */

(function () {
    "use strict";

    const body = document.body;
    let ticking = false;

    function updateNavbarCD() {
        const scrollTop =
            window.pageYOffset ||
            document.documentElement.scrollTop;

        const windowHeight = window.innerHeight;

        const documentHeight = Math.max(
            document.documentElement.scrollHeight,
            body.scrollHeight
        );

        // Detect the end of the page
        const reachedEnd =
            scrollTop + windowHeight >= documentHeight - 45;

        body.classList.toggle(
            "invitation-at-end",
            reachedEnd
        );

        if (reachedEnd) {
            const watermark = document.querySelector(
                ".watermark-undangan"
            );

            if (watermark) {
                const rect = watermark.getBoundingClientRect();

                const distance =
                    windowHeight - rect.top + 12;

                body.style.setProperty(
                    "--dynamic-controls-bottom",
                    Math.max(64, distance) + "px"
                );
            } else {
                body.style.setProperty(
                    "--dynamic-controls-bottom",
                    "72px"
                );
            }
        }

        ticking = false;
    }

    function requestUpdate() {
        if (!ticking) {
            requestAnimationFrame(updateNavbarCD);
            ticking = true;
        }
    }

    window.addEventListener(
        "scroll",
        requestUpdate,
        { passive: true }
    );

    window.addEventListener("resize", requestUpdate);
    window.addEventListener("load", requestUpdate);

    setTimeout(requestUpdate, 500);
    setTimeout(requestUpdate, 1500);
    setTimeout(requestUpdate, 3000);

    if ("ResizeObserver" in window) {
        const observer = new ResizeObserver(requestUpdate);
        observer.observe(document.documentElement);
    }

    requestUpdate();

})();
