/* =====================================================
   LOG EXPORT
   Makes a real Excel file (.xlsx) and a print page from
   the activity log. Loaded only when it is needed.
===================================================== */

// Order, name, and light background color of every category
const CATEGORIES = [
    { name: "Kunjungan", color: "E6F5EC" },
    { name: "Ucapan", color: "FFF1DB" },
    { name: "Lokasi & Kalender", color: "E3F0FB" },
    { name: "Rekening & QRIS", color: "FCE4EC" },
    { name: "Admin", color: "EFE6F7" }
];

const dayFormat = new Intl.DateTimeFormat("id-ID", { weekday: "long" });
const dateFormat = new Intl.DateTimeFormat("id-ID", {
    day: "numeric", month: "long", year: "numeric"
});
const timeFormat = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit", minute: "2-digit"
});

export function getCategory(entry) {
    if (entry.page === "Halaman admin") return "Admin";
    if (entry.action === "Mengirim ucapan") return "Ucapan";
    if (/rekening|QRIS/.test(entry.action)) return "Rekening & QRIS";
    if (/lokasi|kalender/.test(entry.action)) return "Lokasi & Kalender";

    return "Kunjungan";
}

// One row for each guest, with how often every action was noted
function countByGuest(entries) {
    const guests = new Map();

    entries.filter(entry => entry.role === "tamu").forEach(entry => {
        const guest = guests.get(entry.name) ||
            { name: entry.name, actions: {}, devices: new Set(), last: entry.time };

        guest.actions[entry.action] = (guest.actions[entry.action] || 0) + 1;
        if (entry.device) guest.devices.add(entry.device);
        if (entry.time > guest.last) guest.last = entry.time;
        guests.set(entry.name, guest);
    });

    return [...guests.values()].sort((one, two) => one.name.localeCompare(two.name, "id"));
}


/* ---------- Excel ---------- */

function escapeXml(text) {
    return String(text)
        // Characters that are not allowed in an Excel file
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function columnName(index) {
    return String.fromCharCode(65 + index);
}

// Excel counts days since 1899-12-30, without a time zone
function toExcelDate(time) {
    return (time.getTime() - time.getTimezoneOffset() * 60000) / 86400000 + 25569;
}

// Numbers of the styles in createStyles()
const STYLE = { title: 1, note: 2, header: 3, text: 4, center: 5, date: 6, time: 7, category: 8 };

// A cell is [value, style]; text is never read as a formula
function createCell([value, style], row, column) {
    const place = `${columnName(column)}${row}`;

    if (value === "" || value === null) return `<c r="${place}" s="${style}"/>`;
    if (typeof value === "number") return `<c r="${place}" s="${style}"><v>${value}</v></c>`;

    return `<c r="${place}" s="${style}" t="inlineStr"><is>` +
        `<t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function createSheet({ rows, widths, headerRow, lastRow }) {
    const last = columnName(widths.length - 1);

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
        `<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${headerRow}" ` +
        `topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
        "<cols>" + widths.map((width, index) =>
            `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
        ).join("") + "</cols>" +
        "<sheetData>" + rows.map((cells, index) =>
            `<row r="${index + 1}">` +
            cells.map((cell, column) => createCell(cell, index + 1, column)).join("") +
            "</row>"
        ).join("") + "</sheetData>" +
        `<autoFilter ref="A${headerRow}:${last}${lastRow}"/>` +
        '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
        '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
        "</worksheet>";
}

