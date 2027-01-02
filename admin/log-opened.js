/* =====================================================
   OPENED INVITATIONS
   For every owner (Amar, Mariam, Mamah): how many guests
   have opened their link and how many have not. Guests who
   got an invitation and were removed from the list later
   still count. A tap on a number shows the names.
===================================================== */

import { tidy } from "./log-archive.js";

function create(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    if (tag === "button") element.type = "button";

    return element;
}

// Name of the guest -> the name in the log. They differ when the
// admin changed the name after the link had been sent.
function findVisitors(entries, renames) {
    const visitors = new Map();

    entries.forEach(entry => {
        if (entry.role === "tamu") visitors.set(tidy(entry.name), entry.name);
    });

    renames.forEach(([oldName, newName]) => {
        const visitor = visitors.get(tidy(oldName));

        if (visitor && !visitors.has(tidy(newName))) visitors.set(tidy(newName), visitor);
    });

    return visitors;
}

// Guests from the log who are no longer in the guest list
function findRemoved(guests, sent, renames, owners) {
    const newNames = new Map(renames.map(([oldName, newName]) => [tidy(oldName), newName]));
    const known = new Set(guests.map(guest => tidy(guest.name)));
    const removed = [];

    sent.forEach(([sentName, label]) => {
        const passed = new Set();
        let name = sentName;

        // The name may have been changed after sending, also several times
        while (!known.has(tidy(name)) && newNames.has(tidy(name)) && !passed.has(tidy(name))) {
            passed.add(tidy(name));
            name = newNames.get(tidy(name));
        }

        if (known.has(tidy(name))) return;

        known.add(tidy(name));
        removed.push({
            name,
            owner: Object.keys(owners).find(key => owners[key] === label) || "",
            sent: true,
            isRemoved: true
        });
    });

    return removed;
}

// All names a guest has had, as they are compared
function findNames(name, renames) {
    const names = new Set([tidy(name)]);

    // A set also visits what is added while it is being read
    names.forEach(known => {
        renames.forEach(([oldName, newName]) => {
            if (tidy(newName) === known) names.add(tidy(oldName));
        });
    });

    return names;
}

// onName: called with the name of a guest and all names in the log
export function createOpenedList(area, owners, onName) {
    let groups = [];
    let chosen = "";
    let changes = [];

    function createNames(guests, isOpened) {
        const list = create("div", "opened-names");

        guests.forEach(({ guest }) => {
            const item = create("button", "opened-name", guest.name);

            item.addEventListener("click", () => {
                onName(guest.name, findNames(guest.name, changes));
            });

            if (guest.isRemoved) {
                item.append(create("small", "", "dihapus dari daftar"));
            } else if (!isOpened && !guest.sent) {
                item.append(create("small", "", "belum dikirim"));
            }

            list.append(item);
        });

        return list;
    }

    function createRow({ key, label, opened, waiting }) {
        const row = create("div", "opened-row");
        const head = create("div", "opened-head");
        const bar = create("div", "opened-bar");
        const total = opened.length + waiting.length;
        const fill = create("i");

        fill.style.width = `${total ? opened.length / total * 100 : 0}%`;
        bar.append(fill);
        head.append(create("strong", "", label));

        [
            ["Sudah dibuka", opened, true],
            ["Belum", waiting, false]
        ].forEach(([text, guests, isOpened]) => {
            const id = `${key}|${text}`;
            const button = create("button", isOpened ? "is-opened" : "", `${text} `);

            button.append(create("b", "", guests.length));
            button.disabled = !guests.length;
            button.setAttribute("aria-expanded", chosen === id);
            button.addEventListener("click", () => {
                chosen = chosen === id ? "" : id;
                render();
            });
            head.append(button);

            if (chosen === id && guests.length) row.append(createNames(guests, isOpened));
        });

        row.prepend(head, bar);

        return row;
    }

    function render() {
        area.parentElement.hidden = !groups.length;
        area.replaceChildren(...groups.map(createRow));
    }

    return {
        show(guests, entries, { renames, sent }) {
            const visitors = findVisitors(entries, renames);

            changes = renames;
            const everyone = [...guests, ...findRemoved(guests, sent, renames, owners)];
            const results = everyone.map(guest => ({
                guest, visitor: visitors.get(tidy(guest.name))
            })).sort((one, two) =>
                Number(Boolean(two.guest.sent)) - Number(Boolean(one.guest.sent)) ||
                one.guest.name.localeCompare(two.guest.name, "id")
            );
            const group = (key, label, list) => ({
                key,
                label,
                opened: list.filter(({ visitor }) => visitor),
                waiting: list.filter(({ visitor }) => !visitor)
            });

            groups = [
                group("all", "Semua", results),
                ...Object.entries(owners).map(([key, label]) =>
                    group(key, label, results.filter(({ guest }) => guest.owner === key))),
                group("none", "Belum ditentukan",
                    results.filter(({ guest }) => !owners[guest.owner]))
            ].filter(({ key, opened, waiting }) =>
                key !== "none" || opened.length + waiting.length);
            render();
        },
        reset() {
            groups = [];
            chosen = "";
            render();
        }
    };
}
