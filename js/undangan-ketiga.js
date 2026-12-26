
/* ==========================================
   1. GET HTML ELEMENTS
========================================== */

const audio = document.getElementById("weddingAudio");
const photo = document.getElementById("couplePhoto");

const playButton = document.getElementById("playButton");
const timeline = document.getElementById("musicTimeline");
const volume = document.getElementById("volumeControl");

const currentTimeText = document.getElementById("currentTime");
const durationText = document.getElementById("duration");

const lyricRain = document.getElementById("lyricRain");
const coupleNames = document.getElementById("coupleNames");


/* ==========================================
   2. PHOTO COLOR TRANSITION SETTINGS
========================================== */

const COLOR_START = 49;
const COLOR_DURATION = 4;


/* ==========================================
   3. ROMANTIC WORDS
========================================== */

const romanticWords = [
    "Mungkin aku telah menanti lama",
    "Tapi ternyata tak sia-sia",
    "Tuhan berikan malaikat surga",
    "Izinkan ku berjalan bersamamu",
    "Mimpi yang telah lama kudambakan",
    "Kau adalah semua jawaban",
    "Dari doa yang kupanjatkan",
    "Dengan hadirmu di hidupku",
    "Sudah ku merasa cukup",
    "Izinkan ku berjalan bersamamu",
    "Mimpi yang telah lama kudambahkan",
    "Kini semua terasa indah",
    "Hitam putih pun mulai berwarna",
    "Dari doa yang kupanjatkan",
    "Dengan hadirmu di hidupku",
    "Sudah ku merasa cukup",
    "Engkaulah jawaban untuk hatiku",
    "Hati ini telah menetapkan",
    "Engkau sosok yang 'kan temani",
    "Di masa ini, di masa nanti",
    "Dan masa indah lainnya",
    "Semua kata yang terucap",
    "Semua tertuju padamu, oh",
    "Semua arah yang kutempuh",
    "Semua tertuju padamu",
    "Kau adalah semua jawaban",
    "Dari doa yang kupanjatkan",
    "Dengan hadirmu di hidupku",
    "Sudah ku merasa cukup",
    "Engkaulah jawaban untuk hatiku",
    "Hati ini telah menetapkan",
    "Engkau sosok yang 'kan menemaniku",
    "Di masa ini, di masa nanti",
    "dan masa indah lainnya",
    "Di masa ini, masa nanti",
    "Dan masa indah lainnya"
];


/* ==========================================
   4. CREATE WORD FLOW ANIMATION
   NOT RUN ON PAGE LOAD
========================================== */

let animasiLirikDibuat = false;

function buatAnimasiLirik() {

    if (!lyricRain || animasiLirikDibuat) return;

    animasiLirikDibuat = true;

    for (let i = 0; i < 9; i++) {

        const column = document.createElement("div");

        column.className = "lyric-column";

        column.textContent = Array(5)
            .fill(romanticWords)
            .flat()
            .sort(() => Math.random() - 0.5)
            .join("  ");

        column.style.animationDelay = `${-i * 2}s`;

        lyricRain.appendChild(column);
    }
}


/* ==========================================
   5. FORMAT MUSIC TIME
========================================== */

function formatTime(seconds) {

    if (!Number.isFinite(seconds)) {
        return "00:00";
    }

    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);

    return (
        String(min).padStart(2, "0") +
        ":" +
        String(sec).padStart(2, "0")
    );
}


/* ==========================================
   6. PHOTO COLOR TRANSITION
========================================== */

function updatePhoto() {

    if (!audio || !photo) return;

    const time = audio.currentTime;

    let progress = (time - COLOR_START) / COLOR_DURATION;

    progress = Math.max(0, Math.min(1, progress));

    const saturation = progress * 100;

    const brightness = 0.65 + (progress * 0.35);

    // Applied to the container so the blurred backdrop changes together
    photo.parentElement.style.filter =
        `grayscale(${100 - saturation}%) brightness(${brightness})`;

    if (lyricRain) {
        lyricRain.style.opacity = 1 - progress;
    }

    if (coupleNames) {
        coupleNames.style.opacity = progress;
    }
}


