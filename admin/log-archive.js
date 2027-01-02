/* =====================================================
   LOG ARCHIVE
   When the log is cleared, only the numbers are kept: how
   often a person did what on which day. The statistics then
   count them together with the entries that still exist.
===================================================== */

const RENAME = /^Mengubah nama (.+) \(tamu[^)]*\) menjadi (.+)$/;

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

// Entries of the log become one document
export function packEntries(entries) {
    const counts = new Map();

    entries.forEach(entry => {
        const key = JSON.stringify([
            toDayText(entry.time || new Date()),
            entry.name,
            entry.role,
            shortenAction(entry),
            entry.page
        ]);

        counts.set(key, (counts.get(key) || 0) + 1);
    });

    return {
        data: JSON.stringify({
            counts: [...counts].map(([key, count]) => [...JSON.parse(key), count]),
            renames: findRenames(entries)
        })
    };
}

// The documents become entries that count more than once
export function unpackEntries(documents) {
    const entries = [];
    const renames = [];

    documents.forEach(({ data }) => {
        const pack = JSON.parse(data);

        pack.counts.forEach(([day, name, role, action, page, count]) => {
            const [year, month, date] = day.split("-").map(Number);

            entries.push({
                name, role, action, page, count,
                time: new Date(year, month - 1, date, 12),
                isArchived: true
            });
        });
        renames.push(...pack.renames);
    });

    return { entries, renames };
}
