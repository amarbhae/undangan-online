/* =====================================================
   LOG STATISTICS
   A bar chart (when) and a ring chart (what) above the
   activity log. Both are connected: a tap on a bar, a
   part of the ring, or a name in the log is a "focus",
   and everything else then shows only what belongs to it.
===================================================== */

import { isAbout, tidy } from "./log-archive.js";
import { getCategory } from "./log-export.js";

// The order is fixed, so a color always means the same activity
const CATEGORIES = [
    { name: "Kunjungan", color: "#2f9468" },
    { name: "Ucapan", color: "#d98a12" },
    { name: "Lokasi & Kalender", color: "#3a7fd0" },
    { name: "Rekening & QRIS", color: "#cf3f78" },
    { name: "Admin", color: "#7a55b0" }
];

const UNIT_NAMES = { day: "Hari", week: "Minggu", month: "Bulan" };
const MAX_BARS = 120;
const RING_GAP = 0.8;
const SVG = "http://www.w3.org/2000/svg";

const number = new Intl.NumberFormat("id-ID");
const format = options => new Intl.DateTimeFormat("id-ID", options);
const weekday = format({ weekday: "short" });
const shortDate = format({ day: "numeric", month: "short" });
const fullDate = format({ weekday: "long", day: "numeric", month: "long" });
const shortMonth = format({ month: "short" });
const fullMonth = format({ month: "long", year: "numeric" });

function create(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    if (tag === "button") element.type = "button";

    return element;
}

// The first moment of the day, week (from Monday), or month
function getStart(time, unit) {
    const start = new Date(time);

    start.setHours(0, 0, 0, 0);
    if (unit === "week") start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    if (unit === "month") start.setDate(1);

    return start;
}

function getNext(start, unit) {
    const next = new Date(start);

    if (unit === "month") next.setMonth(next.getMonth() + 1);
    else next.setDate(next.getDate() + (unit === "week" ? 7 : 1));

    return next;
}

function describePeriod(start, unit) {
    if (unit === "month") return fullMonth.format(start);
    if (unit === "day") return fullDate.format(start);

    const last = getNext(start, "week");

    last.setDate(last.getDate() - 1);

    return `${shortDate.format(start)} sampai ${shortDate.format(last)}`;
}

// An entry from the archive stands for several
const countOf = entry => entry.count || 1;
const addUp = list => list.reduce((total, entry) => total + countOf(entry), 0);

function countCategories(entries) {
    const counts = new Map(CATEGORIES.map(({ name }) => [name, 0]));

    entries.forEach(entry => {
        const name = getCategory(entry);

        counts.set(name, counts.get(name) + countOf(entry));
    });

    return counts;
}

