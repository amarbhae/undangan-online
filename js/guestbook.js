import {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";

import { db } from "./firebase-config.js";

const form = document.getElementById("guestbookForm");
const nameInput = document.getElementById("guestName");
const attendanceInput = document.getElementById("guestAttendance");
const messageInput = document.getElementById("guestMessage");
const notice = document.getElementById("guestbookNotice");
const list = document.getElementById("guestbookList");
const count = document.getElementById("guestbookCount");

const guestbookCollection = collection(db, "guestbook");

// Prevent repeated submissions
const SUBMIT_COOLDOWN = 10_000;
let lastSubmitTime = 0;

// Track whether this browser has submitted a message
const SUBMITTED_KEY = "amarMariamGuestbookSubmitted";

function showNotice(message) {
    notice.textContent = message;
}

function lockGuestbookForm() {
    const fields = form.querySelectorAll(
        'input, select, textarea, button[type="submit"]'
    );

    fields.forEach((field) => {
        field.disabled = true;
    });

    showNotice("Anda sudah mengirimkan ucapan. Terima kasih🙂");
}

function renderMessages(messages) {
    list.replaceChildren();

    count.textContent = messages.length
        ? `${messages.length} ucapan`
        : "Belum ada ucapan.";

    messages.forEach((item, index) => {
        const card = document.createElement("article");
        card.className = "guestbook-card";
        card.style.setProperty("--i", Math.min(index, 8));

        const name = document.createElement("h4");
        name.textContent = item.name || "Tamu";

        const attendance = document.createElement("span");
        attendance.className = "guestbook-attendance";
        attendance.textContent = item.attendance || "";

        const message = document.createElement("p");
        message.textContent = item.message || "";

        card.append(name, attendance, message);
        list.appendChild(card);
    });
}

async function loadMessages() {
    try {
        const messagesQuery = query(
            guestbookCollection,
            orderBy("createdAt", "desc")
        );

        const snapshot = await getDocs(messagesQuery);

        const messages = snapshot.docs.map((document) => document.data());
        renderMessages(messages);
    } catch (error) {
        console.error("Failed to load messages:", error);
        showNotice("Ucapan belum bisa dimuat. Silakan coba lagi.");
    }
}

if (form) {
    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (localStorage.getItem(SUBMITTED_KEY) === "true") {
            lockGuestbookForm();
            return;
        }

        const name = nameInput.value.trim();
        const attendance = attendanceInput.value;
        const message = messageInput.value.trim();

        if (!name || !attendance || !message) {
            showNotice("Mohon lengkapi semua data terlebih dahulu.");
            return;
        }

        if (
            name.length > 60 ||
            message.length > 500 ||
            !["Hadir", "Tidak dapat hadir", "Masih belum pasti"].includes(attendance)
        ) {
            showNotice("Data tidak memenuhi ketentuan.");
            return;
        }

        // Prevent repeated submissions within the same tab
        const now = Date.now();
        const remaining = SUBMIT_COOLDOWN - (now - lastSubmitTime);

        if (remaining > 0) {
            showNotice(
                `Mohon tunggu ${Math.ceil(remaining / 1000)} detik sebelum mengirim lagi.`
            );
            return;
        }

        const submitButton = form.querySelector('[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        // Record the submission time to prevent repeated clicks
        lastSubmitTime = Date.now();

        try {
            await addDoc(guestbookCollection, {
                name,
                attendance,
                message,
                createdAt: serverTimestamp()
            });

            form.reset();

            // Mark this browser after a successful submission
            try {
                localStorage.setItem(SUBMITTED_KEY, "true");
            } catch (error) {
                console.error("Failed to save the browser submission marker:", error);
            }

            lockGuestbookForm();
            await loadMessages();

        } catch (error) {
            console.error("Failed to save the message:", error);
            showNotice("Ucapan gagal dikirim. Silakan coba lagi.");
            lastSubmitTime = 0;

            // Only re-enable the button when sending failed
            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

if (localStorage.getItem(SUBMITTED_KEY) === "true") {
    lockGuestbookForm();
}

loadMessages();


/* ========================================
   OPEN / CLOSE GUESTBOOK ON MANUAL SCROLL
======================================== */

const toggleGuestbook = document.getElementById("toggleGuestbook");
const guestbookContent = document.getElementById("guestbookContent");
const toggleGuestbookText = document.getElementById("toggleGuestbookText");

if (toggleGuestbook && guestbookContent && toggleGuestbookText) {
    let isAutoScrolling = false;
    let autoScrollTimeout;

    function closeGuestbook() {
        window.slidePanel(guestbookContent, false);

        toggleGuestbook.classList.remove("is-open");
        toggleGuestbook.setAttribute("aria-expanded", "false");
        toggleGuestbookText.textContent = "KIRIM UCAPAN & DOA";
    }

    toggleGuestbook.addEventListener("click", function () {
        const isOpening =
            toggleGuestbook.getAttribute("aria-expanded") !== "true";

        if (isOpening) {
            window.slidePanel(guestbookContent, true);

            toggleGuestbook.classList.add("is-open");
            toggleGuestbook.setAttribute("aria-expanded", "true");
            toggleGuestbookText.textContent = "TUTUP UCAPAN";

            // Ignore automatic scrolling when opening the guestbook
            isAutoScrolling = true;

            toggleGuestbook.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            clearTimeout(autoScrollTimeout);
            autoScrollTimeout = setTimeout(function () {
                isAutoScrolling = false;
            }, 1200);
        } else {
            closeGuestbook();
        }
    });

    // Close the guestbook when the visitor scrolls back up past it.
    // It stays open when scrolling down, so the page never jumps.
    window.addEventListener("scroll", function () {
        if (guestbookContent.hidden || isAutoScrolling) {
            return;
        }

        const guestbookRect = toggleGuestbook.getBoundingClientRect();

        if (guestbookRect.top > window.innerHeight) {
            closeGuestbook();
        }
    }, { passive: true });
}
