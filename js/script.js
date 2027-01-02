const openInvitation = document.getElementById("openInvitation");
const cover = document.getElementById("cover");
const mainContent = document.getElementById("mainContent");
const weddingMusic = document.getElementById("weddingMusic");
const scrollHint = document.getElementById("scrollHint");

/* ========================================
   DATA FROM CONFIG
======================================== */

const config = weddingConfig;


/* ========================================
   ACTIVE PAGE
======================================== */

let currentPage = 0;

/* ========================================
   BRIDE AND GROOM DATA
======================================== */

// Names on the cover
document.getElementById("coverGroom").textContent =
    config.pria.panggilan;

document.getElementById("coverBride").textContent =
    config.wanita.panggilan;


// Names on the main page
document.getElementById("heroGroom").textContent =
    config.pria.panggilan;

document.getElementById("heroBride").textContent =
    config.wanita.panggilan;


// Full names
document.getElementById("groomName").textContent =
    config.pria.nama;

document.getElementById("brideName").textContent =
    config.wanita.nama;


// Parents
document.getElementById("groomParents").innerHTML =
    "Putra dari<br>" +
    config.pria.orangTua;

document.getElementById("brideParents").innerHTML =
    "Putri dari<br>" +
    config.wanita.orangTua;


/* ========================================
   WEDDING CEREMONY DATA
======================================== */

document.getElementById("akadTanggal").textContent =
    config.akad.tanggal;

document.getElementById("akadWaktu").textContent =
    config.akad.waktu;

document.getElementById("akadTempat").textContent =
    config.akad.tempat;

document.getElementById("akadAlamat").textContent =
    config.akad.alamat;


/* ========================================
   RECEPTION DATA
======================================== */

document.getElementById("resepsiTanggal").textContent =
    config.resepsi.tanggal;

document.getElementById("resepsiWaktu").textContent =
    config.resepsi.waktu;

document.getElementById("resepsiTempat").textContent =
    config.resepsi.tempat;

document.getElementById("resepsiAlamat").textContent =
    config.resepsi.alamat;


/* ========================================
   POPULATE BRIDE AND GROOM DATA
======================================== */

const coupleNames = document.querySelectorAll(
    ".hero h2, .closing h2"
);


/* ========================================
   PLAY THE MUSIC, ALSO AFTER A FAILED LOAD
======================================== */

const MUSIC_RETRIES = 4;

let musicWanted = false;
let musicFailures = 0;

function playWeddingMusic() {
    musicWanted = true;
    weddingMusic.volume = 0.5;

    // The load may have failed even before this script was running
    if (weddingMusic.networkState === weddingMusic.NETWORK_NO_SOURCE) {
        weddingMusic.load();
    }

    weddingMusic.play().catch(function(error) {
        // Usually the browser that wants a touch first
        console.log("Musik belum dapat diputar:", error);
    });
}

if (weddingMusic) {
    const musicSource = weddingMusic.querySelector("source");
    const musicAddress = musicSource.src;
    let resumeAt = 0;

    // The connection dropped: load the file again and continue
    const reloadMusic = function() {
        if (musicFailures >= MUSIC_RETRIES) return;

        musicFailures += 1;

        setTimeout(function() {
            resumeAt = weddingMusic.currentTime || resumeAt;
            weddingMusic.src = musicAddress + "?ulang=" + Date.now();
            weddingMusic.load();

            if (musicWanted) playWeddingMusic();
        }, musicFailures * 1000);
    };

    musicSource.addEventListener("error", reloadMusic);
    weddingMusic.addEventListener("error", reloadMusic);

    weddingMusic.addEventListener("loadedmetadata", function() {
        if (resumeAt) weddingMusic.currentTime = resumeAt;
        resumeAt = 0;
    });

    weddingMusic.addEventListener("playing", function() {
        musicFailures = 0;
    });
}


/* ========================================
   OPEN INVITATION + MUSIC
======================================== */

function bukaHalamanUndangan(withAnimation) {
    if (cover) {
        if (withAnimation === true && window.playCoverExit) {
            window.playCoverExit(cover);
        } else {
            cover.style.display = "none";
        }
    }

    const cdSwitch = document.getElementById("cdSwitch");

    if (cdSwitch) {
        cdSwitch.style.display = "flex";
    }

    if (mainContent) {
        mainContent.style.display = "block";
    }

    if (scrollHint) {
        scrollHint.style.display = "flex";
    }

    currentPage = 0;
    updateSlideAnimation();

    window.scrollTo({
        top: 0,
        behavior: "auto"
    });

    if (weddingMusic) {
        playWeddingMusic();
    }
}

// Start music when the user interacts with the page
function mulaiMusik() {
    if (weddingMusic && weddingMusic.paused) {
        playWeddingMusic();
    }
}

