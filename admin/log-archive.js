/* =====================================================
   LOG ARCHIVE
   When the log is cleared, only the numbers are kept: how
   often a person did what on which day. The statistics then
   count them together with the entries that still exist.
===================================================== */

const RENAME = /^Mengubah nama (.+) \(tamu[^)]*\) menjadi (.+)$/;
const SENT = /^Mengirim undangan ke (.+) \(tamu ?([^)]*)\)$/;

const ABOUT = /^(?:Mengirim undangan ke|Menambah|Menghapus|Mengubah nama) (.+) \(tamu[^)]*\)(?: menjadi (.+))?$/;

// To compare names: the log keeps at most 60 letters of a name
export const tidy = name =>
    (name || "").trim().replace(/\s+/g, " ").slice(0, 60).toLowerCase();

// The guests an admin did something with, like "Mengirim undangan ke ..."
function findGuests(entry) {
    if (entry.guests) return entry.guests;
    if (entry.page !== "Halaman admin") return [];

    return (entry.action.match(ABOUT) || []).slice(1).filter(Boolean);
}

// names: tidy names. True for what a person did and what was done for them
export function isAbout(entry, names) {
    return names.has(tidy(entry.name)) ||
        findGuests(entry).some(name => names.has(tidy(name)));
}

function toDayText(time) {
    return [time.getFullYear(), time.getMonth() + 1, time.getDate()]
        .map(part => String(part).padStart(2, "0"))
        .join("-");
}

// The long texts of the admins are not kept, only that there was one
function shortenAction(entry) {
    if (entry.page === "Halaman admin") return "Aktivitas admin";
    if (entry.action.startsWith("Mengubah nama ucapan")) return "Mengubah nama ucapan";

    return entry.action;
}

// Guests whose name was changed: [old name, new name], oldest first
export function findRenames(entries) {
    return entries
        .filter(entry => entry.page === "Halaman admin" && RENAME.test(entry.action))
        .sort((one, two) => (one.time || 0) - (two.time || 0))
        .map(entry => entry.action.match(RENAME).slice(1));
}

// Guests who got an invitation: [name, label of the owner]
export function findSent(entries) {
    const sent = new Map();

    entries.forEach(entry => {
        const match = entry.page === "Halaman admin" && entry.action.match(SENT);

        if (match) sent.set(match[0], match.slice(1));
    });

    return [...sent.values()];
}

// Entries of the log become one document
export function packEntries(entries) {
    const counts = new Map();

    entries.forEach(entry => {
        const key = JSON.stringify([
            toDayText(entry.time || new Date()),
            entry.name,
            entry.role,
            shortenAction(entry),
            entry.page,
            findGuests(entry)
        ]);

        counts.set(key, (counts.get(key) || 0) + 1);
    });

    return {
        data: JSON.stringify({
            counts: [...counts].map(([key, count]) => {
                const [day, name, role, action, page, guests] = JSON.parse(key);

                return [day, name, role, action, page, count, guests];
            }),
            renames: findRenames(entries),
            sent: findSent(entries)
        })
    };
}

// The documents become entries that count more than once
export function unpackEntries(documents) {
    const entries = [];
    const renames = [];
    const sent = [];

    documents.forEach(({ data }) => {
        const pack = JSON.parse(data);

        pack.counts.forEach(([day, name, role, action, page, count, guests = []]) => {
            const [year, month, date] = day.split("-").map(Number);

            entries.push({
                name, role, action, page, count, guests,
                time: new Date(year, month - 1, date, 12),
                isArchived: true
            });
        });
        renames.push(...pack.renames);
        sent.push(...(pack.sent || []));
    });

    return { entries, renames, sent };
}