/* ==========================================
   7. READ MUSIC DURATION
========================================== */

audio.addEventListener("loadedmetadata", () => {

    timeline.max = audio.duration;

    durationText.textContent = formatTime(audio.duration);

});


/* ==========================================
   8. PLAY AND PAUSE BUTTON
========================================== */

// A short network hiccup must not stop the song: loading is tried
// again by itself, and only then the guest is asked to tap once more
const RETRY_DELAYS = [500, 1500, 3000, 5000];
const LOADING_LIMIT = 15000;

const songSource = audio.querySelector("source");
const songAddress = songSource.src;

let wantsMusic = false;     // The guest wants to hear the song
let loadFailed = false;     // The browser gave up on the file
let failures = 0;
let resumeAt = 0;
let retryTimer = 0;
let loadingTimer = 0;
let noteTimer = 0;
let pressedAt = -Infinity;

const musicNote = document.createElement("p");

musicNote.id = "musicNote";
musicNote.className = "music-note";
musicNote.setAttribute("role", "status");
document.querySelector(".music-panel").append(musicNote);

function showMusicNote(text) {
    musicNote.textContent = text;
    musicNote.classList.toggle("is-visible", Boolean(text));
}

function updatePlayButton() {
    playButton.textContent = wantsMusic ? "Ⅱ" : "▶";
    playButton.setAttribute(
        "aria-label",
        wantsMusic ? "Jeda musik" : "Putar musik"
    );
}

function setLoading(value) {
    playButton.classList.toggle("is-loading", value);
    clearTimeout(loadingTimer);
    clearTimeout(noteTimer);

    if (!value) return;

    // Nothing arrives at all: treat it as a failed connection
    loadingTimer = setTimeout(retryMusic, LOADING_LIMIT);

    // Tell the guest that the tap worked
    noteTimer = setTimeout(function () {
        if (wantsMusic) showMusicNote("Memuat lagu...");
    }, 900);
}

function stopWaiting() {
    clearTimeout(retryTimer);
    retryTimer = 0;
    setLoading(false);
}

// Load the file again, past a broken copy in the browser's storage
function reloadSong() {
    resumeAt = audio.currentTime || resumeAt;
    loadFailed = false;
    audio.src = songAddress + "?ulang=" + Date.now();
    audio.load();
}

function retryMusic() {
    if (!wantsMusic || retryTimer) return;

    if (failures >= RETRY_DELAYS.length) {
        failures = 0;
        loadFailed = true;
        pauseMusic();
        showMusicNote("Lagu belum bisa dimuat. Ketuk ▶ untuk mencoba lagi.");
        return;
    }

    setLoading(true);
    showMusicNote("Memuat lagu...");

    retryTimer = setTimeout(function () {
        retryTimer = 0;
        if (!wantsMusic) return;

        reloadSong();
        playMusic();
    }, RETRY_DELAYS[failures++]);
}

function playMusic() {
    wantsMusic = true;
    updatePlayButton();

    // The load may have failed even before this script was running
    if (loadFailed || audio.networkState === audio.NETWORK_NO_SOURCE) {
        reloadSong();
    }

    if (audio.readyState < 3) setLoading(true);

    audio.play().catch(function (error) {
        // Paused or reloaded before the song could start: not a problem
        if (error.name === "AbortError" || !wantsMusic) return;

        if (error.name === "NotAllowedError") {
            // The browser wants a touch before it plays any sound
            pauseMusic();
            showMusicNote("Ketuk layar untuk memutar lagu.");
            waitForTouch();
            return;
        }

        console.warn("The song could not be played:", error);
        retryMusic();
    });
}

function pauseMusic() {
    wantsMusic = false;
    stopWaiting();
    audio.pause();
    updatePlayButton();
}

