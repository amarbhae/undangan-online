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
    const guestSearch = document.getElementById("guestSearch");
    const refreshButton = document.getElementById("refreshButton");

    const totalGuests = document.getElementById("totalGuests");
    const amarGuests = document.getElementById("amarGuests");
    const mariamGuests = document.getElementById("mariamGuests");

    const statCards = document.querySelectorAll(".stat-card");

    const guestFormTitle = document.getElementById("guestFormTitle");
    const guestFormDescription = document.getElementById("guestFormDescription");

    const guestListTitle = document.getElementById("guestListTitle");
    const guestListDescription = document.getElementById("guestListDescription");

    // Seluruh kotak form tambah tamu
    const guestFormCard = guestForm.closest(".content-card");

    // Modal
    const guestModal = document.getElementById("guestModal");
    const closeModalButton = document.getElementById("closeModalButton");

    const modalGuestName = document.getElementById("modalGuestName");
    const modalGuestLink = document.getElementById("modalGuestLink");
    const modalGuestOwner = document.getElementById("modalGuestOwner");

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
    // 4. FUNGSI DASAR
    // =====================================

    function clearLoginForm() {

        loginForm.reset();

        emailInput.value = "";

        passwordInput.value = "";

        loginMessage.textContent = "";

        guestSearch.value = "";

    }


    function createInvitationLink(name) {

        return INVITATION_BASE_URL +
            "?to=" +
            encodeURIComponent(name);

    }


    function getOwnerLabel(owner) {

        if (owner === "amar") return "Amar";

        if (owner === "mariam") return "Mariam";

        return "Belum ditentukan";

    }


    function getViewLabel(view) {

        if (view === "amar") return "Tamu Amar";

        if (view === "mariam") return "Tamu Mariam";

        return "Total Tamu";

    }


    // =====================================
    // 5. FILTER DAFTAR TAMU
    // =====================================

    function getVisibleGuests() {

        let guests = allGuests;

        if (activeView === "amar") {

            guests = guests.filter(
                guest => guest.owner === "amar"
            );

        } else if (activeView === "mariam") {

            guests = guests.filter(
                guest => guest.owner === "mariam"
            );

        }

        const searchText = guestSearch.value.trim().toLowerCase();

        if (searchText) {

            guests = guests.filter(guest =>
                guest.name.toLowerCase().includes(searchText)
            );

        }

        return guests;

    }


    // =====================================
    // 6. STATISTIK TAMU
    // =====================================

    function updateStatistics() {

        totalGuests.textContent = allGuests.length;

        amarGuests.textContent = allGuests.filter(
            guest => guest.owner === "amar"
        ).length;

        mariamGuests.textContent = allGuests.filter(
            guest => guest.owner === "mariam"
        ).length;

    }


    // =====================================
    // 7. MENGATUR KARTU TAMU
    // =====================================

    function setActiveView(view) {

        activeView = view;

        // Aktifkan kartu yang dipilih
        statCards.forEach(card => {

            card.classList.toggle(
                "active",
                card.dataset.view === activeView
            );

        });


        // ---------------------------------
        // TAMU AMAR
        // ---------------------------------

        if (view === "amar") {

            guestFormCard.hidden = false;

            guestFormTitle.textContent = "Tambah Tamu Amar";

            guestFormDescription.textContent = "";

            guestListTitle.textContent = "Daftar Tamu Amar";

            guestListDescription.textContent =
                "Klik nama tamu untuk mengelola undangan.";

        }


        // ---------------------------------
        // TAMU MARIAM
        // ---------------------------------

        else if (view === "mariam") {

            guestFormCard.hidden = false;

            guestFormTitle.textContent = "Tambah Tamu Mariam";

            guestFormDescription.textContent = "";

            guestListTitle.textContent = "Daftar Tamu Mariam";

            guestListDescription.textContent =
                "Klik nama tamu untuk mengelola undangan.";

        }


        // ---------------------------------
        // TOTAL TAMU
        // ---------------------------------

        else {

            guestFormCard.hidden = true;

            guestListTitle.textContent = "Semua Tamu";

            guestListDescription.textContent =
                "Menampilkan seluruh tamu Amar dan Mariam.";

        }

        guestMessage.textContent = "";

        renderGuestList();

    }


    // =====================================
    // 8. STATUS LOGIN ADMIN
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

            allGuests = [];

            guestList.replaceChildren();

            totalGuests.textContent = "0";

            amarGuests.textContent = "0";

            mariamGuests.textContent = "0";

            clearLoginForm();

            setTimeout(clearLoginForm, 50);

        }

    });


    // =====================================
    // 9. IKON PENSIL
    // =====================================

    function createPencilIcon() {

        const svgNS = "http://www.w3.org/2000/svg";

        const svg = document.createElementNS(svgNS, "svg");

        svg.setAttribute("width", "14");
        svg.setAttribute("height", "14");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");

        const path1 = document.createElementNS(svgNS, "path");

        path1.setAttribute("d", "M12 20h9");

        const path2 = document.createElementNS(svgNS, "path");

        path2.setAttribute(
            "d",
            "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
        );

        svg.append(path1, path2);

        return svg;

    }


    // =====================================
    // 10. MODAL DETAIL TAMU
    // =====================================

    function openGuestModal(guestData) {

        selectedGuest = guestData;

        modalGuestName.textContent = guestData.name;

        modalGuestLink.textContent = guestData.link;

        // Pemilik hanya ditampilkan, tidak bisa diedit
        modalGuestOwner.textContent =
            getOwnerLabel(guestData.owner);

        modalCopyButton.textContent = "SALIN LINK";

        modalWhatsappButton.disabled = false;

        modalWhatsappButton.textContent = guestData.sent
            ? "SUDAH DIKIRIM - BAGIKAN LAGI"
            : "BAGIKAN KE WHATSAPP";

        guestModal.hidden = false;

    }


    function closeGuestModal() {

        guestModal.hidden = true;

        selectedGuest = null;

    }


    closeModalButton.addEventListener(
        "click",
        closeGuestModal
    );


    guestModal.addEventListener("click", function (event) {

        if (event.target === guestModal) {

            closeGuestModal();

        }

    });


    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape" && !guestModal.hidden) {

            closeGuestModal();

        }

    });


    // =====================================
    // 11. SALIN LINK UNDANGAN
    // =====================================

    modalCopyButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        try {

            await navigator.clipboard.writeText(
                selectedGuest.link
            );

            modalCopyButton.textContent = "✓ SUDAH DISALIN";

            setTimeout(function () {

                if (!guestModal.hidden) {

                    modalCopyButton.textContent = "SALIN LINK";

                }

            }, 2000);

        } catch (error) {

            console.error("Copy error:", error);

            alert(
                "Gagal menyalin link. Silakan salin secara manual."
            );

        }

    });


    // =====================================
    // 12. BAGIKAN KE WHATSAPP
    // =====================================

    modalWhatsappButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const message =
            "Assalamu’alaikum warahmatullahi wabarakatuh.\n\n" +
            "Kepada Yth. Bapak/Ibu " + selectedGuest.name + ",\n\n" +
            "Dengan penuh hormat, kami mengundang Bapak/Ibu untuk hadir pada acara kami. Informasi lengkap mengenai acara dapat dilihat melalui tautan undangan berikut:\n\n" +
            selectedGuest.link +
            "\n\nMerupakan suatu kehormatan bagi kami apabila Bapak/Ibu berkenan hadir.\n\n" +
            "Wassalamu’alaikum warahmatullahi wabarakatuh.";

        const whatsappURL =
            "https://wa.me/?text=" +
            encodeURIComponent(message);

        window.open(
            whatsappURL,
            "_blank",
            "noopener,noreferrer"
        );


        if (selectedGuest.sent) {

            modalWhatsappButton.textContent = "SUDAH DIKIRIM";

            return;

        }


        try {

            modalWhatsappButton.disabled = true;

            modalWhatsappButton.textContent = "MENYIMPAN STATUS...";

            await updateDoc(
                doc(db, "daftar_tamu", selectedGuest.id),
                {
                    sent: true,
                    sentAt: serverTimestamp()
                }
            );

            selectedGuest.sent = true;

            await loadGuests();

            modalWhatsappButton.textContent = "✓ STATUS TERKIRIM";

        } catch (error) {

            console.error("Update status error:", error);

            alert(
                "WhatsApp dibuka, tetapi status gagal disimpan. Silakan muat ulang dan coba kembali."
            );

            modalWhatsappButton.textContent =
                "BAGIKAN KE WHATSAPP";

        } finally {

            modalWhatsappButton.disabled = false;

        }

    });


    // =====================================
    // 13. HAPUS TAMU
    // =====================================

    modalDeleteButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const confirmed = confirm(
            "Apakah kamu yakin ingin menghapus tamu " +
            selectedGuest.name + "?"
        );

        if (!confirmed) return;

        try {

            await deleteDoc(
                doc(db, "daftar_tamu", selectedGuest.id)
            );

            closeGuestModal();

            await loadGuests();

        } catch (error) {

            console.error("Delete error:", error);

            alert("Gagal menghapus data tamu.");

        }

    });


    // =====================================
    // 14. LOGIN ADMIN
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
    // 15. TAMBAH TAMU
    // =====================================

    guestForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!currentUser) {

            guestMessage.textContent =
                "Silakan login kembali.";

            return;

        }


        // Pemilik ditentukan otomatis dari kartu aktif
        let owner = "";

        if (activeView === "amar") {

            owner = "amar";

        } else if (activeView === "mariam") {

            owner = "mariam";

        } else {

            guestMessage.textContent =
                "Pilih Tamu Amar atau Tamu Mariam terlebih dahulu.";

            return;

        }


        const name = guestNameInput.value.trim();

        guestMessage.textContent = "";

        guestMessage.style.color = "#a33b32";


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

                owner: owner,

                createdAt: serverTimestamp(),

                createdBy: currentUser.uid,

                sent: false,

                sentAt: null

            });


            guestForm.reset();

            guestMessage.style.color = "#23945D";

            guestMessage.textContent =
                "Tamu berhasil ditambahkan. Link undangan sudah dibuat.";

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
    // 16. MEMUAT DATA TAMU FIRESTORE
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


            allGuests = snapshot.docs.map(function (guestDocument) {

                const data = guestDocument.data();

                return {

                    id: guestDocument.id,

                    name: data.name || "Tanpa Nama",

                    owner:
                        data.owner === "amar" || data.owner === "mariam"
                            ? data.owner
                            : null,

                    sent: data.sent === true,

                    link: createInvitationLink(
                        data.name || "Tanpa Nama"
                    )

                };

            });


            updateStatistics();

            renderGuestList();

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
    // 17. TAMPILKAN DAFTAR TAMU
    // =====================================

    function renderGuestList() {

        guestList.replaceChildren();

        const guests = getVisibleGuests();


        if (guests.length === 0) {

            const empty = document.createElement("p");

            empty.className = "empty-message";


            if (guestSearch.value.trim()) {

                empty.textContent =
                    "Nama tamu yang dicari tidak ditemukan.";

            } else if (activeView === "total") {

                empty.textContent =
                    "Belum ada tamu yang ditambahkan.";

            } else {

                empty.textContent =
                    "Belum ada tamu untuk " +
                    getViewLabel(activeView) + ".";

            }

            guestList.appendChild(empty);

            return;

        }


        guests.forEach(function (guest) {

            const card = document.createElement("article");

            card.className = "guest-card";


            // ---------------------------------
            // NAMA TAMU
            // ---------------------------------

            const nameButton = document.createElement("button");

            nameButton.type = "button";

            nameButton.className = "guest-name-button";

            nameButton.textContent = guest.name;

            nameButton.title = "Klik untuk melihat detail tamu";


            nameButton.addEventListener("click", function () {

                openGuestModal({

                    id: guest.id,

                    name: guest.name,

                    owner: guest.owner,

                    sent: guest.sent,

                    link: createInvitationLink(guest.name)

                });

            });


            // ---------------------------------
            // LINK UNDANGAN
            // ---------------------------------

            const link = document.createElement("a");

            link.className = "guest-link";

            link.href = createInvitationLink(guest.name);

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            link.textContent = "http://";

            link.title = createInvitationLink(guest.name);


            // ---------------------------------
            // STATUS PENGIRIMAN
            // ---------------------------------

            const statusGroup = document.createElement("div");

            statusGroup.className = "guest-status-group";

            const status = document.createElement("span");

            status.className = "guest-status";


            if (guest.sent) {

                status.textContent = "✓ SUDAH DIKIRIM";

                status.classList.add("sent");

            } else {

                status.textContent = "BELUM DIKIRIM";

                status.classList.add("not-sent");

            }


            // ---------------------------------
            // LABEL PEMILIK PADA TOTAL TAMU
            // ---------------------------------

            if (activeView === "total") {

                const ownerLabel = document.createElement("span");

                ownerLabel.className = "guest-owner-label";

                ownerLabel.textContent = getOwnerLabel(guest.owner);

                statusGroup.appendChild(ownerLabel);

            }


            // ---------------------------------
            // EDIT NAMA TAMU
            // ---------------------------------

            const editButton = document.createElement("button");

            editButton.type = "button";

            editButton.className = "edit-icon-button";

            editButton.title = "Edit nama tamu";

            editButton.setAttribute(
                "aria-label",
                "Edit nama tamu " + guest.name
            );

            editButton.appendChild(createPencilIcon());


            editButton.addEventListener("click", async function () {

                const currentName = guest.name;

                const newName = prompt(
                    "Edit nama tamu:",
                    currentName
                );

                if (newName === null) return;

                const trimmedName = newName.trim();


                if (!trimmedName) {

                    alert("Nama tamu tidak boleh kosong.");

                    return;

                }


                if (trimmedName.length > 60) {

                    alert("Nama tamu maksimal 60 karakter.");

                    return;

                }


                if (trimmedName === currentName) return;


                try {

                    editButton.disabled = true;

                    await updateDoc(
                        doc(db, "daftar_tamu", guest.id),
                        {
                            name: trimmedName
                        }
                    );

                    await loadGuests();

                } catch (error) {

                    console.error("Edit guest error:", error);

                    alert("Gagal memperbarui nama tamu.");

                } finally {

                    editButton.disabled = false;

                }

            });


            // ---------------------------------
            // SUSUN KARTU TAMU
            // ---------------------------------

            statusGroup.append(
                status,
                editButton
            );

            const rightGroup = document.createElement("div");

            rightGroup.className = "guest-right-group";

            rightGroup.append(
                link,
                statusGroup
            );

            card.append(
                nameButton,
                rightGroup
            );

            guestList.appendChild(card);

        });

    }


    // =====================================
    // 18. EVENT KLIK KARTU STATISTIK
    // =====================================

    statCards.forEach(function (card) {

        card.addEventListener("click", function () {

            const selectedView = card.dataset.view;

            setActiveView(selectedView);

        });

    });


    // =====================================
    // 19. PENCARIAN TAMU
    // =====================================

    guestSearch.addEventListener("input", renderGuestList);


    // =====================================
    // 20. MUAT ULANG DAFTAR
    // =====================================

    refreshButton.addEventListener("click", function () {

        loadGuests();

    });


    // =====================================
    // 21. LOGOUT MANUAL
    // =====================================

    logoutButton.addEventListener("click", async function () {

        try {

            clearLoginForm();

            await signOut(auth);

            setTimeout(clearLoginForm, 50);

        } catch (error) {

            console.error("Logout error:", error);

            alert("Gagal logout. Silakan coba kembali.");

        }

    });


    // =====================================
    // 22. TAMPILAN AWAL DASHBOARD
    // =====================================

    setActiveView("total");

});