/* Try to play music automatically when navigating to the second page */
const paramsMusik = new URLSearchParams(window.location.search);

if (paramsMusik.get("buka") === "1" && weddingMusic) {
    playWeddingMusic();
}

// Marker
document.addEventListener("click", mulaiMusik, { once: true });
document.addEventListener("touchstart", mulaiMusik, { once: true });

// The Open Invitation button remains functional
if (openInvitation) {
    openInvitation.addEventListener("click", function() {
        bukaHalamanUndangan(true);
    });
}


/* ========================================
   COUNTDOWN
======================================== */

const weddingDate =
    new Date(
        config.acara.tanggalCountdown
    ).getTime();


const countdown =
    setInterval(function () {

        const now =
            new Date().getTime();

        const distance =
            weddingDate - now;


        const days =
            Math.floor(
                distance /
                (1000 * 60 * 60 * 24)
            );


        const hours =
            Math.floor(
                (distance %
                    (1000 * 60 * 60 * 24)) /
                (1000 * 60 * 60)
            );


        const minutes =
            Math.floor(
                (distance %
                    (1000 * 60 * 60)) /
                (1000 * 60)
            );


        const seconds =
            Math.floor(
                (distance %
                    (1000 * 60)) /
                1000
            );


        document.getElementById("days").innerText =
            String(Math.max(days, 0)).padStart(2, "0");

        document.getElementById("hours").innerText =
            String(Math.max(hours, 0)).padStart(2, "0");

        document.getElementById("minutes").innerText =
            String(Math.max(minutes, 0)).padStart(2, "0");

        document.getElementById("seconds").innerText =
            String(Math.max(seconds, 0)).padStart(2, "0");


        if (distance < 0) {

            clearInterval(countdown);

            document.getElementById("days").innerText = "00";

            document.getElementById("hours").innerText = "00";

            document.getElementById("minutes").innerText = "00";

            document.getElementById("seconds").innerText = "00";

        }

    }, 1000);


/* ========================================
   GUEST NAME FROM URL
======================================== */

const urlParams =
    new URLSearchParams(
        window.location.search
    );


const guestName =
    urlParams.get("to");


if (guestName) {
    const guestElement = document.querySelector(".guest");

    if (guestElement) {
        guestElement.innerHTML =
            "Kepada Yth.<br>" +
            "Bapak/Ibu/Saudara/i<br>" +
            "<strong></strong>";

        guestElement.querySelector("strong").textContent =
            guestName.replace(/\+/g, " ");
    }

    // Prefill the guestbook name (the guest can still change it)
    const guestNameInput = document.getElementById("guestName");

    if (guestNameInput) {
        guestNameInput.value = guestName.replace(/\+/g, " ").slice(0, 60);
    }
}

/* ========================================
   CONTINUOUS SLIDE SYSTEM
======================================== */

const slidePages = document.querySelectorAll(
    "#mainContent .hero, #mainContent .section"
);


/* ========================================
   ADD SLIDE CLASS
======================================== */

slidePages.forEach(function(page) {

    page.classList.add("slide-page");

});

// If opened through the CD button, display the main page immediately
const paramsBuka = new URLSearchParams(window.location.search);

if (paramsBuka.get("buka") === "1") {
    bukaHalamanUndangan();
}


/* ========================================
   UPDATE SECTION EFFECTS
======================================== */

function updateSlideAnimation() {

    slidePages.forEach(function(page, index) {

        page.classList.remove(
            "active",
            "before",
            "after"
        );


        if (index === currentPage) {

            page.classList.add("active");

        }


        else if (index < currentPage) {

            page.classList.add("before");

        }


        else {

            page.classList.add("after");

        }

    });

}


/* ========================================
   DETECT VISIBLE SECTION
======================================== */

function cekHalamanAktif() {

    const posisiTengah =
        window.innerHeight / 2;


    let halamanTerbaik = 0;

    let jarakTerkecil =
        Infinity;


    slidePages.forEach(function(page, index) {

        // Skip sections that are not displayed (for example an empty gallery)
        if (page.hidden) return;

        const rect =
            page.getBoundingClientRect();


        const tengahSection =
            rect.top + (rect.height / 2);


        const jarak =
            Math.abs(
                tengahSection - posisiTengah
            );


        if (jarak < jarakTerkecil) {

            jarakTerkecil = jarak;

            halamanTerbaik = index;

        }

    });


    if (halamanTerbaik !== currentPage) {
        currentPage = halamanTerbaik;

        updateSlideAnimation();
    }

}


/* ========================================
   NORMAL SCROLL
======================================== */

window.addEventListener(
    "scroll",
    cekHalamanAktif
);

/* ========================================
   NORMAL SCROLL
======================================== */

