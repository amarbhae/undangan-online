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

    const tabAmar = document.getElementById("tabAmar");
    const tabMariam = document.getElementById("tabMariam");
    const countAmar = document.getElementById("countAmar");
    const countMariam = document.getElementById("countMariam");
    const totalGuests = document.getElementById("totalGuests");

    const guestFormPanel = document.getElementById("guestFormPanel");
    const formTitle = document.getElementById("formTitle");
    const formDescription = document.getElementById("formDescription");
    const guestNameLabel = document.getElementById("guestNameLabel");

    const guestForm = document.getElementById("guestForm");
    const guestNameInput = document.getElementById("guestName");
    const addGuestButton = document.getElementById("addGuestButton");
    const guestMessage = document.getElementById("guestMessage");

    const listTitle = document.getElementById("listTitle");
    const listDescription = document.getElementById("listDescription");
    const guestList = document.getElementById("guestList");
    const refreshButton = document.getElementById("refreshButton");

    const guestModal = document.getElementById("guestModal");
    const closeModalButton = document.getElementById("closeModalButton");
    const modalGuestName = document.getElementById("modalGuestName");
    const modalGuestLink = document.getElementById("modalGuestLink");
    const modalCopyButton = document.getElementById("modalCopyButton");
    const modalWhatsappButton = document.getElementById("modalWhatsappButton");
    const modalDeleteButton = document.getElementById("modalDeleteButton");

    let selectedGuest = null;
    let activeCategory = "amar"; // "amar" | "mariam"
    let allGuestsCache = [];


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
    // 4. MEMBUAT LINK TAMU & NORMALISASI KATEGORI
    // =====================================

    function createInvitationLink(name) {

        const encodedName = encodeURIComponent(name);

        return INVITATION_BASE_URL + "?to=" + encodedName;

    }

    function normalizeCategory(rawCategory) {
        return rawCategory === "mariam" ? "mariam" : "amar";
    }

    function getCategoryLabel(category) {
        return category === "mariam" ? "Mariam" : "Amar";
    }

    function updateCategoryUI({ focusInput = false, scrollToForm = false } = {}) {

        const label = getCategoryLabel(activeCategory);
        const isAmar = activeCategory === "amar";

        tabAmar.classList.toggle("active", isAmar);
        tabMariam.classList.toggle("active", !isAmar);

        tabAmar.setAttribute("aria-pressed", String(isAmar));
        tabMariam.setAttribute("aria-pressed", String(!isAmar));

        formTitle.textContent = "Tambah Tamu " + label;
        formDescription.textContent =
            "Masukkan nama tamu " + label + " untuk membuat link undangan.";
        guestNameLabel.textContent = "Input Nama Tamu " + label;

        listTitle.textContent = "Daftar Tamu " + label;
        listDescription.textContent =
            "Menampilkan tamu " + label + ". Klik nama tamu untuk mengelola link undangan.";

        if (!addGuestButton.disabled) {
            addGuestButton.textContent = "+ BUAT LINK UNDANGAN";
        }

        renderGuestList();

        if (scrollToForm && guestFormPanel) {
            guestFormPanel.scrollIntoView({
                behavior: "smooth",
                block: "nearest"
            });
        }

        if (focusInput && guestNameInput) {
            guestNameInput.focus();
        }

    }

    tabAmar.addEventListener("click", function () {
        activeCategory = "amar";
        guestMessage.textContent = "";
        updateCategoryUI({ focusInput: true, scrollToForm: true });
    });

    tabMariam.addEventListener("click", function () {
        activeCategory = "mariam";
        guestMessage.textContent = "";
        updateCategoryUI({ focusInput: true, scrollToForm: true });
    });


    // =====================================
    // 5. STATUS LOGIN ADMIN
    // =====================================

    onAuthStateChanged(auth, async function (user) {

        currentUser = user;

        if (user) {

            loginArea.hidden = true;
            dashboardArea.hidden = false;

            updateCategoryUI();
            await loadGuests();

        } else {

            loginArea.hidden = false;
            dashboardArea.hidden = true;

            allGuestsCache = [];
            guestList.replaceChildren();

            countAmar.textContent = "0";
            countMariam.textContent = "0";
            totalGuests.textContent = "0";

        }

    });


    // =====================================
    // POP-UP AKSI TAMU & IKON EDIT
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
        path2.setAttribute("d", "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z");

        svg.append(path1, path2);
        return svg;

    }

    function openGuestModal(guestData) {

        selectedGuest = guestData;
        modalGuestName.textContent = guestData.name;
        modalGuestLink.textContent = guestData.link;
        modalCopyButton.textContent = "SALIN LINK";
        modalWhatsappButton.disabled = false;
        modalWhatsappButton.textContent = "BAGIKAN KE WHATSAPP";
        guestModal.hidden = false;

    }

    function closeGuestModal() {

        guestModal.hidden = true;
        selectedGuest = null;

    }

    closeModalButton.addEventListener("click", closeGuestModal);

    guestModal.addEventListener("click", function (event) {

        if (event.target === guestModal) {
            closeGuestModal();
        }

    });

    modalCopyButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        try {

            await navigator.clipboard.writeText(
                selectedGuest.link
            );

            modalCopyButton.textContent = "✓ SUDAH DISALIN";

            setTimeout(function () {

                modalCopyButton.textContent = "SALIN LINK";

            }, 2000);

        } catch (error) {

            console.error("Copy error:", error);

            alert(
                "Gagal menyalin link. Silakan salin secara manual."
            );

        }

    });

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

        try {

            modalWhatsappButton.disabled = true;
            modalWhatsappButton.textContent = "MENYIMPAN...";

            await updateDoc(
                doc(
                    db,
                    "daftar_tamu",
                    selectedGuest.id
                ),
                {
                    sent: true,
                    sentAt: serverTimestamp()
                }
            );

            selectedGuest.updateStatusUI(true);

            const targetItem = allGuestsCache.find(
                (item) => item.id === selectedGuest.id
            );
            if (targetItem) {
                targetItem.sent = true;
            }

            modalWhatsappButton.textContent = "TERKIRIM";

        } catch (error) {

            console.error("Update status error:", error);

            alert(
                "WhatsApp dibuka, tetapi status gagal disimpan. Silakan muat ulang dan coba kembali."
            );

            modalWhatsappButton.textContent = "BAGIKAN KE WHATSAPP";

        } finally {

            modalWhatsappButton.disabled = false;

        }

    });

    modalDeleteButton.addEventListener("click", async function () {

        if (!selectedGuest) return;

        const confirmed = confirm(
            "Apakah kamu yakin ingin menghapus tamu " +
            selectedGuest.name + "?"
        );

        if (!confirmed) return;

        try {

            await deleteDoc(
                doc(
                    db,
                    "daftar_tamu",
                    selectedGuest.id
                )
            );

            closeGuestModal();
            await loadGuests();

        } catch (error) {

            console.error("Delete error:", error);

            alert(
                "Gagal menghapus data tamu."
            );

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

            guestMessage.style.color = "#a33b32";
            guestMessage.textContent =
                "Silakan login kembali.";

            return;

        }

        const name = guestNameInput.value.trim();
        const categoryToSave = activeCategory;

        guestMessage.textContent = "";

        if (!name) {

            guestMessage.style.color = "#a33b32";
            guestMessage.textContent =
                "Nama tamu harus diisi.";

            return;

        }

        if (name.length > 60) {

            guestMessage.style.color = "#a33b32";
            guestMessage.textContent =
                "Nama tamu maksimal 60 karakter.";

            return;

        }

        addGuestButton.disabled = true;
        addGuestButton.textContent = "MENYIMPAN...";

        try {

            await addDoc(guestCollection, {

                name: name,

                category: categoryToSave,

                createdAt: serverTimestamp(),

                createdBy: currentUser.uid,

                sent: false,

                sentAt: null

            });

            guestForm.reset();

            guestMessage.style.color = "#477c59";

            guestMessage.textContent =
                "Tamu " + getCategoryLabel(categoryToSave) + " berhasil disimpan!";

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
    // 8. RENDER STATISTIK & DAFTAR TAMU
    // =====================================

    function updateStatistics() {

        const amarCount = allGuestsCache.filter(
            (item) => item.category === "amar"
        ).length;

        const mariamCount = allGuestsCache.filter(
            (item) => item.category === "mariam"
        ).length;

        countAmar.textContent = String(amarCount);
        countMariam.textContent = String(mariamCount);
        totalGuests.textContent = String(allGuestsCache.length);

    }

    function renderGuestList() {

        guestList.replaceChildren();

        const filteredGuests = allGuestsCache.filter(
            (item) => item.category === activeCategory
        );

        if (filteredGuests.length === 0) {

            const empty = document.createElement("p");

            empty.className = "empty-message";

            empty.textContent =
                "Belum ada tamu " + getCategoryLabel(activeCategory) + " yang ditambahkan.";

            guestList.appendChild(empty);

            return;

        }

        filteredGuests.forEach(function (guestItem) {

            const guestName = guestItem.name || "Tanpa Nama";
            const invitationLink = createInvitationLink(guestName);
            const isSent = guestItem.sent === true;


            // =====================================
            // KARTU TAMU
            // =====================================

            const card = document.createElement("article");

            card.className = "guest-card";


            // =====================================
            // NAMA TAMU (KLIK UNTUK POP-UP)
            // =====================================

            const nameButton = document.createElement("button");

            nameButton.type = "button";

            nameButton.className = "guest-name-button";

            nameButton.textContent = guestName;


            // =====================================
            // LINK UNDANGAN (TAMPILAN SINGKAT http://)
            // =====================================

            const link = document.createElement("a");

            link.className = "guest-link";

            link.href = invitationLink;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            link.textContent = "http://";

            link.title = invitationLink;


            // =====================================
            // STATUS PENGIRIMAN + TOMBOL EDIT PENSIL
            // =====================================

            const statusGroup = document.createElement("div");

            statusGroup.className = "guest-status-group";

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

            const editButton = document.createElement("button");

            editButton.type = "button";

            editButton.className = "edit-icon-button";

            editButton.title = "Edit nama tamu";

            editButton.setAttribute(
                "aria-label",
                "Edit nama tamu " + guestName
            );

            editButton.appendChild(createPencilIcon());

            editButton.addEventListener("click", async function () {

                const currentName = nameButton.textContent;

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
                        doc(
                            db,
                            "daftar_tamu",
                            guestItem.id
                        ),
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

            nameButton.addEventListener("click", function () {

                const latestLink = createInvitationLink(
                    nameButton.textContent
                );

                openGuestModal({
                    id: guestItem.id,
                    name: nameButton.textC
