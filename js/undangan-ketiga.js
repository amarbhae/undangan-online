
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

playButton.addEventListener("click", async () => {

    if (audio.paused) {

        try {

            await audio.play();

            playButton.textContent = "Ⅱ";

        } catch (error) {

            console.error("Musik gagal diputar:", error);

            alert("Musik gagal diputar. Periksa file MP3.");

        }

    } else {

        audio.pause();

        playButton.textContent = "▶";

    }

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

audio.pause();
audio.currentTime = 0;

playButton.textContent = "▶";


/* ==========================================
   13. WHEN MUSIC ENDS
========================================== */

audio.addEventListener("ended", () => {

    playButton.textContent = "▶";

});


/* ==========================================
   14. START PAGE 3 AFTER VALIDATION
========================================== */

let halamanSudahDimulai = false;

document.addEventListener(
    "mulaiMusikHalamanTiga",
    async function () {

        if (halamanSudahDimulai) return;

        halamanSudahDimulai = true;

        console.log("Validasi berhasil. Memulai Halaman 3.");

        // Start the text animation
        buatAnimasiLirik();

        // Set the initial photo and name state
        updatePhoto();

        // Start the music
        try {

            await audio.play();

            playButton.textContent = "Ⅱ";

            console.log("Musik Halaman 3 mulai diputar.");

        } catch (error) {

            playButton.textContent = "▶";

            console.warn("Musik gagal diputar:", error);

        }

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

// The Firebase script did not load at all (blocked or no connection)
window.addEventListener("load", function () {
    setTimeout(function () {
        if (window.page3ValidationReady) return;

        document.getElementById("formUcapan")?.addEventListener("submit", function (event) {
            event.preventDefault();
        });

        document.getElementById("pesanError").textContent =
            "Server ucapan sedang tidak bisa dihubungi.";
        window.offerPage3WithoutGreeting();
    }, 8000);
});
