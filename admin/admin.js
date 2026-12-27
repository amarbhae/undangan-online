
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
    getDoc,
    getDocs,
    setDoc,
    query,
    orderBy,
    serverTimestamp,
    deleteDoc,
    updateDoc,
    writeBatch,
    doc
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";

import { auth, db } from "../js/firebase-config.js";

document.addEventListener("DOMContentLoaded", async function () {

    // =====================================
    // 1. HTML ELEMENTS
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
    const mamahGuests = document.getElementById("mamahGuests");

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
    // 2. MAIN VARIABLES
    // =====================================

    let currentUser = null;
    let allGuests = [];
    let activeView = "total";
    let selectedGuest = null;

    const INVITATION_BASE_URL =
        "https://amarbhae.github.io/undangan-online/";

    const guestCollection = collection(db, "daftar_tamu");


    // =====================================
    // 3. LOGIN SESSION CONFIGURATION
    // =====================================

    try {
        await setPersistence(auth, browserSessionPersistence);
    } catch (error) {
        console.error("Gagal mengatur persistence login:", error);
    }


    // =====================================
    // 4. BASIC FUNCTIONS
    // =====================================

    function createInvitationLink(name) {
        return INVITATION_BASE_URL + "?to=" + encodeURIComponent(name);
    }

    // Invitation owners: value stored in Firestore and its label
    const OWNERS = {
        amar: "Amar",
        mariam: "Mariam",
        mamah: "Mamah"
    };

    function getOwnerLabel(owner) {
        return OWNERS[owner] || "Belum ditentukan";
    }

function getVisibleGuests() {
    let guests = [...allGuests];

    // Filter by invitation owner
    if (OWNERS[activeView]) {
        guests = guests.filter(
            guest => guest.owner === activeView
        );
    }

    // Filter by name search
    const searchText = guestSearch.value.trim().toLowerCase();

    if (searchText) {
        guests = guests.filter(guest =>
            (guest.name || "")
                .toLowerCase()
                .includes(searchText)
        );
    }

    // Sorting:
    // 1. Unsent guests at the top
    // 2. Sent guests at the bottom
    // 3. Each group sorted A-Z

    guests.sort((a, b) => {

        const statusA = Boolean(a.sent);
        const statusB = Boolean(b.sent);

        // Unsent guests come first
        if (statusA !== statusB) {
            return Number(statusA) - Number(statusB);
        }

        // Sort names alphabetically
        return (a.name || "").localeCompare(
            b.name || "",
            "id",
            { sensitivity: "base" }
        );
    });

    return guests;
}


    // The totals count up from 1 each time the dashboard is entered
    const COUNT_TIME = 1500;    // In milliseconds

    // The totals of the previous visit: counting starts with these at
    // once, and moves on to the new totals when the guests are loaded
    const TOTALS_KEY = "amarMariamAdminTotals";

    let countWaiting = true;    // Not shown yet since entering
    let countFrame = 0;
    let totalsKnown = false;

    function readSavedTotals() {
        try {
            const saved = JSON.parse(localStorage.getItem(TOTALS_KEY));

            return Array.isArray(saved) && saved.length === 4 &&
                saved.every(Number.isInteger) ? saved : null;
        } catch (error) {
            return null;
        }
    }

    function saveTotals() {
        try {
            localStorage.setItem(TOTALS_KEY, JSON.stringify(totals));
        } catch (error) {
            // Counting then simply starts after loading
        }
    }

    // In this order: all, Amar, Mariam, Mamah
    const totalElements = [totalGuests, amarGuests, mariamGuests, mamahGuests];
    let totals = [0, 0, 0, 0];

    function readTotals() {
        const ofOwner = owner =>
            allGuests.filter(guest => guest.owner === owner).length;

        totals = [
            allGuests.length,
            ofOwner("amar"),
            ofOwner("mariam"),
            ofOwner("mamah")
        ];
    }

    function showTotals(part = 1) {
        totalElements.forEach((element, index) => {
            const total = totals[index];

            element.textContent = total ? Math.max(1, Math.round(total * part)) : 0;
        });
    }

    function countUp() {
        const start = performance.now();

        function step(now) {
            const time = Math.min(Math.max((now - start) / COUNT_TIME, 0), 1);

            // Fast at first, slowing down towards the total
            showTotals(1 - Math.pow(1 - time, 3));
            countFrame = time < 1 ? requestAnimationFrame(step) : 0;
        }

        countWaiting = false;
        step(start);
    }

    // Wait while the open menu or another page covers the totals,
    // otherwise nobody would see them counting
    function countWhenVisible() {
        if (!countWaiting || !totalsKnown) return;
        if (document.querySelector(".sidebar.drawer-open")) return;
        if (!totalGuests.offsetParent) return;

        countUp();
    }

    document.addEventListener("drawerclosed", () => {
        requestAnimationFrame(countWhenVisible);
    });

    function resetTotals() {
        cancelAnimationFrame(countFrame);
        countFrame = 0;
        countWaiting = true;
        totalsKnown = false;

        totalElements.forEach(element => {
            element.textContent = 0;
        });
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Called at the moment the dashboard appears
    function startTotals() {
        const saved = readSavedTotals();

        if (!saved || reduceMotion.matches) return;

        totals = saved;
        totalsKnown = true;
        countWhenVisible();
    }

    function updateStatistics() {
        readTotals();
        saveTotals();
        totalsKnown = true;

        if (reduceMotion.matches) countWaiting = false;

        // A running count reads the new totals by itself
        if (countWaiting) countWhenVisible();
        else if (!countFrame) showTotals();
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
                item.id === guest.id
                    ? { ...item, name: trimmedName }
                    : item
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
    // 5. SET THE VIEW BASED ON THE SELECTED CARD
    // =====================================

    function setActiveView(view) {
        activeView = view;

        statCards.forEach(card => {
            card.classList.toggle(
                "active",
                card.dataset.view === activeView
            );
        });

        if (OWNERS[view]) {

            guestFormCard.hidden = false;
            guestFormTitle.textContent = `Tambah Tamu ${OWNERS[view]}`;
            guestFormDescription.textContent = "";
            guestListTitle.textContent = `Daftar Tamu ${OWNERS[view]}`;
            guestListDescription.textContent =
                "Klik nama tamu untuk mengelola undangan.";

            guestOwnerInput.value = view;
            guestOwnerGroup.hidden = true;

        } else {

            guestFormCard.hidden = true;
            guestOwnerInput.value = "";
            guestOwnerGroup.hidden = true;

            guestListTitle.textContent = "Semua Tamu";
            guestListDescription.textContent =
                "Menampilkan seluruh tamu Amar, Mariam, dan Mamah.";
        }

        guestMessage.textContent = "";
        renderGuestList();
    }


    // =====================================
    // 6. LOAD & RENDER GUEST DATA
    // =====================================

    async function loadGuests() {
        guestList.innerHTML = "<p>Memuat daftar tamu...</p>";

        try {
            const q = query(
                guestCollection,
                orderBy("createdAt", "desc")
            );

            const snapshot = await getDocs(q);

            allGuests = snapshot.docs.map(docSnap => ({
                id: docSnap.id,
                ...docSnap.data()
            }));

            updateStatistics();
            setActiveView(activeView);

        } catch (error) {
            console.error("Gagal memuat daftar tamu:", error);

            guestList.innerHTML =
                `<p class="empty-message">Gagal memuat data tamu.</p>`;
        }
    }

    function renderGuestList() {
        const guests = getVisibleGuests();

        guestList.innerHTML = "";

        if (guests.length === 0) {
            guestList.innerHTML =
                `<p class="empty-message">Belum ada tamu yang sesuai.</p>`;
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

            nameButton.addEventListener("click", () => {
                openGuestModal(guest);
            });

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
            statusBadge.className =
                `guest-status ${isSent ? "sent" : "not-sent"}`;

            statusBadge.textContent = isSent ? "Terkirim" : "Belum";

            // Edit guest name button

            const editNameButton = document.createElement("button");
            editNameButton.type = "button";
            editNameButton.className = "edit-icon-button";
            editNameButton.title = "Edit nama tamu";

            editNameButton.setAttribute(
                "aria-label",
                `Edit nama ${guest.name}`
            );

            editNameButton.textContent = "✎";

            editNameButton.addEventListener("click", () => {
                editGuestName(guest);
            });

            statusGroup.append(
                ownerLabel,
                statusBadge,
                editNameButton
            );

            rightGroup.append(linkEl, statusGroup);
            card.append(nameButton, rightGroup);

            guestList.appendChild(card);
        });
    }


    // =====================================
    // 7. GUEST DETAIL MODAL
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


    // =====================================
    // 8. COPY INVITATION LINK
    // =====================================

    modalCopyButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const link = createInvitationLink(selectedGuest.name);

        try {
            await navigator.clipboard.writeText(link);

            modalCopyButton.textContent = "Link Tersalin!";

            setTimeout(() => {
                modalCopyButton.textContent = "Salin Link";
            }, 1500);

        } catch (error) {
            console.error("Gagal menyalin link:", error);
            alert("Gagal menyalin link.");
        }
    });


    // =====================================
    // 9. SHARE TO WHATSAPP
    // =====================================

    modalWhatsappButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const targetGuest = selectedGuest;
        const link = createInvitationLink(targetGuest.name);

        const message =
            `Assalamu’alaikum warahmatullahi wabarakatuh.\n\n` +

            `Kepada Yth.\nBapak/Ibu/Saudara/i *${targetGuest.name}*\n\n` +

            `Dengan penuh hormat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan kami.\n\n` +

            `Berikut link undangan kami. Untuk info lengkap dari acara, bisa kunjungi:\n\n` +

            `${link}\n\n` +

            `_Harap dibuka dengan Chrome._\n\n` +

            `Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir.\n\n` +

            `Wassalamu’alaikum warahmatullahi wabarakatuh.\n\n` +

            `*Amar & Mariam*`;

        const whatsappURL =
            "https://wa.me/?text=" + encodeURIComponent(message);

        // Open WhatsApp immediately so the popup blocker does not block it

        window.open(
            whatsappURL,
            "_blank",
            "noopener,noreferrer"
        );

        // Update the guest status to sent

        if (!targetGuest.sent) {

            try {
                await updateDoc(
                    doc(db, "daftar_tamu", targetGuest.id),
                    {
                        sent: true
                    }
                );

                targetGuest.sent = true;

                allGuests = allGuests.map(item =>
                    item.id === targetGuest.id
                        ? { ...item, sent: true }
                        : item
                );

                renderGuestList();

            } catch (error) {
                console.error(
                    "Gagal memperbarui status terkirim:",
                    error
                );
            }
        }
    });


    // =====================================
    // 10. DELETE GUEST
    // =====================================

    modalDeleteButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const confirmed = confirm(
            `Hapus tamu "${selectedGuest.name}"?`
        );

        if (!confirmed) return;

        try {
            await deleteDoc(
                doc(db, "daftar_tamu", selectedGuest.id)
            );

            allGuests = allGuests.filter(
                item => item.id !== selectedGuest.id
            );

            updateStatistics();
            renderGuestList();
            closeGuestModal();

        } catch (error) {
            console.error("Gagal menghapus tamu:", error);
            alert("Gagal menghapus tamu.");
        }
    });


    // =====================================
    // 11. ADD GUEST & EVENT LISTENERS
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

            guestMessage.textContent =
                "Tamu berhasil ditambahkan.";

            updateStatistics();
            renderGuestList();

        } catch (error) {
            console.error("Gagal menambah tamu:", error);
            guestMessage.textContent =
                "Gagal menambahkan tamu.";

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


    // =====================================
    // 12. SIDEBAR NAVIGATION
    // =====================================

    sidebarLinks.forEach(link => {

        link.addEventListener("click", () => {

            sidebarLinks.forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");

            const menu = link.dataset.menu;

            guestSection.hidden = menu !== "guest";
            albumSection.hidden = menu !== "album";
            wishlistSection.hidden = menu !== "wishlist";
            greetingSection.hidden = menu !== "greeting";
            settingsSection.hidden = menu !== "settings";

            // Load each menu the first time it is opened
            if (menu === "album" && !albumLoaded) loadAlbum();
            if (menu === "wishlist" && !wishlistLoaded) loadWishlist();

            // Greetings are always reloaded so new ones appear
            if (menu === "greeting") loadGreetings();
            if (menu === "settings") loadSettings();

            if (menu === "guest") {

                pageTitle.textContent = "Input Tamu";
                pageDescription.textContent =
                    "Kelola daftar tamu undangan pernikahan.";

            } else if (menu === "album") {

                pageTitle.textContent = "Album Foto";
                pageDescription.textContent =
                    "Tambahkan dan kelola foto kenangan Amar & Mariam.";

            } else if (menu === "wishlist") {

                pageTitle.textContent = "Wishlist";
                pageDescription.textContent =
                    "Catat daftar keinginan dan kebutuhan pernikahan.";

            } else if (menu === "greeting") {

                pageTitle.textContent = "Kelola Ucapan";
                pageDescription.textContent =
                    "Sembunyikan atau hapus ucapan dari tamu.";

            } else if (menu === "settings") {

                pageTitle.textContent = "Pengaturan";
                pageDescription.textContent =
                    "Atur tampilan undangan untuk semua tamu.";
            }
        });
    });


    // =====================================
    // 13. LOGIN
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
            loginMessage.textContent =
                "Email atau password salah.";

        } finally {
            loginButton.disabled = false;
        }
    });


    // =====================================
    // 14. LOGOUT
    // =====================================

    logoutButton.addEventListener("click", async function () {

        try {
            await signOut(auth);

        } catch (error) {
            console.error("Gagal keluar:", error);
        }
    });


    // =====================================
    // 15. BACK TO INVITATION AND LOGOUT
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

                // Return to the invitation in the same tab

                window.location.replace(destination);

            } catch (error) {
                console.error("Gagal logout:", error);

                button.style.pointerEvents = "auto";
                button.textContent = "Kembali ke Undangan";

                alert(
                    "Gagal keluar dari dashboard. Silakan coba lagi."
                );
            }
        });
    });


    // =====================================
    // 16. PHOTO ALBUM
    // Photos are compressed in the browser and stored in Firestore,
    // so the paid Firebase Storage plan is not needed.
    // =====================================

    // One Firestore document can hold at most 1 MiB
    const MAX_IMAGE_LENGTH = 700_000;
    const IMAGE_SIZES = [1280, 1080, 900, 720];

    // Hidden photos live in an admin-only collection, so guests
    // cannot read them and do not spend data on them.
    const VISIBLE_ALBUM = "album";
    const HIDDEN_ALBUM = "album_tersembunyi";

    function getPhotoRef(photo) {
        return doc(db, photo.hidden ? HIDDEN_ALBUM : VISIBLE_ALBUM, photo.id);
    }

    async function movePhoto(photo) {
        const { id, hidden, ...data } = photo;
        const batch = writeBatch(db);

        // Photos added a moment ago do not have a local date yet
        data.createdAt = data.createdAt || serverTimestamp();

        // Both steps succeed or fail together, so nothing can get lost
        batch.set(doc(db, hidden ? VISIBLE_ALBUM : HIDDEN_ALBUM, id), data);
        batch.delete(getPhotoRef(photo));
        await batch.commit();

        photo.hidden = !hidden;
    }

    const albumVisible = document.getElementById("albumVisible");

    const albumForm = document.getElementById("albumForm");
    const albumTitle = document.getElementById("albumTitle");
    const albumDescription = document.getElementById("albumDescription");
    const albumImage = document.getElementById("albumImage");
    const albumPreview = document.getElementById("albumPreview");
    const albumMessage = document.getElementById("albumMessage");
    const albumList = document.getElementById("albumList");
    const totalAlbumPhotos = document.getElementById("totalAlbumPhotos");
    const uploadAlbumButton = document.getElementById("uploadAlbumButton");

    let albumPhotos = [];
    let albumLoaded = false;
    let previewURL = null;

    function createText(tag, text, className) {
        const element = document.createElement(tag);

        element.textContent = text;
        if (className) element.className = className;

        return element;
    }

    function saveErrorMessage(error) {
        return error.code === "permission-denied"
            ? "Akses ditolak. Periksa aturan Firestore di Firebase Console."
            : "Gagal menyimpan. Periksa koneksi lalu coba lagi.";
    }

    function clearPreview() {
        if (previewURL) URL.revokeObjectURL(previewURL);
        previewURL = null;
        albumPreview.replaceChildren();
    }

    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const image = new Image();

            image.onload = () => {
                URL.revokeObjectURL(url);
                resolve(image);
            };

            image.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("unreadable-image"));
            };

            image.src = url;
        });
    }

    async function compressImage(file) {
        const image = await loadImage(file);

        for (const size of IMAGE_SIZES) {
            const scale = Math.min(
                1,
                size / Math.max(image.naturalWidth, image.naturalHeight)
            );

            const canvas = document.createElement("canvas");
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);

            const context = canvas.getContext("2d");
            context.fillStyle = "#FFFFFF";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            for (const quality of [0.8, 0.65, 0.5]) {
                const data = canvas.toDataURL("image/jpeg", quality);

                // Prefer about 300 KB, but accept larger at the smallest size
                if (data.length <= 400_000) return data;
                if (size === IMAGE_SIZES.at(-1) && data.length <= MAX_IMAGE_LENGTH) return data;
            }
        }

        throw new Error("image-too-large");
    }

    function renderAlbum() {
        const visibleCount = albumPhotos.filter(photo => !photo.hidden).length;

        totalAlbumPhotos.textContent =
            `${albumPhotos.length} Foto, ${visibleCount} tampil`;
        albumList.replaceChildren();

        if (!albumPhotos.length) {
            albumList.append(createText("p", "Belum ada foto yang ditambahkan."));
            return;
        }

        albumPhotos.forEach(photo => {
            const button = document.createElement("button");
            const image = document.createElement("img");

            button.type = "button";
            button.className = "album-thumb";
            button.classList.toggle("is-hidden", photo.hidden);
            button.setAttribute(
                "aria-label",
                `Buka foto ${photo.title}${photo.hidden ? ", disembunyikan" : ""}`
            );
            image.src = photo.imageData;
            image.alt = "";
            button.append(image);
            if (photo.hidden) button.append(createText("span", "Disembunyikan"));
            button.addEventListener("click", () => openPhotoModal(photo));
            albumList.append(button);
        });
    }

    // ---------- Photo preview: view, edit, and delete ----------

    const photoModal = document.getElementById("photoModal");
    const photoForm = document.getElementById("photoForm");
    const photoModalImage = document.getElementById("photoModalImage");
    const photoTitle = document.getElementById("photoTitle");
    const photoDescription = document.getElementById("photoDescription");
    const photoSaveButton = document.getElementById("photoSaveButton");
    const photoDeleteButton = document.getElementById("photoDeleteButton");
    const photoMessage = document.getElementById("photoMessage");
    const photoToggleButton = document.getElementById("photoToggleButton");
    const photoStatus = document.getElementById("photoStatus");

    let selectedPhoto = null;

    function renderPhotoStatus(photo) {
        photoStatus.textContent = photo.hidden
            ? "Disembunyikan, hanya ada di admin"
            : "Tampil di undangan";
        photoStatus.className = `guest-status ${photo.hidden ? "not-sent" : "sent"}`;
        photoToggleButton.textContent = photo.hidden
            ? "Tampilkan di Undangan"
            : "Sembunyikan";
    }

    function openPhotoModal(photo) {
        selectedPhoto = photo;
        photoModalImage.src = photo.imageData;
        photoModalImage.alt = photo.title;
        photoTitle.value = photo.title;
        photoDescription.value = photo.description || "";
        photoMessage.textContent = "";
        renderPhotoStatus(photo);
        photoModal.hidden = false;
        photoModal.querySelector(".modal-content").scrollTop = 0;
        document.body.style.overflow = "hidden";
    }

    function closePhotoModal() {
        selectedPhoto = null;
        photoModal.hidden = true;
        document.body.style.overflow = "";
    }

    function setPhotoBusy(busy) {
        photoSaveButton.disabled = busy;
        photoDeleteButton.disabled = busy;
        photoToggleButton.disabled = busy;
    }

    document.getElementById("closePhotoModal")
        .addEventListener("click", closePhotoModal);

    photoModal.addEventListener("click", event => {
        if (event.target === photoModal) closePhotoModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !photoModal.hidden) closePhotoModal();
    });

    photoForm.addEventListener("submit", async event => {
        event.preventDefault();

        const photo = selectedPhoto;
        const title = photoTitle.value.trim();

        if (!photo) return;

        if (!title) {
            photoMessage.textContent = "Nama foto wajib diisi.";
            return;
        }

        const changes = {
            title,
            description: photoDescription.value.trim()
        };

        setPhotoBusy(true);
        photoMessage.textContent = "Menyimpan...";

        try {
            await updateDoc(getPhotoRef(photo), changes);
            Object.assign(photo, changes);
            renderAlbum();
            photoMessage.textContent = "Perubahan tersimpan.";
        } catch (error) {
            console.error("Failed to update the photo:", error);
            photoMessage.textContent = saveErrorMessage(error);
        } finally {
            setPhotoBusy(false);
        }
    });

    photoToggleButton.addEventListener("click", async () => {
        const photo = selectedPhoto;

        if (!photo) return;

        setPhotoBusy(true);
        photoMessage.textContent = "Menyimpan...";

        try {
            await movePhoto(photo);
            renderAlbum();

            if (selectedPhoto === photo) {
                renderPhotoStatus(photo);
                photoMessage.textContent = photo.hidden
                    ? "Foto disembunyikan dari undangan."
                    : "Foto sekarang tampil di undangan.";
            }
        } catch (error) {
            console.error("Failed to change the photo visibility:", error);
            photoMessage.textContent = saveErrorMessage(error);
        } finally {
            setPhotoBusy(false);
        }
    });

    photoDeleteButton.addEventListener("click", async () => {
        const photo = selectedPhoto;

        if (!photo) return;
        if (!confirm(`Hapus foto "${photo.title}"? Foto tidak bisa dikembalikan.`)) return;

        setPhotoBusy(true);

        try {
            await deleteDoc(getPhotoRef(photo));
            albumPhotos = albumPhotos.filter(item => item.id !== photo.id);
            renderAlbum();
            closePhotoModal();
        } catch (error) {
            console.error("Failed to delete the photo:", error);
            photoMessage.textContent = saveErrorMessage(error);
        } finally {
            setPhotoBusy(false);
        }
    });

    async function loadAlbum() {
        albumList.replaceChildren(createText("p", "Memuat foto..."));

        const load = async (name, hidden) => {
            const snapshot = await getDocs(
                query(collection(db, name), orderBy("createdAt", "desc"))
            );

            return snapshot.docs.map(item => ({
                ...item.data(),
                id: item.id,
                hidden
            }));
        };

        const results = await Promise.allSettled([
            load(VISIBLE_ALBUM, false),
            load(HIDDEN_ALBUM, true)
        ]);

        const getTime = photo => photo.createdAt?.toDate?.().getTime() || 0;

        albumPhotos = results
            .flatMap(result => result.value || [])
            .sort((a, b) => getTime(b) - getTime(a));

        renderAlbum();

        const failed = results.find(result => result.status === "rejected");

        // Try again the next time the menu is opened when a part failed
        albumLoaded = !failed;

        if (failed) {
            console.error("Failed to load the album:", failed.reason);
            albumList.prepend(createText(
                "p",
                failed.reason.code === "permission-denied"
                    ? saveErrorMessage(failed.reason)
                    : "Sebagian foto gagal dimuat. Buka menu ini lagi untuk mencoba ulang."
            ));
        }
    }

    albumImage.addEventListener("change", () => {
        clearPreview();
        albumMessage.textContent = "";

        const file = albumImage.files[0];
        if (!file) return;

        const image = document.createElement("img");

        previewURL = URL.createObjectURL(file);
        image.src = previewURL;
        image.alt = "Pratinjau foto";
        albumPreview.append(image);
    });

    albumForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const file = albumImage.files[0];
        const title = albumTitle.value.trim();

        if (!currentUser) return;

        if (!file || !title) {
            albumMessage.textContent = "Judul dan foto wajib diisi.";
            return;
        }

        uploadAlbumButton.disabled = true;
        albumMessage.textContent = "Mengecilkan dan menyimpan foto...";

        try {
            const photo = {
                title: title.slice(0, 100),
                description: albumDescription.value.trim().slice(0, 300),
                imageData: await compressImage(file)
            };

            const hidden = !albumVisible.checked;

            const saved = await addDoc(
                collection(db, hidden ? HIDDEN_ALBUM : VISIBLE_ALBUM),
                { ...photo, createdAt: serverTimestamp() }
            );

            albumPhotos.unshift({ ...photo, id: saved.id, hidden });
            albumForm.reset();
            clearPreview();
            renderAlbum();
            albumMessage.textContent = hidden
                ? "Foto tersimpan di admin dan belum tampil di undangan."
                : "Foto tersimpan dan sudah tampil di galeri undangan.";
        } catch (error) {
            console.error("Failed to save the photo:", error);

            albumMessage.textContent =
                error.message === "unreadable-image"
                    ? "Format foto tidak bisa dibaca. Gunakan JPG atau PNG."
                    : error.message === "image-too-large"
                        ? "Foto terlalu besar. Coba foto lain."
                        : saveErrorMessage(error);
        } finally {
            uploadAlbumButton.disabled = false;
        }
    });


    // =====================================
    // 17. WISHLIST
    // Only visible to the admin
    // =====================================

    const WISHLIST_STATUSES = [
        "Belum Terpenuhi",
        "Sedang Diproses",
        "Terpenuhi"
    ];

    const wishlistCollection = collection(db, "wishlist");

    const wishlistForm = document.getElementById("wishlistForm");
    const wishlistName = document.getElementById("wishlistName");
    const wishlistDescription = document.getElementById("wishlistDescription");
    const wishlistLink = document.getElementById("wishlistLink");
    const wishlistStatus = document.getElementById("wishlistStatus");
    const wishlistMessage = document.getElementById("wishlistMessage");
    const wishlistList = document.getElementById("wishlistList");
    const totalWishlist = document.getElementById("totalWishlist");
    const addWishlistButton = document.getElementById("addWishlistButton");

    let wishlistItems = [];
    let wishlistLoaded = false;

    function updateWishlistTotal() {
        totalWishlist.textContent = `${wishlistItems.length} Wishlist`;

        if (!wishlistItems.length) {
            wishlistList.replaceChildren(createText("p", "Belum ada wishlist."));
        }
    }

    function renderWishlist() {
        wishlistList.replaceChildren(...wishlistItems.map(createWishlistCard));
        updateWishlistTotal();
    }

    // The card turns into a small form; only this card is replaced,
    // so another card that is being edited keeps its text
    function createWishlistEditor(item) {
        const form = document.createElement("form");
        const nameInput = document.createElement("input");
        const descriptionInput = document.createElement("textarea");
        const linkInput = document.createElement("input");
        const saveButton = createText("button", "Simpan", "wishlist-save-button");
        const cancelButton = createText("button", "Batal", "wishlist-cancel-button");
        const message = createText("p", "", "wishlist-edit-message");
        const actions = document.createElement("div");

        form.className = "wishlist-card wishlist-edit-form";
        form.setAttribute("aria-label", `Edit ${item.name}`);

        nameInput.type = "text";
        nameInput.required = true;
        nameInput.maxLength = 100;
        nameInput.value = item.name || "";

        descriptionInput.rows = 3;
        descriptionInput.maxLength = 500;
        descriptionInput.value = item.description || "";

        linkInput.type = "url";
        linkInput.placeholder = "https://...";
        linkInput.value = item.link || "";

        [
            ["Nama Wishlist", nameInput],
            ["Keterangan", descriptionInput],
            ["Link Referensi (Opsional)", linkInput]
        ].forEach(([text, input]) => {
            const label = createText("label", text);

            label.append(input);
            form.append(label);
        });

        message.setAttribute("role", "status");
        saveButton.type = "submit";
        cancelButton.type = "button";
        actions.className = "wishlist-actions";
        actions.append(cancelButton, saveButton);
        form.append(message, actions);

        cancelButton.addEventListener("click", () => {
            form.replaceWith(createWishlistCard(item));
        });

        form.addEventListener("submit", async event => {
            event.preventDefault();

            const changes = {
                name: nameInput.value.trim(),
                description: descriptionInput.value.trim(),
                link: linkInput.value.trim()
            };

            if (!changes.name) {
                message.textContent = "Nama wishlist wajib diisi.";
                nameInput.focus();
                return;
            }

            saveButton.disabled = true;
            cancelButton.disabled = true;
            message.textContent = "Menyimpan...";

            try {
                await updateDoc(doc(db, "wishlist", item.id), changes);
                Object.assign(item, changes);
                form.replaceWith(createWishlistCard(item));
            } catch (error) {
                console.error("Failed to edit the wishlist item:", error);
                message.textContent = saveErrorMessage(error);
                saveButton.disabled = false;
                cancelButton.disabled = false;
            }
        });

        return form;
    }

    function createWishlistCard(item) {
        const card = document.createElement("article");
        const status = document.createElement("select");
        const deleteButton = createText("button", "Hapus", "card-delete-button");
        const editButton = createText("button", "✎ Edit", "wishlist-edit-button");

        card.className = "wishlist-card";
        card.append(
            createText("h3", item.name),
            createText("p", item.description || "")
        );

        // Only allow normal web links
        if (/^https?:\/\//i.test(item.link || "")) {
            const link = createText("a", "Buka referensi ↗");

            link.href = item.link;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            card.append(link);
        }

        WISHLIST_STATUSES.forEach(value => {
            status.append(new Option(value, value, false, value === item.status));
        });

        status.className = "wishlist-status";
        status.classList.toggle("completed", item.status === "Terpenuhi");
        status.setAttribute("aria-label", `Status ${item.name}`);

        status.addEventListener("change", async () => {
            status.disabled = true;

            try {
                await updateDoc(doc(db, "wishlist", item.id), {
                    status: status.value
                });
                item.status = status.value;
                status.classList.toggle("completed", item.status === "Terpenuhi");
            } catch (error) {
                console.error("Failed to update the wishlist:", error);
                status.value = item.status;
                alert("Gagal mengubah status.");
            } finally {
                status.disabled = false;
            }
        });

        editButton.type = "button";
        editButton.setAttribute("aria-label", `Edit ${item.name}`);
        editButton.addEventListener("click", () => {
            const editor = createWishlistEditor(item);

            card.replaceWith(editor);
            editor.querySelector("input").focus();
        });

        deleteButton.type = "button";
        deleteButton.addEventListener("click", async () => {
            if (!confirm(`Hapus wishlist "${item.name}"?`)) return;

            deleteButton.disabled = true;

            try {
                await deleteDoc(doc(db, "wishlist", item.id));
                wishlistItems = wishlistItems.filter(other => other.id !== item.id);
                card.remove();
                updateWishlistTotal();
            } catch (error) {
                console.error("Failed to delete the wishlist item:", error);
                alert("Gagal menghapus wishlist.");
                deleteButton.disabled = false;
            }
        });

        const actions = document.createElement("div");

        actions.className = "wishlist-actions";
        actions.append(status, editButton, deleteButton);
        card.append(actions);

        return card;
    }

    async function loadWishlist() {
        wishlistList.replaceChildren(createText("p", "Memuat wishlist..."));

        try {
            const snapshot = await getDocs(
                query(wishlistCollection, orderBy("createdAt", "desc"))
            );

            wishlistItems = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            wishlistLoaded = true;
            renderWishlist();
        } catch (error) {
            console.error("Failed to load the wishlist:", error);
            wishlistList.replaceChildren(createText(
                "p",
                error.code === "permission-denied"
                    ? saveErrorMessage(error)
                    : "Gagal memuat wishlist. Buka menu ini lagi untuk mencoba ulang."
            ));
        }
    }

    wishlistForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = wishlistName.value.trim();

        if (!currentUser) return;

        if (!name) {
            wishlistMessage.textContent = "Nama wishlist wajib diisi.";
            return;
        }

        addWishlistButton.disabled = true;
        wishlistMessage.textContent = "Menyimpan wishlist...";

        try {
            const item = {
                name: name.slice(0, 100),
                description: wishlistDescription.value.trim().slice(0, 500),
                link: wishlistLink.value.trim(),
                status: wishlistStatus.value
            };

            const saved = await addDoc(wishlistCollection, {
                ...item,
                createdAt: serverTimestamp()
            });

            const added = { id: saved.id, ...item };

            if (!wishlistItems.length) wishlistList.replaceChildren();

            wishlistItems.unshift(added);
            wishlistList.prepend(createWishlistCard(added));
            updateWishlistTotal();
            wishlistForm.reset();
            wishlistMessage.textContent = "Wishlist berhasil ditambahkan.";
        } catch (error) {
            console.error("Failed to save the wishlist item:", error);
            wishlistMessage.textContent = saveErrorMessage(error);
        } finally {
            addWishlistButton.disabled = false;
        }
    });


    // =====================================
    // 18. MANAGE GREETINGS
    // Hidden greetings are moved to an admin-only collection,
    // so guests cannot read them in any way.
    // =====================================

    const VISIBLE_GREETINGS = "guestbook";
    const HIDDEN_GREETINGS = "ucapan_tersembunyi";

    const greetingSection = document.getElementById("greetingSection");
    const greetingSummary = document.getElementById("greetingSummary");
    const greetingRefresh = document.getElementById("greetingRefresh");
    const greetingSearch = document.getElementById("greetingSearch");
    const greetingFilter = document.getElementById("greetingFilter");
    const greetingMessage = document.getElementById("greetingMessage");
    const greetingList = document.getElementById("greetingList");

    let greetings = [];

    const greetingTime = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta"
    });

    function getGreetingDate(greeting) {
        return greeting.data.createdAt?.toDate?.() || null;
    }

    async function moveGreeting(greeting) {
        const from = greeting.hidden ? HIDDEN_GREETINGS : VISIBLE_GREETINGS;
        const to = greeting.hidden ? VISIBLE_GREETINGS : HIDDEN_GREETINGS;

        // Both steps succeed or fail together, so nothing can get lost
        const batch = writeBatch(db);

        batch.set(doc(db, to, greeting.id), greeting.data);
        batch.delete(doc(db, from, greeting.id));
        await batch.commit();

        greeting.hidden = !greeting.hidden;
    }

    function createGreetingCard(greeting) {
        const { name, attendance, message } = greeting.data;
        const date = getGreetingDate(greeting);

        const card = document.createElement("article");
        const header = document.createElement("div");
        const actions = document.createElement("div");
        const toggleButton = createText(
            "button",
            greeting.hidden ? "Tampilkan" : "Sembunyikan",
            "greeting-toggle"
        );
        const deleteButton = createText("button", "Hapus", "card-delete-button");

        card.className = "greeting-card";
        card.classList.toggle("is-hidden", greeting.hidden);
        header.className = "greeting-header";
        actions.className = "greeting-actions";
        toggleButton.type = "button";
        deleteButton.type = "button";

        header.append(
            createText("h3", name || "Tamu"),
            createText(
                "span",
                greeting.hidden ? "Disembunyikan" : "Tampil",
                `guest-status ${greeting.hidden ? "not-sent" : "sent"}`
            )
        );

        async function run(action, successText) {
            toggleButton.disabled = true;
            deleteButton.disabled = true;
            greetingMessage.textContent = "";

            try {
                await action();
                renderGreetings();
                greetingMessage.textContent = successText;
            } catch (error) {
                console.error("Failed to update the greeting:", error);
                toggleButton.disabled = false;
                deleteButton.disabled = false;
                greetingMessage.textContent = saveErrorMessage(error);
            }
        }

        toggleButton.addEventListener("click", () => run(
            () => moveGreeting(greeting),
            greeting.hidden
                ? `Ucapan ${name} ditampilkan lagi.`
                : `Ucapan ${name} disembunyikan dari undangan.`
        ));

        deleteButton.addEventListener("click", () => {
            if (!confirm(`Hapus ucapan dari "${name}"? Ucapan tidak bisa dikembalikan.`)) return;

            run(async () => {
                await deleteDoc(doc(
                    db,
                    greeting.hidden ? HIDDEN_GREETINGS : VISIBLE_GREETINGS,
                    greeting.id
                ));
                greetings = greetings.filter(item => item !== greeting);
            }, `Ucapan ${name} dihapus.`);
        });

        actions.append(toggleButton, deleteButton);
        card.append(
            header,
            createText(
                "p",
                date ? `${greetingTime.format(date)} WIB` : "Waktu tidak tercatat",
                "greeting-time"
            ),
            createText("p", attendance || "", "greeting-attendance"),
            createText("p", message || "", "greeting-text"),
            actions
        );

        return card;
    }

    function renderGreetings() {
        const hiddenCount = greetings.filter(item => item.hidden).length;
        const search = greetingSearch.value.trim().toLowerCase();
        const filter = greetingFilter.value;

        greetingSummary.textContent =
            `${greetings.length} ucapan: ` +
            `${greetings.length - hiddenCount} tampil, ${hiddenCount} disembunyikan.`;

        const shown = greetings.filter(item =>
            (filter === "all" || (filter === "hidden") === item.hidden) &&
            `${item.data.name} ${item.data.message}`.toLowerCase().includes(search)
        );

        greetingList.replaceChildren(
            ...(shown.length
                ? shown.map(createGreetingCard)
                : [createText("p", "Tidak ada ucapan yang sesuai.", "empty-message")])
        );
    }

    async function loadGreetings() {
        greetingRefresh.disabled = true;
        greetingMessage.textContent = "";
        greetingSummary.textContent = "Memuat ucapan...";

        const load = async (name, hidden) => {
            const snapshot = await getDocs(
                query(collection(db, name), orderBy("createdAt", "desc"))
            );

            return snapshot.docs.map(item => ({
                id: item.id,
                hidden,
                data: item.data()
            }));
        };

        const [visible, hidden] = await Promise.allSettled([
            load(VISIBLE_GREETINGS, false),
            load(HIDDEN_GREETINGS, true)
        ]);

        greetings = [...(visible.value || []), ...(hidden.value || [])].sort(
            (a, b) => (getGreetingDate(b) || 0) - (getGreetingDate(a) || 0)
        );

        renderGreetings();

        const failed = [visible, hidden].find(item => item.status === "rejected");

        if (failed) {
            console.error("Failed to load greetings:", failed.reason);
            greetingMessage.textContent =
                failed.reason.code === "permission-denied"
                    ? saveErrorMessage(failed.reason)
                    : "Sebagian ucapan gagal dimuat. Tekan Refresh untuk mencoba lagi.";
        }

        greetingRefresh.disabled = false;
    }

    greetingSearch.addEventListener("input", renderGreetings);
    greetingFilter.addEventListener("change", renderGreetings);
    greetingRefresh.addEventListener("click", loadGreetings);


    // =====================================
    // 19. SETTINGS
    // Read by js/scroll-intro.js on the invitation page
    // =====================================

    const settingsRef = doc(db, "pengaturan", "undangan");

    const settingsSection = document.getElementById("settingsSection");
    const introSetting = document.getElementById("introSetting");
    const introSettingStatus = document.getElementById("introSettingStatus");
    const settingsMessage = document.getElementById("settingsMessage");

    function renderIntroSetting() {
        introSettingStatus.textContent = introSetting.checked
            ? "Aktif: muncul untuk tamu"
            : "Nonaktif: tamu langsung ke cover undangan";
    }

    async function loadSettings() {
        introSetting.disabled = true;
        introSettingStatus.textContent = "Memuat pengaturan...";
        settingsMessage.textContent = "";

        try {
            const snapshot = await getDoc(settingsRef);

            // The intro is on until the admin turns it off
            introSetting.checked =
                !snapshot.exists() || snapshot.data().tampilkanGulungan !== false;
            introSetting.disabled = false;
            renderIntroSetting();
        } catch (error) {
            console.error("Failed to load the settings:", error);
            introSettingStatus.textContent = "Pengaturan belum bisa dimuat.";
            settingsMessage.textContent =
                error.code === "permission-denied"
                    ? saveErrorMessage(error)
                    : "Periksa koneksi, lalu buka menu ini lagi.";
        }
    }

    introSetting.addEventListener("change", async () => {
        const enabled = introSetting.checked;

        introSetting.disabled = true;
        settingsMessage.textContent = "Menyimpan...";

        try {
            await setDoc(settingsRef, { tampilkanGulungan: enabled }, { merge: true });
            settingsMessage.textContent = enabled
                ? "Tersimpan. Gulungan sekarang aktif."
                : "Tersimpan. Gulungan sekarang disembunyikan.";
        } catch (error) {
            console.error("Failed to save the settings:", error);
            introSetting.checked = !enabled;
            settingsMessage.textContent = saveErrorMessage(error);
        } finally {
            introSetting.disabled = false;
            renderIntroSetting();
        }
    });


    // =====================================
    // 20. FIREBASE LOGIN STATE OBSERVER
    // =====================================

    // Never leave the email and password in the form
    function clearLoginForm() {
        loginForm.reset();
        emailInput.value = "";
        passwordInput.value = "";
        loginMessage.textContent = "";
    }

    // The browser may restore old field values when returning to this page
    window.addEventListener("pageshow", event => {
        if (event.persisted) clearLoginForm();
    });

    onAuthStateChanged(auth, async function (user) {

        const wasLoggedIn = Boolean(currentUser);

        currentUser = user;

        // Clear right after login and again after logout
        if (user || wasLoggedIn) clearLoginForm();

        if (user) {

            loginArea.hidden = true;
            dashboardArea.hidden = false;

            if (!wasLoggedIn) startTotals();
            await loadGuests();

        } else {

            loginArea.hidden = false;
            dashboardArea.hidden = true;
            window.closeDrawer();

            allGuests = [];
            resetTotals();
            albumPhotos = [];
            wishlistItems = [];
            albumLoaded = false;
            wishlistLoaded = false;
            closePhotoModal();
            albumList.replaceChildren();
            wishlistList.replaceChildren();
            greetings = [];
            greetingList.replaceChildren();
        }
    });

});