// The first tap anywhere on the page starts the song
function waitForTouch() {
    document.addEventListener("click", function start(event) {
        // These have their own action
        if (event.target.closest(".music-switcher, .admin-access-overlay")) return;

        document.removeEventListener("click", start);
        if (!wantsMusic && !event.target.closest("#playButton")) playMusic();
    });
}

function songFailed() {
    loadFailed = true;
    retryMusic();
}

audio.addEventListener("error", songFailed);
songSource.addEventListener("error", songFailed);

audio.addEventListener("loadedmetadata", function () {
    if (!resumeAt) return;

    // Continue where the connection was lost
    posisiMusikSebelumnya = resumeAt;
    audio.currentTime = resumeAt;
    resumeAt = 0;
});

audio.addEventListener("waiting", function () {
    if (wantsMusic) setLoading(true);
});

audio.addEventListener("playing", function () {
    failures = 0;
    stopWaiting();
    showMusicNote("");
});

// Paused from outside, for example by a phone call or the lock screen
audio.addEventListener("pause", function () {
    if (!wantsMusic || retryTimer || audio.readyState < 2) return;

    wantsMusic = false;
    stopWaiting();
    updatePlayButton();
});

audio.addEventListener("play", function () {
    wantsMusic = true;
    updatePlayButton();
});

playButton.addEventListener("click", function () {
    // An impatient second tap must not stop the song that is starting
    if (performance.now() - pressedAt < 600) return;

    pressedAt = performance.now();
    failures = 0;
    showMusicNote("");

    if (wantsMusic) pauseMusic();
    else playMusic();
});


/* ==========================================
   9. UPDATE TIMELINE
========================================== */

// Fill the played part of the slider
function paintRange(input) {
    const share = (input.value / input.max) * 100 || 0;
    input.style.setProperty("--fill", share + "%");
}

audio.addEventListener("timeupdate", () => {

    timeline.value = audio.currentTime;
    paintRange(timeline);

    currentTimeText.textContent =
        formatTime(audio.currentTime);

    updatePhoto();

});


/* ==========================================
   10. SEEK MUSIC
========================================== */

timeline.addEventListener("input", () => {

    audio.currentTime = Number(timeline.value);
    paintRange(timeline);

    currentTimeText.textContent =
        formatTime(audio.currentTime);

    updatePhoto();

});


/* ==========================================
   11. VOLUME CONTROL
========================================== */

volume.addEventListener("input", () => {

    audio.volume = Number(volume.value);
    paintRange(volume);

});


/* ==========================================
   12. INITIAL STATE
   MUSIC STAYS STOPPED
========================================== */

audio.volume = 0.7;
paintRange(volume);

updatePlayButton();


/* ==========================================
   13. WHEN MUSIC ENDS
========================================== */

audio.addEventListener("ended", () => {

    pauseMusic();

});


/* ==========================================
   14. START PAGE 3 AFTER VALIDATION
========================================== */

let halamanSudahDimulai = false;

document.addEventListener(
    "mulaiMusikHalamanTiga",
    function () {

        if (halamanSudahDimulai) return;

        halamanSudahDimulai = true;

        console.log("Validasi berhasil. Memulai Halaman 3.");

        // Start the text animation
        buatAnimasiLirik();

        // Set the initial photo and name state
        updatePhoto();

        // Start the music
        playMusic();

    }
);


/* ==========================================
   15. RIBBON RAIN CELEBRATION
========================================== */

const BATAS_PITA = 48;

let posisiMusikSebelumnya = audio.currentTime;


function buatHujanPita() {

    const wadahPita = document.createElement("div");

    wadahPita.className = "pita-hujan";

    const warnaPita = [
        "#D4AF37",
        "#F5E6C8",
        "#FFFFFF",
        "#C98C75",
        "#E8CFA8"
    ];

    for (let i = 0; i < 48; i++) {

        const pita = document.createElement("span");

        pita.style.left = Math.random() * 100 + "%";

        pita.style.backgroundColor =
            warnaPita[Math.floor(Math.random() * warnaPita.length)];

        pita.style.animationDelay =
            Math.random() * 1.5 + "s";

        pita.style.animationDuration =
            (4 + Math.random() * 3) + "s";

        wadahPita.appendChild(pita);
    }

    document.body.appendChild(wadahPita);

    setTimeout(() => {

        wadahPita.remove();

    }, 9000);

}


