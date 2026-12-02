
import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js";

import {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    serverTimestamp,
    deleteDoc,
    updateDoc,
    doc
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";

import { auth, db } from "../js/firebase-config.js";

document.addEventListener("DOMContentLoaded", async function () {

    // =====================================
    // 1. ELEMENT HTML
    // =====================================

    const loginArea = document.getElementById("loginArea");
    const dashboardArea = document.getElementById("dashboardArea");

    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const loginButton = document.getElementById("loginButton");
    const loginMessage = document.getElementById("loginMessage");

    const logoutButton = document.getElementById("logoutButton");

    const guestForm = document.getElementById("guestForm");
    const guestNameInput = document.getElementById("guestName");
    const addGuestButton = document.getElementById("addGuestButton");
    const guestMessage = document.getElementById("guestMessage");

    const guestList = document.getElementById("guestList");
    const totalGuests = document.getElementById("totalGuests");
    const totalLinks = document.getElementById("totalLinks");
    const refreshButton = document.getElementById("refreshButton");


    // =====================================
    // 2. KONFIGURASI SESI LOGIN
    // =====================================

    try {

        await setPersistence(
            auth,
            browserSessionPersistence
        );

        console.log("Login menggunakan browser session.");

    } catch (error) {

        console.error(
            "Gagal mengatur persistence login:",
            error
        );

    }


    // =====================================
    // 3. KONFIGURASI UNDANGAN
    // =====================================

    const INVITATION_BASE_URL =
        "https://amarbhae.github.io/undangan-online/";

    const guestCollection = collection(db, "daftar_tamu");

    let currentUser = null;


    // =====================================
    // 4. MEMBUAT LINK TAMU
    // =====================================

    function createInvitationLink(name) {

        const encodedName = encodeURIComponent(name);

        return INVITATION_BASE_URL + "?to=" + encodedName;

    }


    // =====================================
    // 5. STATUS LOGIN ADMIN
    // =====================================

    onAuthStateChanged(auth, async function (user) {

        currentUser = user;

        if (user) {

            loginArea.hidden = true;
            dashboardArea.hidden = false;

            await loadGuests();

        } else {

            loginArea.hidden = false;
            dashboardArea.hidden = true;

            guestList.replaceChildren();

            totalGuests.textContent = "0";
            totalLinks.textContent = "0";

        }

    });


    // =====================================
    // 6. LOGIN ADMIN
    // =====================================

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        loginMessage.textContent = "";

        loginButton.disabled = true;
        loginButton.textContent = "MEMPROSES...";

        try {

            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            passwordInput.value = "";

        } catch (error) {

            console.error("Login error:", error);

            loginMessage.textContent =
                error.code === "auth/invalid-credential"
                    ? "Email atau password salah."
                    : "Login gagal. Periksa koneksi dan data login.";

        } finally {

            loginButton.disabled = false;
            loginButton.textContent = "MASUK";

        }

    });


    // =====================================
    // 7. TAMBAH TAMU
    // =====================================

    guestForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!currentUser) {

            guestMessage.textContent =
                "Silakan login kembali.";

            return;

        }

        const name = guestNameInput.value.trim();

        guestMessage.textContent = "";

        if (!name) {

            guestMessage.textContent =
                "Nama tamu harus diisi.";

            return;

        }

        if (name.length > 60) {

            guestMessage.textContent =
                "Nama tamu maksimal 60 karakter.";

            return;

        }

        addGuestButton.disabled = true;
        addGuestButton.textContent = "MENYIMPAN...";

        try {

            await addDoc(guestCollection, {

                name: name,

                createdAt: serverTimestamp(),

                createdBy: currentUser.uid,

                sent: false,

                sentAt: null

            });

            guestForm.reset();

            guestMessage.style.color = "#477c59";

            guestMessage.textContent =
                "Nama tamu berhasil disimpan!";

            await loadGuests();

        } catch (error) {

            console.error("Add guest error:", error);

            guestMessage.style.color = "#a33b32";

            guestMessage.textContent =
                "Gagal menyimpan tamu. Periksa Firestore Rules.";

        } finally {

            addGuestButton.disabled = false;

            addGuestButton.textContent =
                "+ BUAT LINK UNDANGAN";

        }

    });


    // =====================================
    // 8. MEMUAT DAFTAR TAMU
    // =====================================

    async function loadGuests() {

        if (!currentUser) return;

        guestList.replaceChildren();

        const loading = document.createElement("p");

        loading.className = "empty-message";

        loading.textContent = "Memuat daftar tamu...";

        guestList.appendChild(loading);

        try {

            const guestsQuery = query(
                guestCollection,
                orderBy("createdAt", "desc")
            );

            const snapshot = await getDocs(guestsQuery);

            guestList.replaceChildren();

            totalGuests.textContent = snapshot.size;
            totalLinks.textContent = snapshot.size;

            if (snapshot.empty) {

                const empty = document.createElement("p");

                empty.className = "empty-message";

                empty.textContent =
                    "Belum ada tamu yang ditambahkan.";

                guestList.appendChild(empty);

                return;

            }

            snapshot.forEach(function (guestDocument) {

                const guest = guestDocument.data();

                const guestName = guest.name || "Tanpa Nama";

                const invitationLink =
                    createInvitationLink(guestName);

                const isSent = guest.sent === true;


                // =====================================
                // KARTU TAMU
                // =====================================

                const card = document.createElement("article");

                card.className = "guest-card";


                // =====================================
                // NAMA TAMU
                // =====================================

                const name = document.createElement("h3");

                name.textContent = guestName;


                // =====================================
                // LINK UNDANGAN
                // =====================================

                const link = document.createElement("a");

                link.className = "guest-link";

                link.href = invitationLink;

                link.target = "_blank";

                link.rel = "noopener noreferrer";

                link.textContent = invitationLink;


                // =====================================
                // STATUS PENGIRIMAN
                // =====================================

                const status = document.createElement("span");

                status.className = "guest-status";

                function updateStatus(sent) {

                    if (sent) {

                        status.textContent = "✓ SUDAH DIKIRIM";

                        status.classList.add("sent");

                        status.classList.remove("not-sent");

                    } else {

                        status.textContent = "BELUM DIKIRIM";

                        status.classList.add("not-sent");

                        status.classList.remove("sent");

                    }

                }

                updateStatus(isSent);


                // =====================================
                // TOMBOL-TOMBOL
                // =====================================

                const actions = document.createElement("div");

                actions.className = "guest-actions";


                // =====================================
                // TOMBOL SALIN LINK
                // =====================================

                const copyButton = document.createElement("button");

                copyButton.type = "button";

                copyButton.className = "copy-button";

                copyButton.textContent = "SALIN LINK";

                copyButton.addEventListener("click", async function () {

                    try {

                        await navigator.clipboard.writeText(
                            invitationLink
                        );

                        copyButton.textContent = "✓ SUDAH DISALIN";

                        copyButton.classList.add("copied");

                        setTimeout(function () {

                            copyButton.textContent = "SALIN LINK";

                            copyButton.classList.remove("copied");

                        }, 2000);

                    } catch (error) {

                        console.error("Copy error:", error);

                        alert(
                            "Gagal menyalin link. Silakan salin secara manual."
                        );

                    }

                });


                // =====================================
                // TOMBOL WHATSAPP
                // =====================================

                const whatsappButton =
                    document.createElement("button");

                whatsappButton.type = "button";

                whatsappButton.className = "whatsapp-button";

                whatsappButton.textContent = "WHATSAPP";

                whatsappButton.addEventListener("click", async function () {

                    const message =
                        "Assalamu’alaikum warahmatullahi wabarakatuh.\n\n" +
                        "Kepada Yth. Bapak/Ibu " + guestName + ",\n\n" +
                        "Dengan penuh hormat, kami mengundang Bapak/Ibu untuk hadir pada acara kami. Informasi lengkap mengenai acara dapat dilihat melalui tautan undangan berikut:\n\n" +
                        invitationLink +
                        "\n\nMerupakan suatu kehormatan bagi kami apabila Bapak/Ibu berkenan hadir.\n\n" +
                        "Wassalamu’alaikum warahmatullahi wabarakatuh.";


                    const whatsappURL =
                        "https://wa.me/?text=" +
                        encodeURIComponent(message);


                    // Buka WhatsApp terlebih dahulu
                    window.open(
                        whatsappURL,
                        "_blank",
                        "noopener,noreferrer"
                    );


                    // Simpan status ke Firebase
                    try {

                        whatsappButton.disabled = true;

                        whatsappButton.textContent = "MENYIMPAN...";

                        await updateDoc(
                            doc(
                                db,
                                "daftar_tamu",
                                guestDocument.id
                            ),
                            {
                                sent: true,
                                sentAt: serverTimestamp()
                            }
                        );

                        updateStatus(true);

                        whatsappButton.textContent = "TERKIRIM";

                    } catch (error) {

                        console.error("Update status error:", error);

                        alert(
                            "WhatsApp dibuka, tetapi status gagal disimpan. Silakan muat ulang dan coba kembali."
                        );

                        whatsappButton.textContent = "WHATSAPP";

                    } finally {

                        whatsappButton.disabled = false;

                    }

                });


                // =====================================
                // TOMBOL HAPUS
                // =====================================

                const deleteButton =
                    document.createElement("button");

                deleteButton.type = "button";

                deleteButton.className = "delete-button";

                deleteButton.textContent = "HAPUS";

                deleteButton.addEventListener("click", async function () {

                    const confirmed = confirm(
                        "Apakah kamu yakin ingin menghapus tamu " +
                        guestName + "?"
                    );

                    if (!confirmed) return;

                    try {

                        await deleteDoc(
                            doc(
                                db,
                                "daftar_tamu",
                                guestDocument.id
                            )
                        );

                        await loadGuests();

                    } catch (error) {

                        console.error("Delete error:", error);

                        alert(
                            "Gagal menghapus data tamu."
                        );

                    }

                });


                // =====================================
                // MASUKKAN TOMBOL KE DALAM KARTU
                // =====================================

                actions.append(
                    copyButton,
                    whatsappButton,
                    deleteButton
                );


                // =====================================
                // SUSUN KARTU TAMU
                // =====================================

                card.append(
                    name,
                    link,
                    status,
                    actions
                );

                guestList.appendChild(card);

            });

        } catch (error) {

            console.error("Load guests error:", error);

            guestList.replaceChildren();

            const errorMessage = document.createElement("p");

            errorMessage.className = "empty-message";

            errorMessage.textContent =
                "Gagal memuat daftar tamu. Periksa koneksi dan Firestore Rules.";

            guestList.appendChild(errorMessage);

        }

    }


    // =====================================
    // 9. MUAT ULANG DAFTAR
    // =====================================

    refreshButton.addEventListener("click", function () {

        loadGuests();

    });


    // =====================================
    // 10. LOGOUT MANUAL
    // =====================================

    logoutButton.addEventListener("click", async function () {

        try {

            await signOut(auth);

            emailInput.value = "";

            passwordInput.value = "";

            loginMessage.textContent = "";

        } catch (error) {

            console.error("Logout error:", error);

            alert("Gagal logout. Silakan coba kembali.");

        }

    });

});