window.addEventListener("scroll", function () {

    if (!scrollHint) return;

    if (window.scrollY <= 10 && currentPage === 0) {

        scrollHint.style.display = "flex";

    } else {

        scrollHint.style.display = "none";

    }

});


/* ========================================
   INITIAL POSITION
======================================== */

updateSlideAnimation();


/* Repeating digital letter animation on the button */

const invitationButton = document.getElementById("openInvitation");

if (invitationButton) {
    const buttonText = "BUKA UNDANGAN";

    invitationButton.innerHTML = [...buttonText]
        .map((letter, index) => {
            const character = letter === " " ? "&nbsp;" : letter;

            return `<span class="digital-letter" style="animation-delay:${index * 0.12}s">${character}</span>`;
        })
        .join("");
}


/* ========================================
   GREETING BUTTON ON A SLOW CONNECTION
   guestbook.js waits for the files of Firebase. A tap before
   that is remembered instead of doing nothing.
======================================== */

const greetingButton = document.getElementById("toggleGuestbook");
const greetingButtonText = document.getElementById("toggleGuestbookText");

if (greetingButton && greetingButtonText) {
    const usualText = greetingButtonText.textContent;
    let greetingTimer = null;
    let greetingFailed = false;

    greetingButton.addEventListener("click", function () {
        if (window.guestbookReady) return;

        // Loading the page again is the only way to get the missing files
        if (greetingFailed) {
            const address = new URL(window.location.href);

            address.searchParams.set("buka", "1");
            address.hash = "guestbook";

            history.replaceState(null, "", address);
            window.location.reload();
            return;
        }

        if (greetingTimer) return;

        greetingButtonText.textContent = "MEMUAT, MOHON TUNGGU...";

        greetingTimer = setTimeout(function () {
            greetingFailed = true;
            greetingButtonText.textContent = "GAGAL MEMUAT, KETUK UNTUK COBA LAGI";
        }, 15000);
    });

    window.addEventListener("guestbookready", function () {
        if (!greetingTimer) return;

        clearTimeout(greetingTimer);
        greetingButtonText.textContent = usualText;

        // Do not move the page when the guest is already reading elsewhere
        const place = greetingButton.getBoundingClientRect();
        const isVisible = place.bottom > 0 && place.top < window.innerHeight;

        if (!greetingFailed && isVisible) greetingButton.click();
    });
}


/* ========================================
   DIGITAL CARD BUTTON
======================================== */

const toggleDigitalCard = document.getElementById("toggleDigitalCard");
const digitalCardContent = document.getElementById("digitalCardContent");
const toggleDigitalCardText = document.getElementById("toggleDigitalCardText");
const digitalCardArrow = document.getElementById("digitalCardArrow");

// Open or close a panel with a smooth height animation
window.slidePanel = function (panel, open) {
    if (panel.slideAnimation) panel.slideAnimation.cancel();

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion || !panel.animate) {
        panel.hidden = !open;
        return;
    }

    panel.hidden = false;

    const full = panel.offsetHeight + "px";
    const closed = { height: "0px", opacity: 0, overflow: "clip" };
    const opened = { height: full, opacity: 1, overflow: "clip" };

    const animation = panel.animate(
        open ? [closed, opened] : [opened, closed],
        { duration: open ? 650 : 420, easing: "cubic-bezier(.22,.8,.3,1)" }
    );

    panel.slideAnimation = animation;

    animation.onfinish = function () {
        panel.hidden = !open;
        panel.slideAnimation = null;
    };
};

function setDigitalCard(open) {
    window.slidePanel(digitalCardContent, open);

    toggleDigitalCard.classList.toggle("is-open", open);
    toggleDigitalCard.setAttribute("aria-expanded", String(open));

    if (toggleDigitalCardText) {
        toggleDigitalCardText.textContent = open
            ? "TUTUP KARTU DIGITAL"
            : "BUKA KARTU DIGITAL";
    }

    if (digitalCardArrow) {
        digitalCardArrow.textContent = open ? "↑" : "↓";
    }
}

// Digital card open and close button
if (toggleDigitalCard && digitalCardContent) {
    toggleDigitalCard.addEventListener("click", function () {
        setDigitalCard(
            toggleDigitalCard.getAttribute("aria-expanded") !== "true"
        );
    });

    // Close the card once the visitor has scrolled back up past it.
    // It is already below the screen by then, so the page never jumps.
    window.addEventListener("scroll", function () {
        if (toggleDigitalCard.getAttribute("aria-expanded") !== "true") return;

        if (toggleDigitalCard.getBoundingClientRect().top > window.innerHeight) {
            setDigitalCard(false);
        }
    }, { passive: true });
}


/* ========================================
   GOOGLE MAPS BUTTON
======================================== */

