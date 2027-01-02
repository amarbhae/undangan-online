
import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signOut,
    setPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js";

import {
    collection,
    addDoc,
    getDoc,
    getDocs,
    getCountFromServer,
    setDoc,
    query,
    orderBy,
    where,
    limit,
    startAfter,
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

    const sidebarLinks = document.querySelectorAll("[data-menu]");
    const pageTitle = document.getElementById("pageTitle");
    const pageDescription = document.getElementById("pageDescription");

    const guestSection = document.getElementById("guestSection");
    const albumSection = document.getElementById("albumSection");
    const wishlistSection = document.getElementById("wishlistSection");
    const prayerSection = document.getElementById("prayerSection");

    const guestForm = document.getElementById("guestForm");
    const guestFormCard = guestForm.closest(".content-card");
    const guestNameInput = document.getElementById("guestName");
    const guestOwnerInput = document.getElementById("guestOwner");
    const guestOwnerGroup = document.getElementById("guestOwnerGroup");
    const addGuestButton = document.getElementById("addGuestButton");
    const guestMessage = document.getElementById("guestMessage");

    const guestList = document.getElementById("guestList");
    const guestSearch = document.getElementById("guestSearch");
    const sentSummary = document.getElementById("sentSummary");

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
        // "+" instead of "%20": when a link is decoded on its way, a space
        // would cut it off and only the first word of the name would be left
        return INVITATION_BASE_URL + "?to=" +
            encodeURIComponent(name).replace(/%20/g, "+");
    }

    // Invitation owners: value stored in Firestore and its label
    const OWNERS = {
        amar: "Amar",
        mariam: "Mariam",
        mamah: "Mamah"
    };

    // For the activity log: "Iin (tamu Amar)"
    function describeGuest(guest) {
        const owner = OWNERS[guest.owner];

        return `${guest.name} (tamu${owner ? ` ${owner}` : ""})`;
    }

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

            noteAdminAction(`Mengubah nama ${describeGuest(guest)} menjadi ${trimmedName}`);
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
        sentSummary.replaceChildren();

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
            if (logOpened) renderLogStats();

        } catch (error) {
            console.error("Gagal memuat daftar tamu:", error);

            guestList.innerHTML =
                `<p class="empty-message">Gagal memuat data tamu.</p>`;
        }
    }

    // Counts the whole opened list, also while a name is being searched
    function renderSentSummary() {
        const guests = OWNERS[activeView]
            ? allGuests.filter(guest => guest.owner === activeView)
            : allGuests;
        const sent = guests.filter(guest => guest.sent).length;

        sentSummary.replaceChildren();

        if (!guests.length) return;

        sentSummary.append(
            createText("span", `Terkirim ${sent}`, "is-sent"),
            " · ",
            createText("span", `Belum ${guests.length - sent}`, "is-unsent")
        );
    }

    function renderGuestList() {
        const guests = getVisibleGuests();

        renderSentSummary();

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

            `*Harap dibuka menggunakan Google Chrome.*\n\n` +

            `*Mohon maaf perihal undangan hanya dibagikan melalui pesan ini.*\n\n` +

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

        noteAdminAction(`Mengirim undangan ke ${describeGuest(targetGuest)}`);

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

            noteAdminAction(`Menghapus ${describeGuest(selectedGuest)}`);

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

            noteAdminAction(`Menambah ${describeGuest({ name, owner })}`);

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

    // These do not open a page, they show the items below them
    const menuGroups = [
        { button: "photoGroup", submenu: "photoSubmenu", menus: ["album", "couple"] },
        { button: "wishlistGroup", submenu: "wishlistSubmenu", menus: ["wishlist", "prayer"] }
    ].map(({ button, submenu, menus }) => ({
        button: document.getElementById(button),
        submenu: document.getElementById(submenu),
        menus
    }));

    function openMenuGroup(group, open) {
        group.button.setAttribute("aria-expanded", open);
        group.submenu.classList.toggle("is-open", open);
    }

    menuGroups.forEach(group => {
        group.button.addEventListener("click", () => {
            openMenuGroup(group, group.button.getAttribute("aria-expanded") !== "true");
        });
    });

    sidebarLinks.forEach(link => {

        link.addEventListener("click", () => {

            sidebarLinks.forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");

            const menu = link.dataset.menu;

            // A group stays open on its own pages, closes on the others
            menuGroups.forEach(group => {
                const isInside = group.menus.includes(menu);

                group.button.classList.toggle("has-active", isInside);
                openMenuGroup(group, isInside);
            });

            guestSection.hidden = menu !== "guest";
            albumSection.hidden = menu !== "album";
            wishlistSection.hidden = menu !== "wishlist";
            prayerSection.hidden = menu !== "prayer";
            greetingSection.hidden = menu !== "greeting";
            settingsSection.hidden = menu !== "settings";
            accountSection.hidden = menu !== "account";
            logSection.hidden = menu !== "log";
            coupleSection.hidden = menu !== "couple";

            // Load each menu the first time it is opened
            if (menu === "album" && !albumLoaded) loadAlbum();
            if (menu === "wishlist" && !wishlistLoaded) loadWishlist();
            if (menu === "prayer" && !prayersLoaded) loadPrayers();

            // Greetings are always reloaded so new ones appear
            if (menu === "greeting") loadGreetings();
            if (menu === "settings") loadSettings();
            if (menu === "account" && currentRole === "super") loadAdmins();
            if (menu === "couple") loadCouplePhotos();
            if (menu === "log") {
                loadSettings();
                loadLog();
                collapseText(document.getElementById("logHelp"), 1);
            }

            if (menu === "guest") {

                pageTitle.textContent = "Input Tamu";
                pageDescription.textContent =
                    "Kelola daftar tamu undangan pernikahan.";

            } else if (menu === "album") {

                pageTitle.textContent = "Galeri";
                pageDescription.textContent =
                    "Tambahkan dan kelola foto kenangan Amar & Mariam.";

            } else if (menu === "wishlist") {

                pageTitle.textContent = "دعاء";
                pageDescription.textContent =
                    "Tulis dan simpan do'a-do'a Anda.";

            } else if (menu === "prayer") {

                pageTitle.textContent = "Catatan";
                pageDescription.textContent =
                    "Tulis, ubah, dan hapus catatan Anda.";

            } else if (menu === "greeting") {

                pageTitle.textContent = "Kelola Ucapan";
                pageDescription.textContent =
                    "Sembunyikan atau hapus ucapan dari tamu.";

            } else if (menu === "settings") {

                pageTitle.textContent = "Pengaturan";
                pageDescription.textContent =
                    "Atur tampilan undangan untuk semua tamu.";

            } else if (menu === "account") {

                pageTitle.textContent = "Pengaturan Akun";
                pageDescription.textContent =
                    "Lihat dan atur akun admin.";

            } else if (menu === "couple") {

                pageTitle.textContent = "Foto Mempelai";
                pageDescription.textContent =
                    "Ganti foto mempelai di setiap halaman undangan.";

            } else if (menu === "log") {

                pageTitle.textContent = "Log Aktivitas";
                pageDescription.textContent =
                    "Lihat siapa yang membuka undangan dan halaman admin.";
            }
        });
    });


    // =====================================
    // 13. LOGIN
    // =====================================

    const showPasswordButton = document.getElementById("showPassword");

    function setPasswordVisible(visible) {
        passwordInput.type = visible ? "text" : "password";
        showPasswordButton.setAttribute("aria-pressed", visible);
        showPasswordButton.setAttribute(
            "aria-label",
            visible ? "Sembunyikan password" : "Lihat password"
        );
    }

    showPasswordButton.addEventListener("click", () => {
        setPasswordVisible(passwordInput.type === "password");
    });

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();
        setPasswordVisible(false);

        loginButton.disabled = true;
        loginMessage.textContent = "Sedang masuk...";

        try {
            await signInWithEmailAndPassword(
                auth,
                emailInput.value.trim(),
                passwordInput.value
            );

            // Keep the message for an account without access
            if (loginMessage.textContent === "Sedang masuk...") {
                loginMessage.textContent = "";
            }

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

    // Shows the first lines only, with a button for the rest.
    // Call it when the element is visible, so its height is known.
    function collapseText(element, lines) {
        // Already has its button: keep it open or closed as it was
        if (element.nextElementSibling?.classList.contains("more-button")) return;

        element.classList.add("is-collapsed");
        element.style.setProperty("--lines", lines);

        if (element.scrollHeight <= element.clientHeight + 2) return;

        const button = createText("button", "Selengkapnya", "more-button");

        button.type = "button";
        button.setAttribute("aria-expanded", "false");
        button.addEventListener("click", () => {
            const closed = element.classList.toggle("is-collapsed");

            button.textContent = closed ? "Selengkapnya" : "Tutup";
            button.setAttribute("aria-expanded", !closed);
        });
        element.after(button);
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
            noteAdminAction(
                `${photo.hidden ? "Menyembunyikan" : "Menampilkan"} foto "${photo.title}"`
            );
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
            noteAdminAction(`Menghapus foto "${photo.title}"`);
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

            noteAdminAction(`Menambah foto "${photo.title}"`);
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

    // The same words as in the form in index.html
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
        totalWishlist.textContent = `${wishlistItems.length} Do'a`;

        if (!wishlistItems.length) {
            wishlistList.replaceChildren(createText("p", "Belum ada do'a."));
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
            ["Do'a", nameInput],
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
                message.textContent = "Do'a wajib diisi.";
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
            if (!confirm(`Hapus do'a "${item.name}"?`)) return;

            deleteButton.disabled = true;

            try {
                await deleteDoc(doc(db, "wishlist", item.id));
                wishlistItems = wishlistItems.filter(other => other.id !== item.id);
                card.remove();
                updateWishlistTotal();
            } catch (error) {
                console.error("Failed to delete the wishlist item:", error);
                alert("Gagal menghapus do'a.");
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
        wishlistList.replaceChildren(createText("p", "Memuat do'a..."));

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
                    : "Gagal memuat do'a. Buka menu ini lagi untuk mencoba ulang."
            ));
        }
    }

    wishlistForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = wishlistName.value.trim();

        if (!currentUser) return;

        if (!name) {
            wishlistMessage.textContent = "Do'a wajib diisi.";
            return;
        }

        addWishlistButton.disabled = true;
        wishlistMessage.textContent = "Menyimpan do'a...";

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
            wishlistMessage.textContent = "Do'a berhasil ditambahkan.";
        } catch (error) {
            console.error("Failed to save the wishlist item:", error);
            wishlistMessage.textContent = saveErrorMessage(error);
        } finally {
            addWishlistButton.disabled = false;
        }
    });


    // =====================================
    // 17B. NOTES: THE PAGE "CATATAN"
    // Only visible to the admin. Saved in the collection "doa";
    // the page "دعاء" (Do'a) shows the collection "wishlist".
    // =====================================

    const prayerCollection = collection(db, "doa");

    const prayerForm = document.getElementById("prayerForm");
    const prayerTitle = document.getElementById("prayerTitle");
    const prayerText = document.getElementById("prayerText");
    const prayerMessage = document.getElementById("prayerMessage");
    const prayerList = document.getElementById("prayerList");
    const totalPrayers = document.getElementById("totalPrayers");
    const addPrayerButton = document.getElementById("addPrayerButton");

    let prayers = [];
    let prayersLoaded = false;

    function updatePrayerTotal() {
        totalPrayers.textContent = `${prayers.length} Catatan`;

        if (!prayers.length) {
            prayerList.replaceChildren(createText("p", "Belum ada catatan."));
        }
    }

    // The card turns into a small form, like in the wishlist
    function createPrayerEditor(prayer) {
        const form = document.createElement("form");
        const titleInput = document.createElement("input");
        const textInput = document.createElement("textarea");
        const titleLabel = createText("label", "Judul (Opsional)");
        const textLabel = createText("label", "Catatan");
        const saveButton = createText("button", "Simpan", "wishlist-save-button");
        const cancelButton = createText("button", "Batal", "wishlist-cancel-button");
        const message = createText("p", "", "wishlist-edit-message");
        const actions = document.createElement("div");

        form.className = "wishlist-card wishlist-edit-form";
        form.setAttribute("aria-label", "Edit catatan");

        titleInput.type = "text";
        titleInput.maxLength = 100;
        titleInput.value = prayer.title || "";

        textInput.rows = 6;
        textInput.maxLength = 3000;
        textInput.dir = "auto";
        textInput.required = true;
        textInput.value = prayer.text || "";

        titleLabel.append(titleInput);
        textLabel.append(textInput);
        message.setAttribute("role", "status");
        saveButton.type = "submit";
        cancelButton.type = "button";
        actions.className = "wishlist-actions";
        actions.append(cancelButton, saveButton);
        form.append(titleLabel, textLabel, message, actions);

        cancelButton.addEventListener("click", () => {
            form.replaceWith(createPrayerCard(prayer));
        });

        form.addEventListener("submit", async event => {
            event.preventDefault();

            const changes = {
                title: titleInput.value.trim(),
                text: textInput.value.trim()
            };

            if (!changes.text) {
                message.textContent = "Catatan wajib diisi.";
                textInput.focus();
                return;
            }

            saveButton.disabled = true;
            cancelButton.disabled = true;
            message.textContent = "Menyimpan...";

            try {
                await updateDoc(doc(db, "doa", prayer.id), changes);
                Object.assign(prayer, changes);
                form.replaceWith(createPrayerCard(prayer));
            } catch (error) {
                console.error("Failed to edit the prayer note:", error);
                message.textContent = saveErrorMessage(error);
                saveButton.disabled = false;
                cancelButton.disabled = false;
            }
        });

        return form;
    }

    function createPrayerCard(prayer) {
        const card = document.createElement("article");
        const text = createText("p", prayer.text || "", "prayer-text");
        const editButton = createText("button", "✎ Edit", "wishlist-edit-button");
        const deleteButton = createText("button", "Hapus", "card-delete-button");
        const actions = document.createElement("div");

        card.className = "wishlist-card";
        text.dir = "auto";

        if (prayer.title) card.append(createText("h3", prayer.title));

        card.append(text);

        if (prayer.time) {
            card.append(createText(
                "p",
                prayer.time.toLocaleDateString("id-ID", {
                    day: "numeric", month: "long", year: "numeric"
                }),
                "prayer-date"
            ));
        }

        editButton.type = "button";
        editButton.addEventListener("click", () => {
            const editor = createPrayerEditor(prayer);

            card.replaceWith(editor);
            editor.querySelector("textarea").focus();
        });

        deleteButton.type = "button";
        deleteButton.addEventListener("click", async () => {
            if (!confirm(`Hapus catatan "${(prayer.title || prayer.text).slice(0, 60)}"?`)) return;

            deleteButton.disabled = true;

            try {
                await deleteDoc(doc(db, "doa", prayer.id));
                prayers = prayers.filter(other => other.id !== prayer.id);
                card.remove();
                updatePrayerTotal();
            } catch (error) {
                console.error("Failed to delete the prayer note:", error);
                alert("Gagal menghapus catatan.");
                deleteButton.disabled = false;
            }
        });

        actions.className = "wishlist-actions";
        actions.append(editButton, deleteButton);
        card.append(actions);

        return card;
    }

    async function loadPrayers() {
        prayerList.replaceChildren(createText("p", "Memuat catatan..."));
        addPrayerButton.disabled = true;

        try {
            const snapshot = await getDocs(
                query(prayerCollection, orderBy("createdAt", "desc"))
            );

            prayers = snapshot.docs.map(item => {
                const { title, text, createdAt } = item.data();

                return { id: item.id, title, text, time: createdAt?.toDate?.() };
            });

            prayersLoaded = true;
            prayerList.replaceChildren(...prayers.map(createPrayerCard));
            updatePrayerTotal();
        } catch (error) {
            console.error("Failed to load the prayer notes:", error);
            prayerList.replaceChildren(createText(
                "p",
                error.code === "permission-denied"
                    ? saveErrorMessage(error)
                    : "Gagal memuat catatan. Buka menu ini lagi untuk mencoba ulang."
            ));
        } finally {
            addPrayerButton.disabled = false;
        }
    }

    prayerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const note = {
            title: prayerTitle.value.trim(),
            text: prayerText.value.trim()
        };

        if (!currentUser) return;

        if (!note.text) {
            prayerMessage.textContent = "Catatan wajib diisi.";
            return;
        }

        addPrayerButton.disabled = true;
        prayerMessage.textContent = "Menyimpan catatan...";

        try {
            const saved = await addDoc(prayerCollection, {
                ...note,
                createdAt: serverTimestamp()
            });
            const added = { id: saved.id, ...note, time: new Date() };

            if (!prayers.length) prayerList.replaceChildren();

            prayers.unshift(added);
            prayerList.prepend(createPrayerCard(added));
            updatePrayerTotal();
            prayerForm.reset();
            prayerMessage.textContent = "Catatan berhasil disimpan.";
        } catch (error) {
            console.error("Failed to save the prayer note:", error);
            prayerMessage.textContent = saveErrorMessage(error);
        } finally {
            addPrayerButton.disabled = false;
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
        noteAdminAction(
            `${greeting.hidden ? "Menyembunyikan" : "Menampilkan"} ucapan ` +
            `${greeting.data.name || "tamu"}`
        );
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
                noteAdminAction(`Menghapus ucapan ${name || "tamu"}`);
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
    // Every admin: the scroll intro. Super admin: also pages 2 and 3.
    // Read by js/page-access.js and js/scroll-intro.js
    // on the invitation pages
    // =====================================

    const settingsRef = doc(db, "pengaturan", "undangan");
    const settingsSection = document.getElementById("settingsSection");
    const settingsMessage = document.getElementById("settingsMessage");
    const pagesMessage = document.getElementById("pagesMessage");

    // Every setting is on until the super admin turns it off
    const SETTINGS = [
        {
            field: "halaman2",
            name: "Halaman 2",
            id: "page2Setting",
            message: pagesMessage,
            on: "Aktif: bisa dibuka tamu",
            off: "Nonaktif: tamu diarahkan ke halaman 1"
        },
        {
            field: "halaman3",
            name: "Halaman 3",
            id: "page3Setting",
            message: pagesMessage,
            on: "Aktif: bisa dibuka tamu",
            off: "Nonaktif: tamu diarahkan ke halaman 1"
        },
        {
            field: "tampilkanGulungan",
            name: "Gulungan",
            id: "introSetting",
            message: settingsMessage,
            on: "Aktif: muncul untuk tamu",
            off: "Nonaktif: tamu langsung ke cover undangan"
        },
        {
            field: "catatAktivitas",
            name: "Pencatatan",
            id: "logSetting",
            message: document.getElementById("logSettingMessage"),
            on: "Aktif: kunjungan tamu dicatat",
            off: "Nonaktif: kunjungan tamu tidak dicatat"
        }
    ];

    SETTINGS.forEach(setting => {
        setting.input = document.getElementById(setting.id);
        setting.status = document.getElementById(`${setting.id}Status`);
        setting.input.addEventListener("change", () => saveSetting(setting));
    });

    function renderSetting(setting) {
        setting.status.textContent = setting.input.checked ? setting.on : setting.off;
    }

    async function loadSettings() {
        SETTINGS.forEach(setting => {
            setting.input.disabled = true;
            setting.status.textContent = "Memuat pengaturan...";
            setting.message.textContent = "";
        });

        try {
            const snapshot = await getDoc(settingsRef);
            const saved = snapshot.exists() ? snapshot.data() : {};

            SETTINGS.forEach(setting => {
                setting.input.checked = saved[setting.field] !== false;
                setting.input.disabled = false;
                renderSetting(setting);
            });
        } catch (error) {
            console.error("Failed to load the settings:", error);

            SETTINGS.forEach(setting => {
                setting.status.textContent = "Pengaturan belum bisa dimuat.";
                setting.message.textContent =
                    error.code === "permission-denied"
                        ? saveErrorMessage(error)
                        : "Periksa koneksi, lalu buka menu ini lagi.";
            });
        }
    }

    async function saveSetting(setting) {
        const { input, message, name } = setting;
        const enabled = input.checked;

        input.disabled = true;
        message.textContent = "Menyimpan...";

        try {
            await setDoc(settingsRef, { [setting.field]: enabled }, { merge: true });
            noteAdminAction(`${enabled ? "Mengaktifkan" : "Menonaktifkan"} ${name}`);
            message.textContent =
                `Tersimpan. ${name} sekarang ${enabled ? "aktif" : "nonaktif"}.`;
        } catch (error) {
            console.error("Failed to save the setting:", error);
            input.checked = !enabled;
            message.textContent = saveErrorMessage(error);
        } finally {
            input.disabled = false;
            renderSetting(setting);
        }
    }


    // =====================================
    // 19B. ADMIN ACCOUNTS (SUPER ADMIN ONLY)
    // A document "admin/{User UID}" gives an account access.
    // The real protection is in the Firestore rules.
    // =====================================

    // Keep both the same as in the Firestore rules
    const SUPER_ADMIN_UID = "6VMdO0HcHGNkXY39KLP8tya4EQg2";
    const MAIN_ADMIN_UID = "bRIFAGkSUXXlkpdHknsZ7Ul03Ph1";

    // Used until the super admin chooses another name
    const MAIN_ADMIN_NAME = "Mariam";
    const SUPER_ADMIN_NAME = "Super Admin";

    let currentRole = null;

    const roleLabel = document.getElementById("roleLabel");
    const adminList = document.getElementById("adminList");
    const adminForm = document.getElementById("adminForm");
    const adminName = document.getElementById("adminName");
    const adminUid = document.getElementById("adminUid");
    const addAdminButton = document.getElementById("addAdminButton");
    const adminMessage = document.getElementById("adminMessage");

    function createSuperAccount(name) {
        return {
            role: "super",
            name: name && name !== SUPER_ADMIN_NAME
                ? `${name} (${SUPER_ADMIN_NAME})`
                : SUPER_ADMIN_NAME
        };
    }

    // The role and name of an account, or null when it has no access
    async function getAccount(user) {
        if (user.uid === SUPER_ADMIN_UID) {
            try {
                const saved = await getDoc(doc(db, "admin", user.uid));

                return createSuperAccount(saved.data()?.name);
            } catch (error) {
                // The name is only for display
                return createSuperAccount();
            }
        }

        // The main admin always has access; only the name can be changed
        const isMain = user.uid === MAIN_ADMIN_UID;
        const mainAccount = { role: "admin", name: `${MAIN_ADMIN_NAME} (Admin)` };

        try {
            const snapshot = await getDoc(doc(db, "admin", user.uid));

            if (!snapshot.exists()) return isMain ? mainAccount : null;

            return { role: "admin", name: `${snapshot.data().name} (Admin)` };
        } catch (error) {
            if (isMain) return mainAccount;
            if (error.code === "permission-denied") return null;

            // Only the connection failed; the rules still guard the data
            console.error("Failed to check the account:", error);
            return { role: "admin", name: "Admin" };
        }
    }

    function showRole(role) {
        currentRole = role;

        document.querySelectorAll("[data-super-only]").forEach(element => {
            element.hidden = role !== "super";
        });
        document.querySelectorAll("[data-admin-only]").forEach(element => {
            element.hidden = role !== "admin";
        });

        roleLabel.textContent = role === "super" ? "Super Admin" : "Admin";
    }

    async function renameAdmin(id, oldName, button) {
        const name = prompt("Nama admin:", oldName)?.trim().slice(0, 50);

        if (name === undefined || name === oldName) return;

        if (!name) {
            adminMessage.textContent = "Nama admin tidak boleh kosong.";
            return;
        }

        button.disabled = true;

        try {
            await setDoc(doc(db, "admin", id), { name }, { merge: true });
            noteAdminAction(`Mengubah nama admin ${oldName} menjadi ${name}`);
            adminMessage.textContent =
                `Nama admin sekarang ${name}. Berlaku saat ia masuk berikutnya.`;
            await loadAdmins();
        } catch (error) {
            console.error("Failed to rename the admin:", error);
            adminMessage.textContent = saveErrorMessage(error);
            button.disabled = false;
        }
    }

    async function removeAdmin(id, name, button) {
        if (!confirm(`Hapus akses admin untuk ${name}?`)) return;

        button.disabled = true;

        try {
            await deleteDoc(doc(db, "admin", id));
            noteAdminAction(`Menghapus akses admin ${name}`);
            adminMessage.textContent = `Akses ${name} sudah dihapus.`;
            await loadAdmins();
        } catch (error) {
            console.error("Failed to remove the admin:", error);
            adminMessage.textContent = saveErrorMessage(error);
            button.disabled = false;
        }
    }

    // kind: "super" (fixed), "main" (name only), or "added"
    function createAdminRow(id, name, kind) {
        const row = document.createElement("div");
        const text = document.createElement("div");
        const actions = document.createElement("div");
        const label = {
            super: "Super admin",
            main: "Admin utama",
            added: "Admin tambahan"
        }[kind];

        text.append(
            createText("strong", name),
            createText("span", label, `admin-kind is-${kind}`),
            createText("small", `UID: ${id}`)
        );
        row.className = "admin-row";
        actions.className = "admin-row-actions";
        row.append(text);

        if (kind === "super") return row;

        const editButton = createText("button", "✎ Edit nama", "log-button");

        editButton.type = "button";
        editButton.setAttribute("aria-label", `Edit nama ${name}`);
        editButton.addEventListener("click", () => renameAdmin(id, name, editButton));
        actions.append(editButton);

        if (kind === "added") {
            const removeButton = createText("button", "Hapus", "card-delete-button");

            removeButton.type = "button";
            removeButton.setAttribute("aria-label", `Hapus akses ${name}`);
            removeButton.addEventListener("click", () => removeAdmin(id, name, removeButton));
            actions.append(removeButton);
        }

        row.append(actions);
        return row;
    }

    async function loadAdmins() {
        try {
            const snapshot = await getDocs(collection(db, "admin"));
            const names = new Map(
                snapshot.docs.map(item => [item.id, item.data().name || "Admin"])
            );
            const mainName = names.get(MAIN_ADMIN_UID) || MAIN_ADMIN_NAME;

            const superName = names.get(SUPER_ADMIN_UID) || SUPER_ADMIN_NAME;

            names.delete(MAIN_ADMIN_UID);
            names.delete(SUPER_ADMIN_UID);

            // Logged out while loading
            if (currentRole !== "super") return;

            adminList.replaceChildren(
                createAdminRow(SUPER_ADMIN_UID, superName, "super"),
                createAdminRow(MAIN_ADMIN_UID, mainName, "main"),
                ...[...names].map(([id, name]) => createAdminRow(id, name, "added"))
            );
        } catch (error) {
            console.error("Failed to load the admins:", error);
            adminList.replaceChildren(createText(
                "p",
                error.code === "permission-denied"
                    ? "Daftar admin belum bisa dibuka. Pasang dulu aturan Firestore yang baru."
                    : "Daftar admin belum bisa dimuat. Periksa koneksi, lalu buka menu ini lagi."
            ));
        }
    }

    adminForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = adminName.value.trim();
        const uid = adminUid.value.trim();

        if (!name) {
            adminMessage.textContent = "Nama admin wajib diisi.";
            return;
        }

        // An email address or a cut-off UID would never work
        if (!/^[A-Za-z0-9]{20,128}$/.test(uid)) {
            adminMessage.textContent =
                "User UID tidak sesuai. Isinya huruf dan angka, bukan alamat email.";
            return;
        }

        if (uid === SUPER_ADMIN_UID) {
            adminMessage.textContent = "Akun ini sudah menjadi super admin.";
            return;
        }

        if (uid === MAIN_ADMIN_UID) {
            adminMessage.textContent = "Akun ini sudah menjadi admin utama.";
            return;
        }

        addAdminButton.disabled = true;
        adminMessage.textContent = "Menyimpan...";

        try {
            await setDoc(doc(db, "admin", uid), { name, createdAt: serverTimestamp() });
            adminForm.reset();
            noteAdminAction(`Memberi akses admin ke ${name}`);
            adminMessage.textContent = `${name} sekarang bisa masuk sebagai admin.`;
            await loadAdmins();
        } catch (error) {
            console.error("Failed to add the admin:", error);
            adminMessage.textContent = saveErrorMessage(error);
        } finally {
            addAdminButton.disabled = false;
        }
    });


    // =====================================
    // 19B-2. PROFILE ICON AND OWN ACCOUNT
    // =====================================

    const accountSection = document.getElementById("accountSection");
    const accountMessage = document.getElementById("accountMessage");
    const ownNameButton = document.getElementById("ownNameButton");
    const profile = document.getElementById("profile");
    const profileButton = document.getElementById("profileButton");
    const profileMenu = document.getElementById("profileMenu");

    // "Siti Mariam" becomes "SM", "Mariam" becomes "M"
    function getInitials(name) {
        const words = name.split(/\s+/).filter(word => /^[\p{L}\p{N}]/u.test(word));
        const chosen = words.length > 1 ? [words[0], words.at(-1)] : words;

        return chosen.map(word => [...word][0]).join("").toUpperCase() || "A";
    }

    // Fills every place that shows the account, or empties it after logout
    function showAccount(account, user) {
        // The role is shown separately, not behind the name
        const name = account ? account.name.replace(/ \((Super )?Admin\)$/, "") : "";
        const since = user?.metadata?.lastSignInTime;
        const values = {
            name,
            initials: account ? getInitials(name) : "",
            email: user?.email || "",
            role: account ? (account.role === "super" ? "Super Admin" : "Admin") : "",
            since: since
                ? new Date(since).toLocaleString("id-ID", {
                    weekday: "long", day: "numeric", month: "long",
                    hour: "2-digit", minute: "2-digit"
                })
                : "-"
        };

        document.querySelectorAll("[data-account]").forEach(element => {
            element.textContent = values[element.dataset.account];
        });
    }

    function openProfileMenu(open) {
        profileMenu.hidden = !open;
        profileButton.setAttribute("aria-expanded", open);
    }

    profileButton.addEventListener("click", () => {
        openProfileMenu(profileMenu.hidden);
    });

    // Every choice closes the menu, and so does a tap outside
    profileMenu.addEventListener("click", event => {
        if (event.target.closest("button")) openProfileMenu(false);
    });

    document.addEventListener("pointerdown", event => {
        if (!profileMenu.hidden && !profile.contains(event.target)) openProfileMenu(false);
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || profileMenu.hidden) return;

        openProfileMenu(false);
        profileButton.focus();
    });

    // Firebase sends a link; the owner of the e-mail chooses the password
    async function sendPasswordLink() {
        const email = currentUser?.email;

        if (!email) return;
        if (!confirm(`Kirim link ganti password ke ${email}?`)) return;

        document.querySelector('[data-menu="account"]').click();
        accountMessage.textContent = "Mengirim...";

        try {
            // The e-mail and its page are in Indonesian
            auth.languageCode = "id";
            await sendPasswordResetEmail(auth, email);
            noteAdminAction("Meminta link ganti password");
            accountMessage.textContent =
                `Link sudah dikirim ke ${email}. Periksa juga folder Spam.`;
        } catch (error) {
            console.error("Failed to send the password link:", error);
            accountMessage.textContent = error.code === "auth/too-many-requests"
                ? "Terlalu sering mencoba. Tunggu beberapa saat, lalu coba lagi."
                : "Link belum terkirim. Periksa koneksi, lalu coba lagi.";
        }
    }

    document.querySelectorAll("[data-reset-password]").forEach(button => {
        button.addEventListener("click", sendPasswordLink);
    });

    // Only the super admin may change names, also in the Firestore rules
    ownNameButton.addEventListener("click", async () => {
        const user = currentUser;
        const oldName = document.querySelector('[data-account="name"]').textContent;
        const name = prompt("Nama Anda:", oldName)?.trim().slice(0, 40);

        if (name === undefined || name === oldName) return;

        if (!name) {
            accountMessage.textContent = "Nama tidak boleh kosong.";
            return;
        }

        ownNameButton.disabled = true;
        accountMessage.textContent = "Menyimpan...";

        try {
            await setDoc(doc(db, "admin", user.uid), { name }, { merge: true });

            const account = createSuperAccount(name);

            await noteAdminAction(`Mengubah nama admin ${oldName} menjadi ${name}`);
            rememberAccountName(account.name);
            showAccount(account, user);
            accountMessage.textContent = `Nama Anda sekarang ${name}.`;
            await loadAdmins();
        } catch (error) {
            console.error("Failed to change the own name:", error);
            accountMessage.textContent = saveErrorMessage(error);
        } finally {
            ownNameButton.disabled = false;
        }
    });


    // =====================================
    // 19C. ACTIVITY LOG
    // Visits of guests are written by js/visit-log.js
    // =====================================

    // Rows on one page, and entries in one request
    const LOG_ROWS = 50;
    const LOG_READ = 500;
    const LOG_OVERLAP = 10 * 1000;
    const ADMIN_QUIET_TIME = 30 * 60 * 1000;
    const ADMIN_VISIT_KEY = "amarMariamAdminVisit";

    const logSection = document.getElementById("logSection");
    const logList = document.getElementById("logList");
    const logSummary = document.getElementById("logSummary");
    const logMessage = document.getElementById("logMessage");
    const logSearch = document.getElementById("logSearch");
    const logFilter = document.getElementById("logFilter");
    const refreshLogButton = document.getElementById("refreshLogButton");
    const logPages = document.getElementById("logPages");
    const clearLogButton = document.getElementById("clearLogButton");

    const logRef = collection(db, "log_aktivitas");
    const logTime = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit"
    });
    const logDay = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    // Shown together by the filter "Rekening & QRIS"
    const GIFT_ACTIONS = [
        "Menyalin rekening SeaBank",
        "Menyalin rekening BCA",
        "Membuka QRIS",
        "Mengunduh QRIS"
    ];

    // As they are saved, and the same with phone names and real dates
    let logRecords = [];
    let logEntries = [];
    let logPage = 1;
    let logArchiver = null;
    let logStats = null;
    let logOpened = null;

    // Numbers of entries that have been cleared; null: not read yet
    const logArchiveRef = collection(db, "arsip_statistik");
    let logArchive = null;
    let accountName = "Admin";

    function rememberAccountName(name) {
        accountName = name;

        try {
            // The invitation pages mark visits from this browser as admin
            localStorage.setItem("amarMariamAdminName", name);
        } catch (error) {
            // Without browser storage the visits count as a guest
        }
    }

    async function noteAdminVisit(name) {
        rememberAccountName(name);

        try {
            const last = JSON.parse(localStorage.getItem(ADMIN_VISIT_KEY)) || {};

            if (last.name === name && Date.now() - last.time < ADMIN_QUIET_TIME) return;
        } catch (error) {
            // Without browser storage every login is noted
        }

        if (!await noteAdminAction("Masuk ke admin")) return;

        try {
            localStorage.setItem(
                ADMIN_VISIT_KEY,
                JSON.stringify({ name, time: Date.now() })
            );
        } catch (error) {
            // Without browser storage every login is noted
        }
    }

    // Resolves to true when the action has been noted
    async function noteAdminAction(action) {
        const entry = {
            name: accountName.slice(0, 60),
            role: "admin",
            action: action.slice(0, 200),
            page: "Halaman admin",
            createdAt: serverTimestamp()
        };

        // One admin account is used on several phones, so the phone shows
        // who it was. Not for the super admin, who reads the log.
        const isSuperAdmin = currentRole === "super";

        try {
            const device = isSuperAdmin ? "" : ((await window.adminDevice) || "").slice(0, 120);

            try {
                await addDoc(logRef, device ? { ...entry, device } : entry);
            } catch (error) {
                // Older Firestore rules refuse the device: note the rest
                if (!device || error.code !== "permission-denied") throw error;

                await addDoc(logRef, entry);
            }

            return true;
        } catch (error) {
            // Never in the way of the work itself
            console.warn("The action could not be noted:", error);
            return false;
        }
    }

    function createLogRow(entry) {
        const row = document.createElement("div");
        const card = document.createElement("div");
        const text = document.createElement("div");
        const side = document.createElement("div");

        // A tap on the name shows everything from this person
        const name = document.createElement("strong");
        const nameButton = createText("button", entry.name, "log-name");

        nameButton.type = "button";
        nameButton.addEventListener("click", () => logStats?.chooseName(entry.name));
        name.append(nameButton);
        text.append(name, createText("small", entry.action));

        // Entries from before this was noted have no device
        if (entry.device) text.append(createText("small", entry.device, "log-device"));

        side.append(
            createText("time", entry.time ? logTime.format(entry.time) : "Baru saja"),
            createText(
                "span",
                entry.page,
                `log-page${entry.role === "admin" ? " is-admin" : ""}`
            )
        );

        row.className = "log-row";
        card.className = "log-card";
        side.className = "log-side";
        card.append(text, side);
        row.append(card);

        return row;
    }

    // Opens the long text of the entry between the two lines
    import("./log-reader.js")
        .then(({ startLogReader }) => {
            startLogReader(logList, document.getElementById("logMarker"));
        })
        .catch(error => {
            // "Selengkapnya" still opens the text by hand
            console.warn("The log reader could not be loaded:", error);
        });

    function getDayName(time) {
        const yesterday = new Date();

        yesterday.setDate(yesterday.getDate() - 1);

        if (!time || time.toDateString() === new Date().toDateString()) return "Hari ini";
        if (time.toDateString() === yesterday.toDateString()) return "Kemarin";

        return logDay.format(time);
    }

    // The rows with a heading for each day
    function createLogRows(entries) {
        const rows = [];
        let currentDay = "";

        entries.forEach(entry => {
            const day = getDayName(entry.time);

            if (day !== currentDay) {
                currentDay = day;
                rows.push(createText("h3", day, "log-day"));
            }

            rows.push(createLogRow(entry));
        });

        return rows;
    }

    // Factory code to shop name, loaded when the log is opened
    let phoneNames = null;

    async function loadPhoneNames() {
        if (phoneNames) return;

        try {
            const { PHONE_NAMES } = await import("./phone-names.js");
            const names = new Map();

            Object.entries(PHONE_NAMES).forEach(([name, codes]) => {
                codes.split(",").forEach(code => names.set(code.trim().toLowerCase(), name));
            });

            phoneNames = names;
        } catch (error) {
            // The log is still useful with only the codes
            console.warn("The phone names could not be loaded:", error);
        }
    }

    // "Samsung SM-A546E, Android 14" becomes
    // "Samsung Galaxy A54 5G (SM-A546E), Android 14"
    function nameDevice(device) {
        if (!device || !phoneNames) return device;

        const [phone, ...rest] = device.split(", ");

        // The noted brand is not part of most codes
        const code = [phone, phone.replace(/^\S+ /, "")]
            .find(text => phoneNames.has(text.toLowerCase()));

        if (!code) return device;

        const name = phoneNames.get(code.toLowerCase());
        const label = name.toLowerCase().endsWith(code.toLowerCase())
            ? name
            : `${name} (${code})`;

        return [label, ...rest].join(", ");
    }

    function readLogEntry(record) {
        return {
            ...record,
            action: record.action || "Membuka halaman",
            device: nameDevice(record.device),
            time: record.time ? new Date(record.time) : undefined
        };
    }

    // The entries that match the search field and the filter
    function filterLog(entries) {
        const search = logSearch.value.trim().toLowerCase();

        return entries.filter(entry =>
            (
                !logFilter.value ||
                entry.role === logFilter.value ||
                entry.action === logFilter.value ||
                (logFilter.value === "nama" && entry.action.startsWith("Mengubah nama ucapan")) ||
                (logFilter.value === "kode" && /pemeriksa kode|sumber halaman/.test(entry.action)) ||
                (logFilter.value === "kado" && GIFT_ACTIONS.includes(entry.action))
            ) &&
            `${entry.name} ${entry.action} ${entry.device || ""}`.toLowerCase().includes(search)
        );
    }

    // Changes of the search, the filter, or the charts start at page 1
    function showLogFromStart() {
        logPage = 1;
        renderLogStats();
        renderLog();
    }

    function renderLogStats() {
        const archive = logArchive || { entries: [], renames: [], sent: [] };
        const all = [...logEntries, ...archive.entries];

        logStats?.show(filterLog(all));
        logOpened?.show(allGuests, all, {
            renames: [...archive.renames, ...logArchiver.findRenames(logEntries)],
            sent: [...archive.sent, ...logArchiver.findSent(logEntries)]
        });
    }

    async function loadLogArchive() {
        if (logArchive) return;

        try {
            const snapshot = await getDocs(logArchiveRef);

            logArchive = logArchiver.unpackEntries(snapshot.docs.map(item => item.data()));
        } catch (error) {
            // Older Firestore rules: the statistics only count the log
            console.warn("The saved statistics could not be loaded:", error);
        }
    }

    function getShownLog() {
        const entries = filterLog(logEntries);

        return logStats ? entries.filter(logStats.matches) : entries;
    }

    function createPageButton(label, page, name) {
        const button = createText("button", label);

        button.type = "button";
        button.disabled = !page;
        button.setAttribute("aria-label", name || `Halaman ${page}`);
        button.addEventListener("click", () => {
            logPage = page;
            renderLog();
            logList.scrollTop = 0;
        });

        return button;
    }

    // Lihat lainnya    ‹ 1 … 5 … 12 ›
    // The next buttons are off when there is nothing further
    function renderLogPages(total) {
        const near = logPage <= 3 ? [2, 3]
            : logPage >= total - 2 ? [total - 2, total - 1]
                : [logPage];
        const numbers = [...new Set([1, ...near, total])]
            .filter(page => page >= 1 && page <= total)
            .sort((one, two) => one - two);
        const next = logPage < total ? logPage + 1 : 0;
        const more = createPageButton("Lihat lainnya", next, "Lihat lainnya");
        const list = document.createElement("div");
        const buttons = [
            createPageButton("‹", logPage > 1 ? logPage - 1 : 0, "Halaman sebelumnya")
        ];

        numbers.forEach((page, index) => {
            const gap = page - (numbers[index - 1] || 0);

            // One missing number is simply shown
            if (gap === 2) buttons.push(createPageButton(page - 1, page - 1));
            if (gap > 2) buttons.push(createText("span", "…"));

            const button = createPageButton(page, page);

            if (page === logPage) button.setAttribute("aria-current", "page");
            buttons.push(button);
        });

        buttons.push(createPageButton("›", next, "Halaman berikutnya"));
        more.className = "log-next";
        list.className = "log-numbers";
        list.append(...buttons);
        logPages.replaceChildren(more, list);
        logPages.hidden = !logEntries.length;
    }

    function renderLog() {
        const shown = getShownLog();
        const total = Math.max(1, Math.ceil(shown.length / LOG_ROWS));
        const guests = new Set(
            shown.filter(entry => entry.role === "tamu").map(entry => entry.name)
        );

        logPage = Math.min(logPage, total);
        logSummary.textContent = logEntries.length
            ? `${guests.size} nama tamu dalam ${shown.length} catatan. ` +
                `Halaman ${logPage} dari ${total}.`
            : "Belum ada catatan.";

        logList.replaceChildren(...createLogRows(
            shown.slice((logPage - 1) * LOG_ROWS, logPage * LOG_ROWS)
        ));
        logList.querySelectorAll(".log-row small:not(.log-device)").forEach(text => collapseText(text, 2));
        renderLogPages(total);

        if (logEntries.length && !shown.length) {
            logList.append(createText("p", "Tidak ada yang cocok."));
        }
    }

    function toLogRecord(item) {
        const { createdAt, ...record } = item.data();

        return { ...record, id: item.id, time: createdAt?.toDate?.().getTime() };
    }

    // Reads from the newest entry back to "since", or everything
    async function readLogRecords(since) {
        const records = [];
        const rules = since ? [where("createdAt", ">", new Date(since))] : [];
        let last = null;

        for (;;) {
            const snapshot = await getDocs(query(
                logRef,
                ...rules,
                orderBy("createdAt", "desc"),
                ...(last ? [startAfter(last)] : []),
                limit(LOG_READ)
            ));

            records.push(...snapshot.docs.map(toLogRecord));
            last = snapshot.docs[snapshot.docs.length - 1];

            if (snapshot.docs.length < LOG_READ) return records;

            logSummary.textContent = `Memuat log... ${records.length}`;
        }
    }

    async function loadLogStats() {
        if (logStats) return;

        try {
            const [{ createLogStats }, { createOpenedList }, archiver] = await Promise.all([
                import("./log-stats.js"),
                import("./log-opened.js"),
                import("./log-archive.js")
            ]);

            logArchiver = archiver;

            logStats = logStats || createLogStats({
                card: document.getElementById("logStats"),
                units: document.getElementById("statsUnits"),
                bars: document.getElementById("statsBars"),
                ring: document.getElementById("statsRing"),
                legend: document.getElementById("statsLegend"),
                choices: document.getElementById("statsChoices"),
                log: document.getElementById("logCard"),
                keepOpen: () => logEntries.length + (logArchive?.entries.length || 0) > 0
            }, () => {
                logPage = 1;
                renderLog();
                logList.scrollTop = 0;
            });

            logOpened = logOpened || createOpenedList(
                document.getElementById("statsOpened"),
                OWNERS,
                (name, names) => {
                    logSearch.value = "";
                    logFilter.value = "";
                    renderLogStats();
                    logStats.showPerson(name, names);
                    document.getElementById("logStats").scrollIntoView({ behavior: "smooth" });
                }
            );
        } catch (error) {
            // The log works without the charts
            console.warn("The statistics could not be loaded:", error);
        }
    }

    // Resolves to true when the newest log is ready
    async function loadLog() {
        refreshLogButton.disabled = true;
        logMessage.textContent = "";
        logSummary.textContent = "Memuat log...";

        try {
            await Promise.all([loadPhoneNames(), loadLogStats()]);

            // Entries never change, so a refresh only reads the new ones.
            // Those that had no server time yet are read again.
            let records = logRecords.filter(record => record.time);

            if (records.length) {
                // A little overlap, in case two phones wrote at the same time
                const fresh = await readLogRecords(records[0].time - LOG_OVERLAP);
                const known = new Set(fresh.map(record => record.id));
                const count = (await getCountFromServer(logRef)).data().count;

                records = [...fresh, ...records.filter(record => !known.has(record.id))];

                // Cleared in the meantime on another device
                if (count < records.filter(record => record.time).length) {
                    logArchive = null;
                    records = await readLogRecords();
                }
            } else {
                records = await readLogRecords();
            }

            if (logStats) await loadLogArchive();

            // Logged out while loading
            if (currentRole !== "super") return false;

            logRecords = records;
            logEntries = records.map(readLogEntry);
            renderLogStats();
            renderLog();

            return true;
        } catch (error) {
            console.error("Failed to load the log:", error);
            logSummary.textContent = "Log belum bisa dimuat.";
            logMessage.textContent = error.code === "permission-denied"
                ? "Akses ditolak. Pasang dulu aturan Firestore yang baru."
                : "Periksa koneksi, lalu tekan Refresh.";

            return false;
        } finally {
            refreshLogButton.disabled = false;
        }
    }

    function clearLogView() {
        logRecords = [];
        logEntries = [];
        logPage = 1;
        logSearch.value = "";
        logFilter.value = "";
        logList.replaceChildren();
        logMessage.textContent = "";
        logExportMessage.textContent = "";
        document.querySelector(".log-print")?.remove();
        logPeriod.value = "all";
        logDate.hidden = true;
        logDate.value = "";
        logPages.hidden = true;
        logArchive = null;
        logStats?.reset();
        logOpened?.reset();
    }


    // ---------- Print and Excel ----------

    const logPeriod = document.getElementById("logPeriod");
    const logDate = document.getElementById("logDate");
    const printLogButton = document.getElementById("printLogButton");
    const exportLogButton = document.getElementById("exportLogButton");
    const logExportMessage = document.getElementById("logExportMessage");

    const logFullDate = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    // For the file name: 2027-01-09
    function toDateText(date) {
        return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
            .map(part => String(part).padStart(2, "0"))
            .join("-");
    }

    // The chosen day, or null for everything
    function getChosenDay() {
        const day = new Date();

        if (logPeriod.value === "all") return null;

        if (logPeriod.value === "date") {
            const [year, month, date] = logDate.value.split("-").map(Number);

            return new Date(year, month - 1, date);
        }

        if (logPeriod.value === "yesterday") day.setDate(day.getDate() - 1);
        day.setHours(0, 0, 0, 0);

        return day;
    }

    // Everything from the chosen period, with the newest entries
    async function readLogPeriod(day) {
        if (!await loadLog()) throw new Error("The log could not be read");
        if (!day) return logEntries;

        return logEntries.filter(entry => entry.time?.toDateString() === day.toDateString());
    }

    async function exportLog(print) {
        if (logPeriod.value === "date" && !logDate.value) {
            logExportMessage.textContent = "Pilih tanggalnya dulu.";
            logDate.focus();
            return;
        }

        printLogButton.disabled = true;
        exportLogButton.disabled = true;
        logExportMessage.textContent = "Menyiapkan data...";

        try {
            const day = getChosenDay();
            const [exporter, all] = await Promise.all([
                import("./log-export.js"),
                readLogPeriod(day)
            ]);

            // Oldest first, easier to read on paper
            const entries = filterLog(all)
                .filter(entry => entry.time && (!logStats || logStats.matches(entry)))
                .reverse();

            if (currentRole !== "super") return;

            if (!entries.length) {
                logExportMessage.textContent = "Tidak ada catatan untuk pilihan ini.";
                return;
            }

            const filters = [
                logFilter.value && logFilter.selectedOptions[0].textContent,
                logSearch.value.trim() && `pencarian "${logSearch.value.trim()}"`,
                ...(logStats?.describe() || [])
            ].filter(Boolean).join(", ");
            const note = `Periode: ${day ? logFullDate.format(day) : "semua hari"}. ` +
                `Jumlah: ${entries.length} catatan.` +
                (filters ? ` Saringan: ${filters}.` : "");

            if (print) {
                logExportMessage.textContent = "";
                exporter.printLog(entries, note);
                return;
            }

            const link = document.createElement("a");

            link.href = URL.createObjectURL(exporter.createWorkbook(entries, note));
            link.download = day
                ? `log-aktivitas-${toDateText(day)}.xlsx`
                : `log-aktivitas-semua-sampai-${toDateText(new Date())}.xlsx`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 60000);

            logExportMessage.textContent =
                `${entries.length} catatan disimpan ke ${link.download}.`;
        } catch (error) {
            console.error("Failed to export the log:", error);
            logExportMessage.textContent =
                "Data belum bisa disiapkan. Periksa koneksi, lalu coba lagi.";
        } finally {
            printLogButton.disabled = false;
            exportLogButton.disabled = false;
        }
    }

    logPeriod.addEventListener("change", () => {
        logDate.hidden = logPeriod.value !== "date";
        logDate.max = toDateText(new Date());
        logExportMessage.textContent = "";
    });

    printLogButton.addEventListener("click", () => exportLog(true));
    exportLogButton.addEventListener("click", () => exportLog(false));

    logSearch.addEventListener("input", showLogFromStart);
    logFilter.addEventListener("change", showLogFromStart);
    refreshLogButton.addEventListener("click", async () => {
        // Another admin may have added guests
        await Promise.all([loadGuests(), loadLog()]);
    });

    clearLogButton.addEventListener("click", async () => {
        if (!confirm(
            "Hapus semua log aktivitas? Rincian catatannya tidak bisa dikembalikan. " +
            "Angka di statistik tetap disimpan."
        )) return;

        let message = "Semua log sudah dihapus. Angka statistik tetap ada.";

        clearLogButton.disabled = true;
        logMessage.textContent = "Menghapus...";

        try {
            const { packEntries } = await import("./log-archive.js");

            // A batch holds at most 500 changes. The numbers are saved in
            // the same batch, so nothing is lost or counted twice.
            for (;;) {
                const snapshot = await getDocs(query(logRef, limit(400)));

                if (!snapshot.docs.length) break;

                const batch = writeBatch(db);

                batch.set(doc(logArchiveRef), packEntries(
                    snapshot.docs.map(item => readLogEntry(toLogRecord(item)))
                ));
                snapshot.docs.forEach(item => {
                    batch.delete(doc(db, "log_aktivitas", item.id));
                });
                await batch.commit();
            }
        } catch (error) {
            console.error("Failed to clear the log:", error);
            message = error.code === "permission-denied"
                ? "Log belum dihapus. Pasang dulu aturan Firestore yang baru, supaya statistik ikut tersimpan."
                : "Belum semua log terhapus. Coba lagi.";
        }

        try {
            clearLogView();
            await loadLog();
            logMessage.textContent = message;
        } finally {
            clearLogButton.disabled = false;
        }
    });


    // =====================================
    // 19D. COUPLE PHOTOS
    // Shown by js/couple-photos.js. The setting "foto_<name>" holds
    // the time of the last change, 0 means the original photo.
    // =====================================

    const COUPLE_PHOTOS = "foto_mempelai";

    const COUPLE_SLOTS = [
        { name: "wanita1", label: "Mempelai wanita, halaman 1", file: "wanita.jpg", width: 900, height: 1200 },
        { name: "pria1", label: "Mempelai pria, halaman 1", file: "pria.jpg", width: 900, height: 1200 },
        { name: "wanita2", label: "Mempelai wanita, halaman 2", file: "wanita.jpg", width: 900, height: 1200 },
        { name: "pria2", label: "Mempelai pria, halaman 2", file: "pria.jpg", width: 900, height: 1200 },
        { name: "berdua3", label: "Foto berdua, halaman 3", file: "amar-mariam.jpg", width: 1080, height: 1440 }
    ];

    const coupleSection = document.getElementById("coupleSection");
    const coupleList = document.getElementById("coupleList");
    const coupleMessage = document.getElementById("coupleMessage");

    // Draws the chosen part of the photo; the sliders run from 0 to 100
    function drawCrop(canvas, image, zoom, left, top) {
        const scale = zoom / 100 * Math.max(
            canvas.width / image.naturalWidth,
            canvas.height / image.naturalHeight
        );
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const context = canvas.getContext("2d");

        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = "high";
        context.drawImage(
            image,
            (canvas.width - width) * left / 100,
            (canvas.height - height) * top / 100,
            width,
            height
        );
    }

    function exportCrop(canvas) {
        for (const quality of [0.86, 0.78, 0.68, 0.55, 0.4]) {
            const data = canvas.toDataURL("image/jpeg", quality);

            if (data.length <= 420_000) return data;
        }

        throw new Error("image-too-large");
    }

    function createSlider(text, minimum, maximum, value) {
        const label = createText("label", text, "couple-slider");
        const input = document.createElement("input");

        input.type = "range";
        input.min = minimum;
        input.max = maximum;
        input.value = value;
        label.append(input);

        return { label, input };
    }

    // The card turns into an editor to place the new photo
    function openCoupleEditor(card, slot, image, current) {
        const canvas = document.createElement("canvas");
        const zoom = createSlider("Perbesar", 100, 300, 100);
        const left = createSlider("Geser kiri dan kanan", 0, 100, 50);
        const top = createSlider("Geser atas dan bawah", 0, 100, 30);
        const message = createText("p", "", "setting-message");
        const cancelButton = createText("button", "Batal", "log-button");
        const saveButton = createText("button", "Simpan foto", "log-button couple-save");
        const actions = document.createElement("div");

        function draw() {
            drawCrop(
                canvas,
                image,
                Number(zoom.input.value),
                Number(left.input.value),
                Number(top.input.value)
            );
        }

        canvas.width = slot.width;
        canvas.height = slot.height;
        canvas.className = "couple-preview";
        draw();

        [zoom, left, top].forEach(({ input }) => input.addEventListener("input", draw));

        message.setAttribute("role", "status");
        cancelButton.type = "button";
        saveButton.type = "button";
        actions.className = "couple-actions";
        actions.append(cancelButton, saveButton);

        cancelButton.addEventListener("click", () => {
            card.replaceWith(createCoupleCard(slot, current));
        });

        saveButton.addEventListener("click", async () => {
            saveButton.disabled = true;
            cancelButton.disabled = true;
            message.textContent = "Menyimpan foto...";

            try {
                const imageData = exportCrop(canvas);
                const batch = writeBatch(db);

                // Photo and setting change together
                batch.set(doc(db, COUPLE_PHOTOS, slot.name), {
                    imageData,
                    updatedAt: serverTimestamp()
                });
                batch.set(settingsRef, { [`foto_${slot.name}`]: Date.now() }, { merge: true });
                await batch.commit();

                noteAdminAction(`Mengganti foto: ${slot.label}`);
                card.replaceWith(createCoupleCard(slot, imageData));
                coupleMessage.textContent = `Tersimpan. ${slot.label} sudah diganti.`;
            } catch (error) {
                console.error("Failed to save the couple photo:", error);
                message.textContent = error.message === "image-too-large"
                    ? "Foto terlalu besar. Coba foto lain."
                    : saveErrorMessage(error);
                saveButton.disabled = false;
                cancelButton.disabled = false;
            }
        });

        card.replaceChildren(
            createText("h3", slot.label),
            canvas,
            zoom.label,
            left.label,
            top.label,
            message,
            actions
        );
    }

    // "current" is the chosen photo, or an empty text for the original
    function createCoupleCard(slot, current) {
        const card = document.createElement("div");
        const image = document.createElement("img");
        const fileInput = document.createElement("input");
        const changeButton = createText("button", "Ganti foto", "log-button");
        const resetButton = createText("button", "Kembalikan foto asli", "card-delete-button");
        const message = createText("p", "", "setting-message");
        const actions = document.createElement("div");

        image.src = current || `../assets/images/${slot.file}`;
        image.alt = slot.label;
        image.className = "couple-preview";
        image.style.aspectRatio = `${slot.width} / ${slot.height}`;

        fileInput.type = "file";
        fileInput.accept = "image/*";
        fileInput.hidden = true;

        changeButton.type = "button";
        changeButton.addEventListener("click", () => fileInput.click());

        fileInput.addEventListener("change", async () => {
            const file = fileInput.files[0];

            if (!file) return;

            coupleMessage.textContent = "";

            try {
                openCoupleEditor(card, slot, await loadImage(file), current);
            } catch (error) {
                message.textContent = "Format foto tidak bisa dibaca. Gunakan JPG atau PNG.";
                fileInput.value = "";
            }
        });

        resetButton.type = "button";
        resetButton.hidden = !current;
        resetButton.addEventListener("click", async () => {
            if (!confirm(`Kembalikan foto asli untuk ${slot.label.toLowerCase()}?`)) return;

            resetButton.disabled = true;

            try {
                const batch = writeBatch(db);

                batch.set(settingsRef, { [`foto_${slot.name}`]: 0 }, { merge: true });
                batch.delete(doc(db, COUPLE_PHOTOS, slot.name));
                await batch.commit();

                noteAdminAction(`Mengembalikan foto asli: ${slot.label}`);
                card.replaceWith(createCoupleCard(slot, ""));
                coupleMessage.textContent = `${slot.label} kembali ke foto asli.`;
            } catch (error) {
                console.error("Failed to restore the photo:", error);
                message.textContent = saveErrorMessage(error);
                resetButton.disabled = false;
            }
        });

        message.setAttribute("role", "status");
        actions.className = "couple-actions";
        actions.append(changeButton, resetButton);
        card.className = "couple-card";
        card.append(
            createText("h3", slot.label),
            image,
            createText("small", current ? "Foto pengganti" : "Foto asli"),
            message,
            actions,
            fileInput
        );

        return card;
    }

    async function loadCouplePhotos() {
        coupleList.replaceChildren(createText("p", "Memuat foto..."));
        coupleMessage.textContent = "";

        try {
            const snapshot = await getDoc(settingsRef);
            const settings = snapshot.exists() ? snapshot.data() : {};

            const photos = await Promise.all(COUPLE_SLOTS.map(async slot => {
                if (!settings[`foto_${slot.name}`]) return "";

                const photo = await getDoc(doc(db, COUPLE_PHOTOS, slot.name));

                return photo.exists() ? photo.data().imageData : "";
            }));

            // Logged out while loading
            if (currentRole !== "super") return;

            coupleList.replaceChildren(
                ...COUPLE_SLOTS.map((slot, index) => createCoupleCard(slot, photos[index]))
            );
        } catch (error) {
            console.error("Failed to load the couple photos:", error);
            coupleList.replaceChildren(createText(
                "p",
                error.code === "permission-denied"
                    ? "Akses ditolak. Pasang dulu aturan Firestore yang baru."
                    : "Foto belum bisa dimuat. Periksa koneksi, lalu buka menu ini lagi."
            ));
        }
    }


    // =====================================
    // 20. FIREBASE LOGIN STATE OBSERVER
    // =====================================

    // Never leave the email and password in the form
    function clearLoginForm() {
        loginForm.reset();
        emailInput.value = "";
        passwordInput.value = "";
        setPasswordVisible(false);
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

            const account = await getAccount(user);

            // Logged out again while the account was being checked
            if (currentUser !== user) return;

            if (!account) {
                await signOut(auth);
                loginMessage.textContent =
                    "Akun ini belum diberi akses admin. Hubungi super admin.";
                return;
            }

            showRole(account.role);
            showAccount(account, user);
            loginArea.hidden = true;
            dashboardArea.hidden = false;

            if (!wasLoggedIn) {
                startTotals();
                noteAdminVisit(account.name);
            }

            await loadGuests();

        } else {

            loginArea.hidden = false;
            dashboardArea.hidden = true;
            window.closeDrawer();

            // The next account may not be allowed to see the settings
            showRole(null);
            showAccount(null);
            openProfileMenu(false);
            accountMessage.textContent = "";
            adminList.replaceChildren();
            adminMessage.textContent = "";
            clearLogView();
            coupleList.replaceChildren();
            coupleMessage.textContent = "";
            document.querySelector('.sidebar-link[data-menu="guest"]').click();

            allGuests = [];
            sentSummary.replaceChildren();
            resetTotals();
            albumPhotos = [];
            wishlistItems = [];
            albumLoaded = false;
            wishlistLoaded = false;
            closePhotoModal();
            albumList.replaceChildren();
            wishlistList.replaceChildren();
            prayers = [];
            prayersLoaded = false;
            prayerList.replaceChildren();
            prayerForm.reset();
            prayerMessage.textContent = "";
            greetings = [];
            greetingList.replaceChildren();
        }
    });

});