function createStyles() {
    const fill = color =>
        `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`;
    const side = name => `<${name} style="thin"><color rgb="FFD9CBE3"/></${name}>`;
    const cell = (font, fillId, border, format, align, extra = "") =>
        `<xf numFmtId="${format}" fontId="${font}" fillId="${fillId}" borderId="${border}" xfId="0" ` +
        'applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">' +
        `<alignment horizontal="${align}" vertical="center"${extra}/></xf>`;
    const cells = [
        cell(0, 0, 0, 0, "general"),
        cell(1, 0, 0, 0, "left"),
        cell(2, 0, 0, 0, "left"),
        cell(3, 2, 1, 0, "center", ' wrapText="1"'),
        cell(0, 0, 1, 0, "left", ' wrapText="1"'),
        cell(0, 0, 1, 0, "center"),
        cell(0, 0, 1, 164, "center"),
        cell(0, 0, 1, 165, "center"),
        ...CATEGORIES.map((category, index) => cell(0, index + 3, 1, 0, "center"))
    ];

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>' +
        '<numFmt numFmtId="165" formatCode="hh:mm"/></numFmts>' +
        '<fonts count="4">' +
        '<font><sz val="11"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="16"/><color rgb="FF5F4380"/><name val="Calibri"/></font>' +
        '<font><sz val="11"/><color rgb="FF756880"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
        "</fonts>" +
        `<fills count="${CATEGORIES.length + 3}"><fill><patternFill patternType="none"/></fill>` +
        `<fill><patternFill patternType="gray125"/></fill>${fill("6F5190")}` +
        CATEGORIES.map(category => fill(category.color)).join("") + "</fills>" +
        '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
        `<border>${["left", "right", "top", "bottom"].map(side).join("")}<diagonal/></border></borders>` +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        `<cellXfs count="${cells.length}">${cells.join("")}</cellXfs>` +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        "</styleSheet>";
}

function createLogSheet(entries, note) {
    const header = ["No", "Hari", "Tanggal", "Jam", "Nama", "Peran", "Kategori", "Keterangan", "Halaman", "Perangkat"];
    const rows = entries.map((entry, index) => {
        const date = toExcelDate(entry.time);
        const category = getCategory(entry);

        return [
            [index + 1, STYLE.center],
            [dayFormat.format(entry.time), STYLE.center],
            [Math.floor(date), STYLE.date],
            [date % 1, STYLE.time],
            [entry.name, STYLE.text],
            [entry.role === "admin" ? "Admin" : "Tamu", STYLE.center],
            [category, STYLE.category + CATEGORIES.findIndex(item => item.name === category)],
            [entry.action, STYLE.text],
            [entry.page, STYLE.center],
            [entry.device || "", STYLE.text]
        ];
    });

    return createSheet({
        rows: [
            [["Log Aktivitas Undangan Amar & Mariam", STYLE.title]],
            [[note, STYLE.note]],
            [],
            header.map(text => [text, STYLE.header]),
            ...rows
        ],
        widths: [6, 11, 13, 9, 30, 10, 20, 52, 16, 46],
        headerRow: 4,
        lastRow: rows.length + 4
    });
}

function createGuestSheet(entries, note) {
    const columns = [
        ["Membuka halaman", "Membuka halaman"],
        ["Kirim ucapan", "Mengirim ucapan"],
        ["Lihat lokasi", "Membuka lokasi acara"],
        ["Simpan kalender", "Menyimpan ke kalender"],
        ["Salin SeaBank", "Menyalin rekening SeaBank"],
        ["Salin BCA", "Menyalin rekening BCA"],
        ["Buka QRIS", "Membuka QRIS"],
        ["Unduh QRIS", "Mengunduh QRIS"]
    ];
    const guests = countByGuest(entries);
    const rows = guests.map((guest, index) => {
        const last = toExcelDate(guest.last);

        return [
            [index + 1, STYLE.center],
            [guest.name, STYLE.text],
            ...columns.map(([, action]) => [guest.actions[action] || "", STYLE.center]),
            [Math.floor(last), STYLE.date],
            [last % 1, STYLE.time],
            [[...guest.devices].join("; "), STYLE.text]
        ];
    });

    return createSheet({
        rows: [
            [["Ringkasan per Tamu", STYLE.title]],
            [[`${note} Angka menunjukkan berapa kali aksinya tercatat.`, STYLE.note]],
            [],
            ["No", "Nama Tamu", ...columns.map(([title]) => title), "Tanggal terakhir", "Jam terakhir", "Perangkat"]
                .map(text => [text, STYLE.header]),
            ...rows
        ],
        widths: [6, 32, 12, 12, 12, 12, 12, 12, 12, 12, 14, 12, 50],
        headerRow: 4,
        lastRow: rows.length + 4
    });
}

const crcTable = Array.from({ length: 256 }, (_, number) => {
    for (let bit = 0; bit < 8; bit += 1) {
        number = number & 1 ? 0xEDB88320 ^ (number >>> 1) : number >>> 1;
    }

    return number >>> 0;
});

