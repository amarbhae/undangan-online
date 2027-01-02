/* =====================================================
   PHOTO GALLERY FOR PAGES 1 AND 2
   Shows the photos added from the admin album.
   The section stays hidden while the album is empty.
===================================================== */

import {
    collection,
    getDocs,
    query,
    orderBy,
    limit
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";

import { db } from "./firebase-config.js";

const section = document.getElementById("galeri");
const grid = document.getElementById("galleryGrid");
const MAX_PHOTOS = 24;

// Where the photos are kept in the browser, and for how long
const PHOTO_CACHE = "amarMariamAlbum";
const PHOTO_ADDRESS = "./album-tersimpan";
const KEEP_PHOTOS = 30 * 60 * 1000;

// From this number of photos the grid becomes a moving slideshow
const SLIDESHOW_MINIMUM = 4;

let photos = [];
let current = 0;
let viewer = null;

function isImageData(value) {
    return typeof value === "string" && /^data:image\/(jpeg|webp|png);base64,/.test(value);
}

function createViewer() {
    viewer = document.createElement("div");
    viewer.className = "gallery-viewer";
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.setAttribute("aria-label", "Galeri foto");
    viewer.innerHTML = `
        <img alt="">
        <div><strong></strong><span></span></div>
        <button type="button" class="viewer-close" aria-label="Tutup foto">&times;</button>
        <button type="button" class="viewer-prev" aria-label="Foto sebelumnya">&#8249;</button>
        <button type="button" class="viewer-next" aria-label="Foto berikutnya">&#8250;</button>
    `;

    viewer.addEventListener("click", (event) => {
        if (event.target.closest(".viewer-prev")) return show(current - 1);
        if (event.target.closest(".viewer-next")) return show(current + 1);
        if (event.target === viewer || event.target.closest(".viewer-close")) close();
    });

    // Swipe left or right on phones
    let startX = 0;

    viewer.addEventListener("touchstart", (event) => {
        startX = event.touches[0].clientX;
    }, { passive: true });

    viewer.addEventListener("touchend", (event) => {
        const distance = event.changedTouches[0].clientX - startX;
        if (Math.abs(distance) > 50) show(current + (distance < 0 ? 1 : -1));
    });

    document.addEventListener("keydown", (event) => {
        if (!viewer.classList.contains("is-open")) return;
        if (event.key === "Escape") close();
        if (event.key === "ArrowLeft") show(current - 1);
        if (event.key === "ArrowRight") show(current + 1);
    });

    document.body.appendChild(viewer);
}

function show(index) {
    current = (index + photos.length) % photos.length;

    const photo = photos[current];

    viewer.querySelector("img").src = photo.imageData;
    viewer.querySelector("img").alt = photo.title || "Foto Amar dan Mariam";
    viewer.querySelector("strong").textContent = photo.title || "";
    viewer.querySelector("span").textContent = photo.description || "";
    viewer.querySelector(".viewer-prev").hidden = photos.length < 2;
    viewer.querySelector(".viewer-next").hidden = photos.length < 2;
}

function open(index) {
    if (!viewer) createViewer();
    show(index);
    viewer.classList.add("is-open");
    grid.classList.add("is-paused");
    viewer.querySelector(".viewer-close").focus();
}

function close() {
    viewer.classList.remove("is-open");
    grid.classList.remove("is-paused");

    const target = grid.classList.contains("is-slideshow")
        ? grid.firstElementChild
        : grid.children[current];

    target?.focus({ preventScroll: true });
}

function createPhotoButton(index, className) {
    const photo = photos[index];
    const button = document.createElement("button");
    const image = document.createElement("img");

    button.type = "button";
    button.className = className;
    image.src = photo.imageData;
    image.alt = photo.title || "Foto Amar dan Mariam";
    image.draggable = false;
    button.appendChild(image);
    button.addEventListener("click", () => open(index));

    return button;
}

// The row moves left. "offset" decides which photo is shown first; "visible" is the
// number of photos on screen, repeated at the end for a seamless loop.
function createRow(className, offset, visible) {
    const row = document.createElement("div");
    const track = document.createElement("div");
    const total = photos.length;

    row.className = className;
    track.className = "gallery-track";

    for (let position = 0; position < total + visible; position++) {
        const index = (offset + position) % total;
        const slide = createPhotoButton(index, "gallery-slide");

        slide.tabIndex = -1;
        track.appendChild(slide);
    }

    row.appendChild(track);
    return row;
}

function renderSlideshow() {
    const stage = createRow("gallery-stage", 0, 1);
    const queue = createRow("gallery-queue", 1, 3);

    grid.classList.add("is-slideshow");
    grid.style.setProperty("--count", photos.length);

    // Keyboard users open the full gallery from the large photo
    stage.tabIndex = 0;
    stage.setAttribute("role", "group");
    stage.setAttribute("aria-label", "Galeri foto, tekan Enter untuk membuka");
    stage.addEventListener("keydown", (event) => {
        if (event.key === "Enter") open(0);
    });
    queue.setAttribute("aria-hidden", "true");
    grid.append(stage, queue);

    // Save battery while the gallery is off screen
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
            const viewerOpen = viewer?.classList.contains("is-open");
            grid.classList.toggle("is-paused", !entry.isIntersecting || Boolean(viewerOpen));
        }).observe(grid);
    }
}

// The photos are the largest part of the daily Firebase quota. They are
// kept in the browser for a while, so page 2 does not load them again.
async function readSavedPhotos() {
    try {
        // The admin always sees the newest photos
        if (localStorage.getItem("amarMariamAdminName")) return null;

        const response = await (await caches.open(PHOTO_CACHE)).match(PHOTO_ADDRESS);

        return response ? await response.json() : null;
    } catch (error) {
        return null;
    }
}

async function savePhotos(list) {
    try {
        const content = JSON.stringify({ time: Date.now(), list });

        await (await caches.open(PHOTO_CACHE)).put(PHOTO_ADDRESS, new Response(content));
    } catch (error) {
        // Without storage the photos are simply loaded again
    }
}

async function getPhotos() {
    const saved = await readSavedPhotos();

    if (saved && Math.abs(Date.now() - saved.time) < KEEP_PHOTOS) return saved.list;

    try {
        const snapshot = await getDocs(
            query(collection(db, "album"), orderBy("createdAt", "desc"), limit(MAX_PHOTOS))
        );
        const list = snapshot.docs.map((item) => {
            const { title, description, imageData } = item.data();

            return { title, description, imageData };
        });

        // Without a connection Firestore answers with an empty list
        if (snapshot.metadata?.fromCache) return list.length || !saved ? list : saved.list;

        savePhotos(list);

        return list;
    } catch (error) {
        if (saved) return saved.list;

        throw error;
    }
}

async function loadGallery() {
    try {
        photos = (await getPhotos()).filter((item) => isImageData(item.imageData));

        if (!photos.length) return;

        const reduceMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (photos.length >= SLIDESHOW_MINIMUM && !reduceMotion) {
            renderSlideshow();
        } else {
            photos.forEach((photo, index) => {
                grid.appendChild(createPhotoButton(index, "gallery-item"));
            });
        }

        section.hidden = false;
        window.revealOnScroll?.(grid.children, "rv-zoom");
    } catch (error) {
        // Guests simply do not see the gallery when it cannot be loaded
        console.error("Failed to load the gallery:", error);
    }
}

// Load only when the visitor gets near, to save data
const trigger = document.getElementById("countdown");

if (section && grid && trigger) {
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                loadGallery();
            }
        }, { rootMargin: "100% 0px" });

        observer.observe(trigger);
    } else {
        loadGallery();
    }
}
