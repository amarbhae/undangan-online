/* =====================================================
   COUPLE PHOTOS
   Shows the photos chosen by the super admin in the menu
   "Foto Mempelai". Without a chosen photo the original
   file from assets/images stays.
===================================================== */

(function () {
    "use strict";

    const PHOTO_URL =
        "https://firestore.googleapis.com/v1/projects/undangan-amariam" +
        "/databases/(default)/documents/foto_mempelai/";

    // The chosen photo is kept in the browser until it is replaced,
    // so it is downloaded only once
    const STORAGE_KEY = "amarMariamPhoto_";

    const path = window.location.pathname;
    const page = /undangan-ketiga(\.html)?$/.test(path) ? 3
        : /undangan-kedua(\.html)?$/.test(path) ? 2
        : 1;

    const slots = page === 3
        ? [{ name: "berdua3", image: document.getElementById("couplePhoto") }]
        : [
            { name: `wanita${page}`, image: document.querySelector(".couple-photo:not(.groom-photo)") },
            { name: `pria${page}`, image: document.querySelector(".groom-photo") }
        ];

    function readSaved(slot) {
        try {
            const saved = localStorage.getItem(STORAGE_KEY + slot.name) || "";
            const split = saved.indexOf("|");

            return split > 0
                ? { version: saved.slice(0, split), data: saved.slice(split + 1) }
                : null;
        } catch (error) {
            return null;
        }
    }

    function save(slot, version, data) {
        try {
            if (version) localStorage.setItem(STORAGE_KEY + slot.name, `${version}|${data}`);
            else localStorage.removeItem(STORAGE_KEY + slot.name);
        } catch (error) {
            // Storage is full: the photo is simply downloaded again
        }
    }

    function show(slot, data) {
        // Only real pictures, never another kind of address
        if (data && !/^data:image\/(jpeg|png|webp);base64,/.test(data)) return;

        slot.original = slot.original || slot.image.getAttribute("src");

        // The effects of page 3 follow the photo (js/cinema-story.js)
        slot.image.addEventListener("load", function () {
            window.dispatchEvent(new Event("resize"));
        }, { once: true });

        slot.image.classList.toggle("is-custom", Boolean(data));
        slot.image.src = data || slot.original;

        // The blurred copy behind the photo of page 3
        if (page !== 3) return;
        if (data) slot.image.parentElement.style.setProperty("--couple-photo", `url("${data}")`);
        else slot.image.parentElement.style.removeProperty("--couple-photo");
    }

    async function update(slot, settings) {
        const saved = readSaved(slot);
        const value = settings[`foto_${slot.name}`];
        const version = Number(value?.integerValue ?? value?.doubleValue ?? 0);

        // Back to the original photo
        if (!version) {
            if (saved) {
                save(slot, 0);
                show(slot, "");
            }
            return;
        }

        if (saved?.version === String(version)) return;

        const response = await fetch(PHOTO_URL + slot.name, { cache: "no-store" });

        if (!response.ok) return;

        const data = (await response.json()).fields?.imageData?.stringValue;

        if (!data) return;

        save(slot, version, data);
        show(slot, data);
    }

    slots.filter(slot => slot.image).forEach(function (slot) {
        const saved = readSaved(slot);

        if (saved) show(slot, saved.data);

        window.invitationSettings.then(function (settings) {
            if (!settings) return;

            update(slot, settings).catch(function (error) {
                console.warn("The chosen photo could not be loaded:", error);
            });
        });
    });
})();
