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

    const sidebarLinks = document.querySelectorAll(".sidebar-link");
    const pageTitle = document.getElementById("pageTitle");
    const pageDescription = document.getElementById("pageDescription");

    const guestSection = document.getElementById("guestSection");
    const albumSection = document.getElementById("albumSection");
    const wishlistSection = document.getElementById("wishlistSection");

    const guestForm = document.getElementById("guestForm");
    const guestFormCard = guestForm.closest(".content-card");
    const guestNameInput = document.getElementById("guestName");
    const guestOwnerInput = document.getElementById("guestOwner");
    const guestOwnerGroup = document.getElementById("guestOwnerGroup");
    const addGuestButton = document.getElementById("addGuestButton");
    const guestMessage = document.getElementById("guestMessage");

    const guestList = document.getElementById("guestList");
    const guestSearch = document.getElementById("guestSearch");

    const totalGuests = document.getElementById("totalGuests");
    const amarGuests = document.getElementById("amarGuests");
    const mariamGuests = document.getElementById("mariamGuests");

    const refreshButton = document.getElementById("refreshButton");
    const statCards = document.querySelectorAll(".stat-card");

    const guestFormTitle = document.getElementById("guestFormTitle");
    const guestFormDescription = document.getElementById("guestFormDescription");
    const guestListTitle = document.getElementById("guestListTitle");
    const guestListDescription = document.getElementById("guestListDescription");

    const guestModal = document.getElementById("guestModal");
    const closeModalButton = document.getElementById("closeModalButton");
    const modalGuestName = document.getElementById("modalGuestName");
    const modalGuestLink = document.getElementById("modalGuestLink");
    const modalCopyButton = document.getElementById("modalCopyButton");
    const modalWhatsappButton = document.getElementById("modalWhatsappButton");
    const modalDeleteButton = document.getElementById("modalDeleteButton");


    // =====================================
    // 2. VARIABEL UTAMA
    // =====================================

    let currentUser = null;
    let allGuests = [];
    let activeView = "total";
    let selectedGuest = null;

    const INVITATION_BASE_URL =
        "https://amarbhae.github.io/undangan-online/";

    const guestCollection = collection(db, "daftar_tamu");


    // =====================================
    // 3. KONFIGURASI SESI LOGIN
    // =====================================

    try {
        await setPersistence(auth, browserSessionPersistence);
    } catch (error) {
        console.error("Gagal mengatur persistence login:", error);
    }


    // =====================================
    // 4. FUNGSI DASAR
    // =====================================

    function createInvitationLink(name) {
        return INVITATION_BASE_URL + "?to=" + encodeURIComponent(name);
    }

    function getOwnerLabel(owner) {
        if (owner === "amar") return "Amar";
        if (owner === "mariam") return "Mariam";
        return "Belum ditentukan";
    }

    function getVisibleGuests() {
        let guests = allGuests;

        if (activeView === "amar") {
            guests = guests.filter(guest => guest.owner === "amar");
        } else if (activeView === "mariam") {
            guests = guests.filter(guest => guest.owner === "mariam");
        }

        const searchText = guestSearch.value.trim().toLowerCase();

        if (searchText) {
            guests = guests.filter(guest =>
                (guest.name || "").toLowerCase().includes(searchText)
            );
        }

        return guests;
    }

    function updateStatistics() {
        totalGuests.textContent = allGuests.length;
        amarGuests.textContent = allGuests.filter(guest => guest.owner === "amar").length;
        mariamGuests.textContent = allGuests.filter(guest => guest.owner === "mariam").length;
    }

    async function editGuestName(guest) {
        const currentName = guest.name || "";
        const inputName = prompt("Edit nama tamu:", currentName);

        if (inputName === null) return;

        const trimmedName = inputName.trim();
        if (!trimmedName) {
            alert("Nama tamu tidak boleh kosong.");
            return;
        }

        if (trimmedName === currentName) return;

        try {
            await updateDoc(doc(db, "daftar_tamu", guest.id), {
                name: trimmedName
            });

            guest.name = trimmedName;
            allGuests = allGuests.map(item =>
                item.id === guest.id ? { ...item, name: trimmedName } : item
            );

            if (selectedGuest && selectedGuest.id === guest.id) {
                selectedGuest.name = trimmedName;
                modalGuestName.textContent = trimmedName;
                modalGuestLink.textContent = createInvitationLink(trimmedName);
            }

            renderGuestList();
        } catch (error) {
            console.error("Gagal mengubah nama tamu:", error);
            alert("Gagal mengubah nama tamu.");
        }
    }


    // =====================================
    // 5. MENGATUR TAMPILAN BERDASARKAN KARTU
    // =====================================

    function setActiveView(view) {
        activeView = view;

        statCards.forEach(card => {
            card.classList.toggle("active", card.dataset.view === activeView);
        });

        if (view === "amar") {
            guestFormCard.hidden = false;
            guestFormTitle.textContent = "Tambah Tamu Amar";
            guestFormDescription.textContent = "";
            guestListTitle.textContent = "Daftar Tamu Amar";
            guestListDescription.textContent = "Klik nama tamu untuk mengelola undangan.";
            guestOwnerInput.value = "amar";
            guestOwnerGroup.hidden = true;
        } else if (view === "mariam") {
            guestFormCard.hidden = false;
            guestFormTitle.textContent = "Tambah Tamu Mariam";
            guestFormDescription.textContent = "";
            guestListTitle.textContent = "Daftar Tamu Mariam";
            guestListDescription.textContent = "Klik nama tamu untuk mengelola undangan.";
            guestOwnerInput.value = "mariam";
            guestOwnerGroup.hidden = true;
        } else {
            guestFormCard.hidden = true;
            guestOwnerInput.value = "";
            guestOwnerGroup.hidden = true;
            guestListTitle.textContent = "Semua Tamu";
            guestListDescription.textContent = "Menampilkan seluruh tamu Amar dan Mariam.";
        }

        guestMessage.textContent = "";
        renderGuestList();
    }


    // =====================================
    // 6. LOAD & RENDER DATA TAMU
    // =====================================

    async function loadGuests() {
        guestList.innerHTML = "<p>Memuat daftar tamu...</p>";

        try {
            const q = query(guestCollection, orderBy("createdAt", "desc"));
            const snapshot = await getDocs(q);

            allGuests = snapshot.docs.map(docSnap => ({
                id: docSnap.id,
                ...docSnap.data()
            }));

            updateStatistics();
            setActiveView(activeView);
        } catch (error) {
            console.error("Gagal memuat daftar tamu:", error);
            guestList.innerHTML = `<p class="empty-message">Gagal memuat data tamu.</p>`;
        }
    }

    function renderGuestList() {
        const guests = getVisibleGuests();
        guestList.innerHTML = "";

        if (guests.length === 0) {
            guestList.innerHTML = `<p class="empty-message">Belum ada tamu yang sesuai.</p>`;
            return;
        }

        guests.forEach(guest => {
            const invitationLink = createInvitationLink(guest.name);
            const isSent = Boolean(guest.sent);

            const card = document.createElement("div");
            card.className = "guest-card";

            const nameButton = document.createElement("button");
            nameButton.type = "button";
            nameButton.className = "guest-name-button";
            nameButton.textContent = guest.name;
            nameButton.addEventListener("click", () => openGuestModal(guest));

            const rightGroup = document.createElement("div");
            rightGroup.className = "guest-right-group";

            const linkEl = document.createElement("a");
            linkEl.href = invitationLink;
            linkEl.target = "_blank";
            linkEl.rel = "noopener noreferrer";
            linkEl.className = "guest-link";
            linkEl.textContent = invitationLink;

            const statusGroup = document.createElement("div");
            statusGroup.className = "guest-status-group";

            const ownerLabel = document.createElement("span");
            ownerLabel.className = "guest-owner-label";
            ownerLabel.textContent = getOwnerLabel(guest.owner);

            const statusBadge = document.createElement("span");
            statusBadge.className = `guest-status ${isSent ? "sent" : "not-sent"}`;
            statusBadge.textContent = isSent ? "Terkirim" : "Belum";

            // Tombol edit nama tamu (menggantikan tombol ceklis)
            const editNameButton = document.createElement("button");
            editNameButton.type = "button";
            editNameButton.className = "edit-icon-button";
            editNameButton.title = "Edit nama tamu";
            editNameButton.setAttribute("aria-label", `Edit nama ${guest.name}`);
            editNameButton.textContent = "✎";
            editNameButton.addEventListener("click", () => editGuestName(guest));

            statusGroup.append(ownerLabel, statusBadge, editNameButton);
            rightGroup.append(linkEl, statusGroup);
            card.append(nameButton, rightGroup);
            guestList.appendChild(card);
        });
    }


    // =====================================
    // 7. MODAL DETAIL TAMU
    // =====================================

    function openGuestModal(guest) {
        selectedGuest = guest;
        const link = createInvitationLink(guest.name);

        modalGuestName.textContent = guest.name;
        modalGuestLink.textContent = link;
        guestModal.hidden = false;
    }

    function closeGuestModal() {
        selectedGuest = null;
        guestModal.hidden = true;
    }

    closeModalButton.addEventListener("click", closeGuestModal);

    guestModal.addEventListener("click", function (event) {
        if (event.target === guestModal) {
            closeGuestModal();
        }
    });

    modalCopyButton.addEventListener("click", async function () {
        if (!selectedGuest) return;
        const link = createInvitationLink(selectedGuest.name);

        try {
            await navigator.clipboard.writeText(link);
            modalCopyButton.textContent = "Link Tersalin!";
            setTimeout(() => {
                modalCopyButton.textContent = "Salin Link";
            }, 1500);
        } catch {
            alert("Gagal menyalin link.");
        }
    });

    modalWhatsappButton.addEventListener("click", async function () {
        if (!selectedGuest) return;

       
const targetGuest = selectedGuest;
const link = createInvitationLink(targetGuest.name);

const text = encodeURIComponent(
    `Assalamu’alaikum warahmatullahi wabarakatuh.

Kepada Yth. Bapak/Ibu ${targetGuest.name},

Dengan penuh rasa hormat dan kebahagiaan, kami bermaksud mengundang Bapak/Ibu untuk berkenan hadir serta memberikan doa restu pada acara pernikahan kami.

Sebagai informasi mengenai waktu, tempat, dan rangkaian acara, kami telah menyediakan undangan digital yang dapat Bapak/Ibu akses melalui tautan berikut:

💌 Undangan Pernikahan Amar & Mariam

${link}

Kami berharap Bapak/Ibu berkenan meluangkan waktu untuk hadir dan menjadi bagian dari kebahagiaan kami. Kehadiran serta doa restu Bapak/Ibu merupakan suatu kehormatan dan kebahagiaan tersendiri bagi kami.

Atas perhatian dan kesediaannya, kami mengucapkan terima kasih.

Wassalamu’alaikum warahmatullahi wabarakatuh.

Hormat kami,

Amar & Mariam`
);

        // Buka WhatsApp segera agar tidak terblokir popup blocker
        window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");

        if (!targetGuest.sent) {
            try {
                await updateDoc(doc(db, "daftar_tamu", targetGuest.id), {
                    sent: true
                });

                targetGuest.sent = true;
                allGuests = allGuests.map(item =>
                    item.id === targetGuest.id ? { ...item, sent: true } : item
                );

                renderGuestList();
            } catch (error) {
                console.error("Gagal memperbarui status terkirim:", error);
            }
        }
    });

    modalDeleteButton.addEventListener("click", async function () {
        if (!selectedGuest) return;

        const confirmed = confirm(`Hapus tamu "${selectedGuest.name}"?`);
        if (!confirmed) return;

        try {
            await deleteDoc(doc(db, "daftar_tamu", selectedGuest.id));
            allGuests = allGuests.filter(item => item.id !== selectedGuest.id);
            updateStatistics();
            renderGuestList();
            closeGuestModal();
        } catch (error) {
            console.error("Gagal menghapus tamu:", error);
            alert("Gagal menghapus tamu.");
        }
    });


    // =====================================
    // 8. TAMBAH TAMU & EVENT LISTENER
    // =====================================

    guestForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!currentUser) return;

        const name = guestNameInput.value.trim();
        const owner = guestOwnerInput.value.trim();

        if (!name) {
            guestMessage.textContent = "Nama tamu wajib diisi.";
            return;
        }

        addGuestButton.disabled = true;
        guestMessage.textContent = "Menyimpan tamu...";

        try {
            const docRef = await addDoc(guestCollection, {
                name,
                owner,
                sent: false,
                createdAt: serverTimestamp()
            });

            allGuests.unshift({
                id: docRef.id,
                name,
                owner,
                sent: false
            });

            guestNameInput.value = "";
            guestMessage.textContent = "Tamu berhasil ditambahkan.";
            updateStatistics();
            renderGuestList();
        } catch (error) {
            console.error("Gagal menambah tamu:", error);
            guestMessage.textContent = "Gagal menambahkan tamu.";
        } finally {
            addGuestButton.disabled = false;
        }
    });

    statCards.forEach(card => {
        card.addEventListener("click", () => {
            setActiveView(card.dataset.view);
        });
    });

    guestSearch.addEventListener("input", renderGuestList);
    refreshButton.addEventListener("click", loadGuests);

    sidebarLinks.forEach(link => {
        link.addEventListener("click", () => {
            sidebarLinks.forEach(item => item.classList.remove("active"));
            link.classList.add("active");

            const menu = link.dataset.menu;
            guestSection.hidden = menu !== "guest";
            albumSection.hidden = menu !== "album";
            wishlistSection.hidden = menu !== "wishlist";

            if (menu === "guest") {
                pageTitle.textContent = "Input Tamu";
                pageDescription.textContent = "Kelola daftar tamu undangan pernikahan.";
            } else if (menu === "album") {
                pageTitle.textContent = "Album Foto";
                pageDescription.textContent = "Tambahkan dan kelola foto kenangan Amar & Mariam.";
            } else if (menu === "wishlist") {
                pageTitle.textContent = "Wishlist";
                pageDescription.textContent = "Catat daftar keinginan dan kebutuhan pernikahan.";
            }
        });
    });


    // =====================================
    // 9. AUTH LOGIN & LOGOUT
    // =====================================

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        loginButton.disabled = true;
        loginMessage.textContent = "Sedang masuk...";

        try {
            await signInWithEmailAndPassword(
                auth,
                emailInput.value.trim(),
                passwordInput.value
            );
            loginMessage.textContent = "";
        } catch (error) {
            console.error("Login gagal:", error);
            loginMessage.textContent = "Email atau password salah.";
        } finally {
            loginButton.disabled = false;
        }
    });

    logoutButton.addEventListener("click", async function () {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Gagal keluar:", error);
        }
    });

    onAuthStateChanged(auth, async function (user) {
        currentUser = user;

        if (user) {
            loginArea.hidden = true;
            dashboardArea.hidden = false;
            await loadGuests();
        } else {
            loginArea.hidden = false;
            dashboardArea.hidden = true;
            allGuests = [];
        }
        // =====================================
// 10. KEMBALI KE UNDANGAN DAN LOGOUT
// =====================================

const backInvitationButtons = document.querySelectorAll(
    ".back-invitation-sidebar, .back-invitation-header"
);

backInvitationButtons.forEach(button => {
    button.addEventListener("click", async function (event) {
        event.preventDefault();

        const destination = this.href;

        button.style.pointerEvents = "none";
        button.textContent = "Membuka undangan...";

        try {
            await signOut(auth);

            // Menggantikan halaman admin pada tab yang sama
            window.location.replace(destination);

        } catch (error) {
            console.error("Gagal logout:", error);

            button.style.pointerEvents = "auto";
            button.textContent = "Kembali ke Undangan";

            alert("Gagal keluar dari dashboard. Silakan coba lagi.");
        }
    });
});
    });

});