function jalankanHujanPita() {

    // First wave
    buatHujanPita();

    // Second wave after 2 seconds
    setTimeout(() => {

        buatHujanPita();

    }, 2000);

}


/* ==========================================
   16. DETECT MUSIC POSITION FOR RIBBON
========================================== */

audio.addEventListener("timeupdate", () => {

    const posisiSekarang = audio.currentTime;

    if (
        posisiMusikSebelumnya < BATAS_PITA &&
        posisiSekarang >= BATAS_PITA
    ) {

        jalankanHujanPita();

    }

    posisiMusikSebelumnya = posisiSekarang;

});


/* ==========================================
   17. DETECT TIMELINE SEEK FOR RIBBON
========================================== */

timeline.addEventListener("input", () => {

    const posisiBaru = Number(timeline.value);

    if (
        posisiMusikSebelumnya < BATAS_PITA &&
        posisiBaru >= BATAS_PITA
    ) {

        jalankanHujanPita();

    }

    posisiMusikSebelumnya = posisiBaru;

});


/* =====================================================
   FALLBACK WHEN FIREBASE HAS A PROBLEM
   Guests can still open page 3 for this visit.
   validasi-ucapan.js calls this when sending fails.
===================================================== */

window.offerPage3WithoutGreeting = function () {
    const form = document.getElementById("formUcapan");

    if (!form || document.getElementById("bukaTanpaUcapan")) return;

    const button = document.createElement("button");

    button.type = "button";
    button.id = "bukaTanpaUcapan";
    button.textContent = "Buka Tanpa Mengirim";

    button.addEventListener("click", function () {
        const overlay = document.getElementById("ucapanOverlay");

        document.body.classList.remove("menunggu-validasi");
        document.body.style.overflow = "";
        overlay.classList.add("is-leaving");
        setTimeout(function () {
            overlay.style.display = "none";
        }, 700);

        document.dispatchEvent(new Event("mulaiMusikHalamanTiga"));
    });

    form.appendChild(button);
};

/* =====================================================
   GUESTS WHO ALREADY SENT A GREETING
   The page opens at once, without waiting for Firebase.
===================================================== */

function greetingAlreadySent() {
    try {
        return (
            localStorage.getItem("izinHalamanTigaAmarMariam") === "true" ||
            localStorage.getItem("amarMariamGuestbookSubmitted") === "true"
        );
    } catch (error) {
        return false;
    }
}

const page3Open = greetingAlreadySent();

if (page3Open) {
    document.body.classList.remove("menunggu-validasi");
    document.getElementById("ucapanOverlay").style.display = "none";

    // After the other scripts of this page are ready
    setTimeout(function () {
        document.dispatchEvent(new Event("mulaiMusikHalamanTiga"));
    });
}


// Prefill the name from the invitation link
document.getElementById("namaUcapan").value =
    (new URLSearchParams(window.location.search).get("to") || "").slice(0, 60);


/* =====================================================
   SENDING BEFORE FIREBASE IS READY
   Without this the browser would reload the page and
   the greeting would be lost.
===================================================== */

document.getElementById("formUcapan").addEventListener("submit", function (event) {
    event.preventDefault();
    if (window.page3ValidationReady) return;

    // validasi-ucapan.js sends it as soon as it is ready
    window.page3GreetingWaiting = true;
    document.getElementById("kirimUcapan").textContent = "Menghubungkan...";
});

// The Firebase script did not load at all (blocked or no connection)
window.addEventListener("load", function () {
    setTimeout(function () {
        if (window.page3ValidationReady || page3Open) return;

        document.getElementById("pesanError").textContent =
            "Server ucapan sedang tidak bisa dihubungi.";
        window.offerPage3WithoutGreeting();
    }, 8000);
});
