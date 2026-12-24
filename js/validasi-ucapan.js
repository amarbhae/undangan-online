import {
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";

import { db } from "./firebase-config.js";

// Firebase keeps retrying when the server is busy, so waiting has a limit
const SEND_TIMEOUT = 12_000;

document.addEventListener("DOMContentLoaded", function () {

    // Tells undangan-ketiga.js that this script is running
    window.page3ValidationReady = true;

    // =====================================
    // 1. POPUP ELEMENTS
    // =====================================

    const overlay = document.getElementById("ucapanOverlay");
    const form = document.getElementById("formUcapan");

    if (!overlay || !form) return;

    const namaInput = document.getElementById("namaUcapan");
    const kehadiranInput = document.getElementById("kehadiranUcapan");
    const ucapanInput = document.getElementById("isiUcapan");

    // Prefill the name from the invitation link
    const guestName = new URLSearchParams(window.location.search).get("to");

    if (guestName) {
        namaInput.value = guestName.slice(0, 60);
    }

    const pesanError = document.getElementById("pesanError");
    const formBerhasil = document.getElementById("ucapanBerhasil");
    const tombolBuka = document.getElementById("bukaHalaman");
    const tombolKirim = document.getElementById("kirimUcapan");

    // =====================================
    // 2. LOCAL STORAGE KEYS
    // =====================================

    const ACCESS_KEY = "izinHalamanTigaAmarMariam";
    const SUBMITTED_KEY = "amarMariamGuestbookSubmitted";
    const PENDING_KEY = "amarMariamPopupPending";

// =====================================
// 3. CHECK VISITOR ACCESS AND SUBMISSION
// =====================================

const sudahDiizinkan =
    localStorage.getItem(ACCESS_KEY) === "true";

const sudahTerkirim =
    localStorage.getItem(SUBMITTED_KEY) === "true";

// =====================================
// 4. SKIP VALIDATION IF ALREADY SUBMITTED
// =====================================

if (sudahDiizinkan || sudahTerkirim) {

    // Save access permission
    localStorage.setItem(ACCESS_KEY, "true");

    // Remove the validation lock
    document.body.classList.remove("menunggu-validasi");

    overlay.style.display = "none";
    document.body.style.overflow = "";

    // Automatically start music and animations
    document.dispatchEvent(
        new Event("mulaiMusikHalamanTiga")
    );

    console.log(
        "Visitor already submitted a greeting. Page 3 is now accessible."
    );

    return;
}

    // =====================================
    // 5. LOCK THE PAGE IF NOT YET VALIDATED
    // =====================================

    document.body.classList.add("menunggu-validasi");
    document.body.style.overflow = "hidden";

    const audioHalamanTiga =
        document.getElementById("weddingAudio");

    if (audioHalamanTiga) {
        audioHalamanTiga.pause();
        audioHalamanTiga.currentTime = 0;
    }

    console.log("Waiting for visitor validation.");

    // =====================================
    // 6. CHECK GUESTBOOK SUBMISSION STATUS
    // =====================================

    const pending = localStorage.getItem(PENDING_KEY);

    if (
        pending &&
        localStorage.getItem(SUBMITTED_KEY) === "true"
    ) {

        form.style.display = "none";
        formBerhasil.hidden = false;

    }

    // =====================================
    // 7. SEND DATA TO FIREBASE
    // =====================================

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = namaInput.value.trim();
        const attendance = kehadiranInput.value;
        const message = ucapanInput.value.trim();

        pesanError.textContent = "";

        if (!name || !attendance || !message) {

            pesanError.textContent =
                "Mohon lengkapi semua data terlebih dahulu.";

            return;
        }

        if (
            name.length > 60 ||
            message.length > 500 ||
            ![
                "Hadir",
                "Tidak dapat hadir",
                "Masih belum pasti"
            ].includes(attendance)
        ) {

            pesanError.textContent =
                "Data tidak memenuhi ketentuan.";

            return;
        }

        tombolKirim.disabled = true;
        tombolKirim.textContent = "Mengirim...";

        const slowTimer = setTimeout(function () {
            pesanError.textContent =
                "Server sedang sibuk, ucapan masih dicoba dikirim. " +
                "Anda boleh langsung membuka halaman ini.";
            window.offerPage3WithoutGreeting();
        }, SEND_TIMEOUT);

        try {

            const docRef = await addDoc(
                collection(db, "guestbook"),
                {
                    name: name,
                    attendance: attendance,
                    message: message,
                    createdAt: serverTimestamp()
                }
            );

            localStorage.setItem(SUBMITTED_KEY, "true");
            localStorage.setItem(PENDING_KEY, docRef.id);

            clearTimeout(slowTimer);
            form.style.display = "none";
            formBerhasil.hidden = false;

            console.log("Ucapan berhasil disimpan.");

        } catch (error) {

            clearTimeout(slowTimer);
            console.error("Gagal mengirim ucapan:", error);
            window.offerPage3WithoutGreeting();

            pesanError.textContent =
                "Ucapan gagal dikirim. Silakan coba kembali.";

            tombolKirim.disabled = false;
            tombolKirim.textContent = "Kirim Doa & Ucapan";

        }

    });

    // =====================================
    // 8. OPEN PAGE 3 AFTER VALIDATION
    // =====================================

    tombolBuka.addEventListener("click", function () {

        const sudahTerkirim =
            localStorage.getItem(SUBMITTED_KEY) === "true";

        if (!sudahTerkirim) {
            return;
        }

        // Save access permission permanently
        // as long as the browser's localStorage is not cleared
        localStorage.setItem(ACCESS_KEY, "true");

        localStorage.removeItem(PENDING_KEY);

        // Open the page
        document.body.classList.remove("menunggu-validasi");

        overlay.classList.add("is-leaving");
        setTimeout(function () {
            overlay.style.display = "none";
        }, 700);
        document.body.style.overflow = "";

        // Start the music and animations
        document.dispatchEvent(
            new Event("mulaiMusikHalamanTiga")
        );

        console.log("Validation successful. Page 3 opened.");

    });

    // =====================================
    // 9. CLEAR ERROR MESSAGE WHILE TYPING
    // =====================================

    form.addEventListener("input", function () {
        pesanError.textContent = "";
    });

});