// parts: the elements of the page. onChange: called after every tap.
export function createLogStats(parts, onChange) {
    const focus = { period: null, category: null, name: null };
    let unit = "day";
    let entries = [];

    // "except" leaves one rule out: a chart never hides its own choices
    function matches(entry, except) {
        const { period, category, name } = focus;

        return (except === "period" || !period ||
                (entry.time >= period.start && entry.time < period.end)) &&
            (except === "category" || !category || getCategory(entry) === category) &&
            (!name || isAbout(entry, name.all));
    }

    function choose(key, value) {
        focus[key] = value;
        render();
        onChange();
    }

    function getBars() {
        const shown = entries.filter(entry => entry.time && matches(entry, "period"));
        const groups = new Map();
        const times = entries.filter(entry => entry.time).map(entry => entry.time);

        if (!times.length) return [];

        shown.forEach(entry => {
            const key = getStart(entry.time, unit).getTime();

            groups.set(key, [...(groups.get(key) || []), entry]);
        });

        // Also the days without any activity, up to the newest entry
        const first = times.reduce((one, two) => (two < one ? two : one));
        const last = times.reduce((one, two) => (two > one ? two : one));
        const bars = [];

        for (let start = getStart(first, unit); start <= last; start = getNext(start, unit)) {
            const group = groups.get(start.getTime()) || [];

            bars.push({ start, total: addUp(group), counts: countCategories(group) });
        }

        return bars.slice(-MAX_BARS);
    }

    function createBar(bar, highest) {
        const button = create("button", "chart-bar");
        const stack = create("span", "chart-stack");
        const label = describePeriod(bar.start, unit);
        const isChosen = focus.period?.start.getTime() === bar.start.getTime();
        const details = CATEGORIES
            .filter(({ name }) => bar.counts.get(name))
            .map(({ name }) => `${name} ${bar.counts.get(name)}`);

        stack.style.height = `calc((100% - 22px) * ${bar.total / highest})`;

        CATEGORIES.forEach(({ name, color }) => {
            if (!bar.counts.get(name)) return;

            const part = create("i");

            part.style.flexGrow = bar.counts.get(name);
            part.style.background = color;
            stack.append(part);
        });

        const space = create("span", "chart-space");
        const date = create("span", "chart-date");

        space.append(create("b", "", bar.total ? number.format(bar.total) : ""), stack);
        date.append(
            create("span", "", unit === "day" ? weekday.format(bar.start)
                : unit === "week" ? "Mulai" : shortMonth.format(bar.start)),
            create("span", "", unit === "month"
                ? bar.start.getFullYear() : shortDate.format(bar.start))
        );

        button.append(space, date);
        button.title = [label, ...details].join("\n");
        button.disabled = !bar.total && !isChosen;
        button.setAttribute("aria-pressed", isChosen);
        button.setAttribute(
            "aria-label",
            `${label}: ${bar.total} aktivitas. ${details.join(", ")}`
        );
        button.addEventListener("click", () => choose("period", isChosen ? null : {
            start: bar.start,
            end: getNext(bar.start, unit),
            label
        }));

        return button;
    }

    function renderBars() {
        const bars = getBars();
        const highest = Math.max(1, ...bars.map(bar => bar.total));
        const position = parts.bars.scrollLeft;
        const wasFilled = parts.bars.childElementCount === bars.length;

        parts.bars.classList.toggle("has-choice", Boolean(focus.period));
        parts.bars.replaceChildren(...bars.map(bar => createBar(bar, highest)));

        // The newest day is at the right; a tap does not move the chart
        parts.bars.scrollLeft = wasFilled ? position : parts.bars.scrollWidth;
    }

    function renderRing() {
        const shown = entries.filter(entry => matches(entry, "category"));
        const counts = countCategories(shown);
        const total = addUp(shown);
        const ring = document.createElementNS(SVG, "svg");
        const used = CATEGORIES.filter(({ name }) => counts.get(name));
        const toggle = name => choose("category", focus.category === name ? null : name);
        let position = 0;

        ring.setAttribute("viewBox", "0 0 120 120");
        ring.setAttribute("aria-hidden", "true");

        used.forEach(({ name, color }) => {
            const share = counts.get(name) / total * 100;
            const arc = document.createElementNS(SVG, "circle");
            const title = document.createElementNS(SVG, "title");
            const length = used.length > 1 ? Math.max(share - RING_GAP, 0.6) : 100;

            Object.entries({
                cx: 60, cy: 60, r: 46, pathLength: 100, stroke: color,
                "stroke-dasharray": `${length} ${100 - length}`,
                "stroke-dashoffset": 25 - position
            }).forEach(([key, value]) => arc.setAttribute(key, value));

            title.textContent = `${name}: ${counts.get(name)}`;
            arc.append(title);
            arc.classList.toggle("is-faded", Boolean(focus.category) && focus.category !== name);
            arc.addEventListener("click", () => toggle(name));
            ring.append(arc);
            position += share;
        });

        const middle = create("div", "ring-middle");

        middle.append(
            create("strong", "", number.format(
                focus.category ? counts.get(focus.category) : total
            )),
            create("span", "", focus.category || "aktivitas")
        );
        parts.ring.replaceChildren(ring, middle);

        // The list beside the ring also works as its table and its buttons
        parts.legend.replaceChildren(...CATEGORIES.map(({ name, color }) => {
            const button = create("button", "legend-item");
            const dot = create("i");
            const count = counts.get(name);
            const share = total ? Math.round(count / total * 100) : 0;

            dot.style.background = color;
            button.append(
                dot,
                create("span", "", name),
                create("b", "", number.format(count)),
                create("small", "", count && !share ? "<1%" : `${share}%`)
            );
            button.disabled = !count && focus.category !== name;
            button.setAttribute("aria-pressed", focus.category === name);
            button.addEventListener("click", () => toggle(name));

            return button;
        }));
    }

    function renderChoices() {
        const labels = {
            period: focus.period?.label,
            category: focus.category,
            name: focus.name?.label
        };
        const chosen = Object.keys(labels).filter(key => labels[key]);

        parts.choices.replaceChildren(...chosen.map(key => {
            const button = create("button", "focus-chip", `${labels[key]} ×`);

            button.setAttribute("aria-label", `Hapus pilihan ${labels[key]}`);
            button.addEventListener("click", () => choose(key, null));

            return button;
        }));

        if (!chosen.length) {
            parts.choices.append(create(
                "span", "", "Ketuk batang, warna, atau nama tamu di log untuk melihat rinciannya."
            ));
            return;
        }

        const count = entries.filter(entry => !entry.isArchived && matches(entry)).length;

        if (!count) {
            parts.choices.append(create("span", "", entries.some(entry => matches(entry))
                ? "Rincian catatannya sudah dihapus, tinggal jumlahnya."
                : "Belum ada catatan di log untuk pilihan ini."));
            return;
        }

        const go = create("button", "focus-go", `Lihat ${number.format(count)} catatan ↓`);

        go.addEventListener("click", () => parts.log.scrollIntoView({
            behavior: "smooth", block: "start"
        }));
        parts.choices.append(go);
    }

    function render() {
        parts.card.hidden = !entries.length && !parts.keepOpen();
        renderBars();
        renderRing();
        renderChoices();
    }

    function resetFocus() {
        Object.assign(focus, { period: null, category: null, name: null });
    }

    parts.units.append(...Object.entries(UNIT_NAMES).map(([key, name]) => {
        const button = create("button", "", name);

        button.setAttribute("aria-pressed", key === unit);
        button.addEventListener("click", () => {
            unit = key;
            parts.units.querySelectorAll("button").forEach(other => {
                other.setAttribute("aria-pressed", other === button);
            });
            parts.bars.replaceChildren();

            // A chosen day has no bar among the weeks
            choose("period", null);
        });

        return button;
    }));

    return {
        matches: entry => matches(entry),
        describe: () => [focus.period?.label, focus.category, focus.name?.label].filter(Boolean),
        // Only this person, without what was chosen before
        showPerson(label, all) {
            resetFocus();
            choose("name", { label, all });
        },
        chooseName: label => choose("name",
            focus.name?.label === label ? null : { label, all: new Set([tidy(label)]) }),
        show(list) {
            entries = list;
            render();
        },
        reset() {
            resetFocus();
            entries = [];
            parts.bars.replaceChildren();
            render();
        }
    };
}
