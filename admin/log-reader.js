/* =====================================================
   LOG READER
   Two lines mark a reading zone in the middle of the log.
   The entry between the lines opens its long text by
   itself, and closes it again when it has passed.

   An open entry floats above its neighbors and its place
   in the list keeps the same height, so the list never
   jumps while it is being scrolled.
===================================================== */

const OPEN_DELAY = 70;
const MOVE_TIME = 220;
const EDGE_SPACE = 44;

const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");

export function startLogReader(list, marker) {
    let rows = [];
    let activeRow = null;
    let openRow = null;
    let openTimer = null;
    let frame = null;

    // The zone starts at the first entry, moves to the middle, and
    // ends at the last entry. Otherwise those could never reach it.
    function getZone() {
        const height = list.clientHeight;
        const end = list.scrollHeight - height;
        const scrolled = Math.min(Math.max(list.scrollTop, 0), end);
        const middle = height / 2;
        const first = rows[0].offsetTop + Math.min(rows[0].offsetHeight / 2, EDGE_SPACE);
        const last = height - EDGE_SPACE;

        if (end < height) return first + (last - first) * (scrolled / end);
        if (scrolled < middle) return first + (middle - first) * (scrolled / middle);
        if (end - scrolled < middle) return last - (last - middle) * ((end - scrolled) / middle);

        return middle;
    }

    // The rows are in order, so half of them can be skipped every time
    function findRow(position) {
        let low = 0;
        let high = rows.length - 1;

        while (low < high) {
            const half = Math.ceil((low + high) / 2);

            if (rows[half].offsetTop <= position) low = half;
            else high = half - 1;
        }

        return rows[low];
    }

    // Puts the entry back in its place in the list
    function restore(row) {
        row.readerAnimation?.cancel();
        row.readerAnimation = null;
        row.classList.remove("is-reading", "is-closing");
        row.style.height = "";
        row.firstElementChild.style.top = "";
        row.querySelector(".more-button")
            ?.previousElementSibling.classList.add("is-collapsed");
    }

    // From the height of the closed entry to the whole text, or back
    function move(row, opening) {
        const card = row.firstElementChild;
        const above = -card.offsetTop;
        const below = card.offsetHeight - row.offsetHeight - above;
        const closed = { clipPath: `inset(${above}px 0 ${below}px)` };
        const open = { clipPath: "inset(-14px 0)" };

        row.readerAnimation = card.animate(opening ? [closed, open] : [open, closed], {
            duration: stillness.matches ? 0 : MOVE_TIME,
            easing: "ease-out"
        });

        return row.readerAnimation;
    }

    function open(row) {
        const text = row.querySelector(".more-button")?.previousElementSibling;

        if (row.classList.contains("is-reading")) restore(row);

        // Short, or already opened by hand
        if (!text?.classList.contains("is-collapsed")) return;

        const card = row.firstElementChild;
        const day = list.querySelector(".log-day");
        const height = row.offsetHeight;
        const top = row.offsetTop;
        const bottom = list.scrollHeight - top;

        row.style.height = `${height}px`;
        row.classList.add("is-reading");
        text.classList.remove("is-collapsed");

        // Grows to both sides, but stays inside the list
        const shift = Math.max(
            Math.min((height - card.offsetHeight) / 2, bottom - card.offsetHeight),
            (day?.offsetHeight || 0) - top
        );

        card.style.top = `${Math.min(shift, 0)}px`;
        openRow = row;
        marker.classList.add("is-open");
        move(row, true);
    }

    function close() {
        clearTimeout(openTimer);

        if (!openRow) return;

        const row = openRow;

        openRow = null;
        marker.classList.remove("is-open");
        row.readerAnimation?.cancel();
        row.classList.add("is-closing");
        move(row, false).onfinish = () => restore(row);
    }

    function setActive(row) {
        if (row === activeRow) return;

        close();
        activeRow?.classList.remove("is-active");
        activeRow = row;

        if (!row) return;

        row.classList.add("is-active");

        // Not for entries that only fly past
        openTimer = setTimeout(() => open(row), OPEN_DELAY);
    }

    function update() {
        frame = null;

        // Everything is visible at once, or the page is closed
        const isNeeded = rows.length > 0 && list.clientHeight > 0 &&
            list.scrollHeight - list.clientHeight > 8;

        marker.hidden = !isNeeded;

        if (!isNeeded) {
            setActive(null);
            return;
        }

        const zone = getZone();

        marker.style.transform = `translateY(${zone}px)`;
        setActive(findRow(zone + list.scrollTop));
    }

    function requestUpdate() {
        frame = frame || requestAnimationFrame(update);
    }

    function reset() {
        clearTimeout(openTimer);
        rows.filter(row => row.classList.contains("is-reading")).forEach(restore);
        activeRow?.classList.remove("is-active");
        activeRow = null;
        openRow = null;
        marker.classList.remove("is-open");
        rows = [...list.querySelectorAll(".log-row")];
        requestUpdate();
    }

    list.addEventListener("scroll", requestUpdate, { passive: true });
    new MutationObserver(reset).observe(list, { childList: true });
    new ResizeObserver(reset).observe(list);
}