const mapsUrl = config.lokasi.googleMaps;

const countdownMaps = document.getElementById("countdownMaps");
const akadMaps = document.getElementById("akadMaps");
const resepsiMaps = document.getElementById("resepsiMaps");

if (countdownMaps) {
    countdownMaps.href = mapsUrl;
}

if (akadMaps) {
    akadMaps.href = mapsUrl;
}

if (resepsiMaps) {
    resepsiMaps.href = mapsUrl;
}

// Show the music button after the cover is opened
document.addEventListener("DOMContentLoaded", function () {
    const openButton = document.getElementById("openInvitation");

    if (!openButton) return;

    openButton.addEventListener("click", function () {
        document.body.classList.add("invitation-open");
    });
});

/* ========================================
   DIGITAL GIFT - COPY ACCOUNT NUMBER
======================================== */

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (error) {
        // Fallback for in-app browsers without clipboard access
        const field = document.createElement("textarea");

        field.value = text;
        field.readOnly = true;
        field.style.cssText = "position:fixed;top:0;opacity:0";
        document.body.appendChild(field);
        field.select();

        const copied = document.execCommand("copy");

        field.remove();
        return copied;
    }
}

document.querySelectorAll(".copy-account").forEach(function (element) {
    const icon = element.querySelector(".copy-icon");
    let resetTimer;

    element.setAttribute("role", "button");
    element.tabIndex = 0;

    async function copyNumber() {
        const accountNumber = element.dataset.copy;

        if (!(await copyText(accountNumber))) {
            alert("Silakan salin nomor rekening ini:\n" + accountNumber);
            return;
        }

        // Only the icon changes, so the number is never lost
        element.classList.add("is-copied");
        if (icon) icon.textContent = "✓ Tersalin";

        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
            element.classList.remove("is-copied");
            if (icon) icon.textContent = "📋";
        }, 1600);
    }

    element.addEventListener("click", copyNumber);
    element.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            copyNumber();
        }
    });
});


/* ========================================
   SAVE TO CALENDAR
======================================== */

(function () {
    const button = document.getElementById("saveCalendar");

    if (!button) return;

    function stamp(date) {
        return new Date(date).toISOString().replace(/[-:]|\.\d{3}/g, "");
    }

    const start = stamp(config.acara.tanggalCountdown);
    const end = stamp(config.acara.tanggalSelesai);
    const title = "Pernikahan " + config.pria.nama + " & " + config.wanita.nama;
    const place = config.resepsi.tempat + ", " + config.resepsi.alamat;
    const details =
        "Akad: " + config.akad.waktu +
        "\nResepsi: " + config.resepsi.waktu +
        "\nLokasi: " + config.lokasi.googleMaps;

    button.href =
        "https://calendar.google.com/calendar/render?action=TEMPLATE" +
        "&text=" + encodeURIComponent(title) +
        "&dates=" + start + "/" + end +
        "&location=" + encodeURIComponent(place) +
        "&details=" + encodeURIComponent(details);

    // Apple devices open .ics files directly in the Calendar app
    if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) {
        const escapeText = function (text) {
            return text
                .replace(/[\\;,]/g, "\\$&")
                .replace(/\n/g, "\\n");
        };

        const calendar = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Amar Mariam//Undangan//ID",
            "BEGIN:VEVENT",
            "UID:" + start + "-amar-mariam@undangan-online",
            "DTSTAMP:" + stamp(Date.now()),
            "DTSTART:" + start,
            "DTEND:" + end,
            "SUMMARY:" + escapeText(title),
            "LOCATION:" + escapeText(place),
            "DESCRIPTION:" + escapeText(details),
            "END:VEVENT",
            "END:VCALENDAR"
        ].join("\r\n");

        button.href = URL.createObjectURL(
            new Blob([calendar], { type: "text/calendar" })
        );
        button.download = "Pernikahan-Amar-Mariam.ics";
        button.removeAttribute("target");
    }
})();


/* AMAR-MARIAM QRIS POPUP */
(function () {
    const modal = document.getElementById("qrisModal");

    if (!modal) {
        console.warn("Elemen qrisModal tidak ditemukan.");
        return;
    }

    // Move the popup out of its section so nothing can cover it
    document.body.appendChild(modal);

    function bukaQris() {
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
    }

    function tutupQris() {
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
    }

    document.addEventListener("click", function (event) {
        const tombolBuka = event.target.closest("[data-open-qris]");
        const tombolTutup = event.target.closest("[data-close-qris]");

        if (tombolBuka) {
            event.preventDefault();
            bukaQris();
            return;
        }

        if (tombolTutup) {
            event.preventDefault();
            tutupQris();
            return;
        }

        if (event.target === modal) {
            tutupQris();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            tutupQris();
        }
    });
})();

