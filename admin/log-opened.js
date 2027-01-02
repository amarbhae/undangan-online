/* =====================================================
   OPENED INVITATIONS
   For every owner (Amar, Mariam, Mamah): how many guests
   have opened their link and how many have not. A tap on a
   number shows the names.
===================================================== */

const tidy = name => (name || "").trim().replace(/\s+/g, " ").slice(0, 60).toLowerCase();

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

// onName: called with the name in the log after a tap on a guest
export function createOpenedList(area, owners, onName) {
    let groups = [];
    let chosen = "";

    function createNames(guests, isOpened) {
        const list = create("div", "opened-names");

        guests.forEach(({ guest, visitor }) => {
            const item = create(isOpened ? "button" : "span", "opened-name", guest.name);

            if (isOpened) {
                item.addEventListener("click", () => onName(visitor));
            } else if (!guest.sent) {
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
        area.replaceChildren(...groups.map(createRow));
    }

    return {
        show(guests, entries, renames) {
            const visitors = findVisitors(entries, renames);
            const results = guests.map(guest => ({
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