function getCrc(bytes) {
    let crc = 0xFFFFFFFF;

    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);

    return (crc ^ 0xFFFFFFFF) >>> 0;
}

// An .xlsx file is a zip file; the parts are stored without compression
function createZip(files) {
    const encoder = new TextEncoder();
    const parts = [];
    const directory = [];
    let offset = 0;

    const numbers = (...values) => {
        const bytes = [];

        values.forEach(([value, size]) => {
            for (let index = 0; index < size; index += 1) {
                bytes.push(Math.floor(value / 256 ** index) & 255);
            }
        });

        return new Uint8Array(bytes);
    };

    files.forEach(([path, text]) => {
        const name = encoder.encode(path);
        const data = encoder.encode(text);
        const details = [
            [20, 2], [0x0800, 2], [0, 2], [0, 2], [0x5C21, 2],
            [getCrc(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]
        ];

        parts.push(numbers([0x04034B50, 4], ...details), name, data);
        directory.push(
            numbers([0x02014B50, 4], [20, 2], ...details, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]),
            name
        );
        offset += 30 + name.length + data.length;
    });

    const size = directory.reduce((total, part) => total + part.length, 0);

    return new Blob([
        ...parts,
        ...directory,
        numbers(
            [0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2],
            [size, 4], [offset, 4], [0, 2]
        )
    ], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function createWorkbook(entries, note) {
    const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const packages = "http://schemas.openxmlformats.org/package/2006";
    const main = "application/vnd.openxmlformats-officedocument.spreadsheetml";

    return createZip([
        ["[Content_Types].xml", `${xml}<Types xmlns="${packages}/content-types">` +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            `<Override PartName="/xl/workbook.xml" ContentType="${main}.sheet.main+xml"/>` +
            `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${main}.worksheet+xml"/>` +
            `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="${main}.worksheet+xml"/>` +
            `<Override PartName="/xl/styles.xml" ContentType="${main}.styles+xml"/></Types>`],
        ["_rels/.rels", `${xml}<Relationships xmlns="${packages}/relationships">` +
            `<Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
        ["xl/workbook.xml", `${xml}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
            `xmlns:r="${office}"><sheets><sheet name="Log Aktivitas" sheetId="1" r:id="rId1"/>` +
            '<sheet name="Per Tamu" sheetId="2" r:id="rId2"/></sheets></workbook>'],
        ["xl/_rels/workbook.xml.rels", `${xml}<Relationships xmlns="${packages}/relationships">` +
            `<Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/>` +
            `<Relationship Id="rId2" Type="${office}/worksheet" Target="worksheets/sheet2.xml"/>` +
            `<Relationship Id="rId3" Type="${office}/styles" Target="styles.xml"/></Relationships>`],
        ["xl/styles.xml", createStyles()],
        ["xl/worksheets/sheet1.xml", createLogSheet(entries, note)],
        ["xl/worksheets/sheet2.xml", createGuestSheet(entries, note)]
    ]);
}


/* ---------- Print ---------- */

function createElement(name, text, className) {
    const element = document.createElement(name);

    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;

    return element;
}

// Only this part is visible on paper (admin.css, "@media print")
export function printLog(entries, note) {
    const page = createElement("section", undefined, "log-print");
    const table = createElement("table");
    const head = createElement("thead");
    const body = createElement("tbody");
    const headRow = createElement("tr");

    ["No", "Tanggal", "Jam", "Nama", "Kategori", "Keterangan", "Halaman", "Perangkat"].forEach(text => {
        headRow.append(createElement("th", text));
    });

    entries.forEach((entry, index) => {
        const row = createElement("tr");

        [
            index + 1,
            `${dayFormat.format(entry.time)}, ${dateFormat.format(entry.time)}`,
            timeFormat.format(entry.time),
            entry.name,
            getCategory(entry),
            entry.action,
            entry.page,
            entry.device || ""
        ].forEach(text => row.append(createElement("td", text)));

        body.append(row);
    });

    head.append(headRow);
    table.append(head, body);
    page.append(
        createElement("h1", "Log Aktivitas Undangan Amar & Mariam"),
        createElement("p", note),
        table
    );

    document.querySelector(".log-print")?.remove();
    document.body.append(page);

    // Not removed after printing: some phones report "done" while the
    // preview is still being made. It is invisible on the screen.
    window.print();
}
