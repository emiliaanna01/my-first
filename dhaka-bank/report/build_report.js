// Build the Dhaka Bank PLC FIN464 report (.docx).
// Usage: node build_report.js <assets_dir> <out.docx> [toc_pages.json]
// assets_dir holds: charts/ (c00.png.., index.json), car/CAR<year>.png, logo/nsu_logo.png
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType,
  AlignmentType, HeadingLevel, ShadingType, BorderStyle, PageBreak, Footer, PageNumber,
  NumberFormat, LevelFormat, PositionalTab, PositionalTabAlignment, PositionalTabRelativeTo,
  PositionalTabLeader, VerticalAlign, TabStopType, LeaderType, Tab, ExternalHyperlink, HighlightColor,
} = require("docx");
const C = require("./content.js");

const [ASSETS, OUT, TOCFILE] = process.argv.slice(2);
const tocPages = TOCFILE && fs.existsSync(TOCFILE) ? JSON.parse(fs.readFileSync(TOCFILE)) : {};
const charts = JSON.parse(fs.readFileSync(path.join(ASSETS, "charts", "index.json")));
const FONT = "Times New Roman";
const BLUE_DARK = "1F5FBF", BLUE_LIGHT = "DCE6F5", HEAD = "1F3864", SUB = "4F81BD";
const YEARS = ["2021", "2022", "2023", "2024", "2025"];
const PAGE_W = 12240, MARGIN = 1440, TEXT_W = PAGE_W - 2 * MARGIN; // 9360 DXA

const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
const para = (text, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 140, line: 240 },
  children: Array.isArray(text) ? text : [run(text)], ...o,
});
const ph = (text) => run(text, { highlight: "yellow" }); // placeholder to fill in
const center = (children, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, children, ...o });
const h1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, children: [new TextRun({ text, font: FONT })] });
const h2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, font: FONT })] });
const h3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text, font: FONT })] });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });
const img = (file, wIn, hIn, type = "png") => new ImageRun({
  type, data: fs.readFileSync(file), transformation: { width: Math.round(wIn * 96), height: Math.round(hIn * 96) },
});
const pngSize = (file) => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const border = { style: BorderStyle.SINGLE, size: 6, color: "FFFFFF" };
const cellBorders = { top: border, bottom: border, left: border, right: border };
function cell(text, width, { fill, bold = false, color = "000000", align = AlignmentType.CENTER, size = 21, keep = false, pad = 70 } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, borders: cellBorders,
    shading: fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: pad, bottom: pad, left: 100, right: 100 },
    children: [new Paragraph({ alignment: align, keepNext: keep, keepLines: keep, children: [run(text, { bold, color, size })] })],
  });
}

// Ratio table like the sample: Year row (dark blue) + ratio row (light blue)
function ratioTable(label, values) {
  const first = 3360, rest = (TEXT_W - first) / 5;
  const widths = [first, rest, rest, rest, rest, rest];
  return new Table({
    width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: widths,
    rows: [
      new TableRow({ cantSplit: true, children: [cell("Year", first, { fill: BLUE_DARK, bold: true, color: "FFFFFF", keep: true }),
        ...YEARS.map((y) => cell(y, rest, { fill: BLUE_DARK, bold: true, color: "FFFFFF", keep: true }))] }),
      new TableRow({ cantSplit: true, children: [cell(label, first, { fill: BLUE_LIGHT, bold: true, keep: true }),
        ...values.map((v) => cell(v, rest, { fill: BLUE_LIGHT, bold: true, keep: true }))] }),
    ],
  });
}

function ratioBlock([key, heading, definition, trends]) {
  const c = charts[key];
  const label = heading.replace(/^Supplementary: /, "");
  return [
    h3(heading + ":"),
    ratioTable(label, c.values),
    new Paragraph({ spacing: { before: 160, after: 120 }, alignment: AlignmentType.CENTER, keepNext: false,
      children: [img(path.join(ASSETS, "charts", c.file), 4.9, 4.9 * 2.9 / 5.6)] }),
    para(definition),
    ...trends.map((t) => para(t)),
  ];
}

// --------------------------------------------------------------- Title page
const title = [
  new Paragraph({ spacing: { before: 600 }, alignment: AlignmentType.CENTER,
    children: [img(path.join(ASSETS, "logo", "nsu_logo.png"), 3.0, 3.0 * 345 / 519)] }),
  center([run("North South University", { size: 32, bold: true, color: "1F5FBF" })], { spacing: { before: 360, after: 240 } }),
  center([run("Term Project", { size: 26 })]),
  center([run("Bank Management (FIN464)", { size: 26 })]),
  center([run("Section: 3", { size: 26 })]),
  center([run("Semester: ", { size: 26 }), ph("Fall 2026")], { spacing: { after: 240 } }),
  center([run("Financial Performance Analysis of Dhaka Bank PLC (2021–2025)", { size: 28, bold: true })], { spacing: { after: 300 } }),
  center([run("Submitted to:", { size: 24, bold: true })], { spacing: { after: 80 } }),
  center([ph("Mr. Mokhdum Morshed [MdM]")]),
  center([run("Senior Lecturer")]),
  center([run("Department of Accounting & Finance")]),
  center([run("North South University")], { spacing: { after: 300 } }),
  center([run("Submitted by:", { size: 24, bold: true })], { spacing: { after: 80 } }),
  center([run("Group Name: ", { size: 24, bold: true }), ph("[Group Name]")], { spacing: { after: 160 } }),
  new Table({
    width: { size: 7200, type: WidthType.DXA }, columnWidths: [4200, 3000], alignment: AlignmentType.CENTER,
    rows: [
      new TableRow({ children: [cell("Name", 4200, { fill: "BFBFBF", bold: true }), cell("ID", 3000, { fill: "BFBFBF", bold: true })] }),
      ...[1, 2, 3, 4, 5].map((i) => new TableRow({ children: [
        new TableCell({ width: { size: 4200, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
          children: [center([ph(`[Member ${i} name]`)])] }),
        new TableCell({ width: { size: 3000, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
          children: [center([ph("[ID]")])] }),
      ] })),
    ],
  }),
  center([run("Date of Submission: December 20, 2026")], { spacing: { before: 240 } }),
];

// --------------------------------------------------------------- Front matter
const TOC = [
  ["Introduction", 0], ["Overview of the Bank", 0], ["Methodology", 0], ["Limitations", 0],
  ["Findings and Analysis", 0], ["Liquidity Ratios", 1], ["Profitability Ratios", 1], ["Financial Risk Ratios", 1],
  ["Efficiency Ratios", 1], ["Market Ratios", 1], ["Capital Adequacy Ratio (CAR)", 1],
  ["Investors' View Point", 1], ["Summary of Findings", 1],
  ["Recommendations", 0], ["Conclusion", 0], ["References", 0], ["Appendix", 0],
];
const tocLines = TOC.map(([t, lvl]) => new Paragraph({
  spacing: { after: 90 }, indent: { left: lvl ? 360 : 0 },
  tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W, leader: LeaderType.DOT }],
  children: [run(t), new TextRun({ font: FONT, size: 22, children: [new Tab()] }),
    run(String(tocPages[t] ?? "0"))],
}));

const front = [
  h1("Executive Summary"),
  ...C.execSummary.map((t) => para(t)),
  pageBreak(),
  h1("Table of Contents"),
  ...tocLines,
];

// --------------------------------------------------------------- Main body
const body = [];
body.push(h1("Introduction"), ...C.introduction.map((t) => para(t)), pageBreak());
body.push(h1("Overview of the Bank"), ...C.overview.map((t) => para(t)), pageBreak());
body.push(h1("Methodology"), para(C.methodology.intro));
for (const [hd, txt] of C.methodology.parts) body.push(para([run(hd, { bold: true })], { spacing: { after: 60 } }), para(txt));
for (const b of C.methodology.bullets) body.push(new Paragraph({ numbering: { reference: "bul", level: 0 }, spacing: { after: 60 }, children: [run(b)] }));
body.push(new Paragraph({ spacing: { after: 80 }, children: [] }), ...C.methodology.closing.map((t) => para(t)), pageBreak());
body.push(h1("Limitations"), ...C.limitations.map((t) => para(t)), pageBreak());

body.push(h1("Findings and Analysis"), para(C.findingsIntro));
C.groups.forEach((g, gi) => {
  if (gi > 0) body.push(pageBreak());
  body.push(h2(g.title), para(g.intro));
  for (const r of g.ratios) body.push(...ratioBlock(r));
});
body.push(pageBreak(), h2("Capital Adequacy Ratio (CAR)"), para(C.car.intro));
for (const r of C.car.ratios) body.push(...ratioBlock(r));
body.push(h2("Investors' View Point"), ...C.investors.map((t) => para(t)));

// summary table
const sw = [1700, 2830, 2930, 1900];
body.push(h2("Summary of Findings"),
  para("The table below summarises the direction of each area between 2021 and 2025. Three of the six areas deteriorated and three were mixed; none improved clearly."),
  new Table({
    width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: sw,
    rows: [
      new TableRow({ tableHeader: true, children: ["Area", "Improved", "Deteriorated", "Overall"].map((h, i) =>
        cell(h, sw[i], { fill: BLUE_DARK, bold: true, color: "FFFFFF" })) }),
      ...C.summaryTable.map((r) => new TableRow({ children: r.map((v, i) =>
        cell(v, sw[i], { fill: BLUE_LIGHT, bold: i === 0 || i === 3, align: i === 1 || i === 2 ? AlignmentType.LEFT : AlignmentType.CENTER,
          color: i === 3 ? (v === "Deteriorating" ? "C00000" : v === "Improving" ? "00703C" : "7F6000") : "000000" })) })),
    ],
  }));

body.push(pageBreak(), h1("Recommendations"), para(C.recommendations.intro));
for (const [hd, txt] of C.recommendations.items)
  body.push(new Paragraph({ numbering: { reference: "arrow", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
    children: [run(hd + ": ", { bold: true }), run(txt)] }));
body.push(pageBreak(), h1("Conclusion"), ...C.conclusion.map((t) => para(t)));
body.push(pageBreak(), h1("References"));
for (const [a, t, b, url] of C.references) {
  const kids = [run(a), run(t, { italics: true }), run(b)];
  if (url) kids.push(new ExternalHyperlink({ link: url, children: [run(url, { color: "1155CC", underline: {} })] }));
  body.push(new Paragraph({ indent: { left: 720, hanging: 720 }, spacing: { after: 140 }, children: kids }));
}

// --------------------------------------------------------------- Appendix
const app = [pageBreak(), h1("Appendix"),
  para("An Excel file (Dhaka_Bank_FIN464_Excel.xlsx) is submitted with this report. It contains the input data with sources, every ratio calculation as a live formula, the capital adequacy workings, screenshots of the solo balance sheets, profit and loss accounts and capital adequacy tables, and a chart for each ratio."),
  h2("Appendix A: Input Data (Bank Solo, Tk million)")];
const D = require("./appendix_data.json");
const aw = [3360, 1200, 1200, 1200, 1200, 1200];
const mil = (v) => (v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 0 });
const rowsA = D.rows.map(([label, vals, kind]) => new TableRow({ children: [
  cell(label, aw[0], { align: AlignmentType.LEFT, size: 18, pad: 35 }),
  ...vals.map((v, i) => cell(kind === "raw" ? String(v) : mil(v), aw[i + 1], { align: AlignmentType.RIGHT, size: 18, pad: 35 })),
] }));
app.push(new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: aw, rows: [
  new TableRow({ tableHeader: true, children: [cell("Item", aw[0], { fill: BLUE_DARK, bold: true, color: "FFFFFF", size: 18 }),
    ...YEARS.map((y, i) => cell(y, aw[i + 1], { fill: BLUE_DARK, bold: true, color: "FFFFFF", size: 18 }))] }),
  ...rowsA] }),
  para([run("Source: Dhaka Bank Annual Reports 2021–2025 (solo financial statements and Five Years' Financial Progress). 2023 interest income and expense as restated in the 2024 Annual Report.", { size: 18, italics: true })], { spacing: { before: 80, after: 200 } }));

app.push(pageBreak(), h2("Appendix B: Summary of Ratios"));
const order = [...C.groups.flatMap((g) => g.ratios.map((r) => [g.title, r])), ...C.car.ratios.map((r) => ["Capital Adequacy", r])];
const bw = [2000, 2960, 880, 880, 880, 880, 880];
app.push(new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: bw, rows: [
  new TableRow({ tableHeader: true, children: ["Category", "Ratio", ...YEARS].map((h, i) => cell(h, bw[i], { fill: BLUE_DARK, bold: true, color: "FFFFFF", size: 18 })) }),
  ...order.map(([g, r], k) => new TableRow({ children: [
    cell(k === 0 || order[k - 1][0] !== g ? g.replace(" Ratios", "") : "", bw[0], { align: AlignmentType.LEFT, bold: true, size: 18, fill: "F2F2F2", pad: 25 }),
    cell(r[1].replace(/^Supplementary: /, ""), bw[1], { align: AlignmentType.LEFT, size: 18, pad: 25 }),
    ...charts[r[0]].values.map((v, i) => cell(v, bw[i + 2], { align: AlignmentType.RIGHT, size: 18, pad: 25 })),
  ] })),
] }));

app.push(pageBreak(), h2("Appendix C: Capital Adequacy Disclosures (Basel III)"),
  para("The tables below are taken from the Capital Adequacy section of each year's Annual Report. This analysis uses the Solo column."));
for (const y of [2025, 2024, 2023, 2022, 2021]) {
  const f = path.join(ASSETS, "car", `CAR${y}.png`);
  const [w, h] = pngSize(f);
  const wIn = 5.6, hIn = wIn * h / w;
  app.push(para([run(`${y} CAR information:`, { bold: true })], { keepNext: true, spacing: { before: 200, after: 80 } }),
    new Paragraph({ alignment: AlignmentType.CENTER, children: [img(f, wIn, hIn)] }));
}

// --------------------------------------------------------------- Document
const footer = (fmt) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
  children: [new TextRun({ font: FONT, size: 20, bold: true, children: [PageNumber.CURRENT] })] })] });
const page = { size: { width: PAGE_W, height: 15840 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } };

const doc = new Document({
  creator: "FIN464 Group", title: "Financial Performance Analysis of Dhaka Bank PLC (2021-2025)",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: HEAD }, paragraph: { spacing: { before: 120, after: 280 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 26, bold: true, color: SUB }, paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 23, bold: true, color: "000000" }, paragraph: { spacing: { before: 240, after: 140 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "➢", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } }, run: { font: "Segoe UI Symbol" } } }] },
    { reference: "arrow", levels: [{ level: 0, format: LevelFormat.BULLET, text: "➢", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 360, hanging: 360 } }, run: { font: "Segoe UI Symbol" } } }] },
  ] },
  sections: [
    { properties: { page }, children: title },
    { properties: { page: { ...page, pageNumbers: { start: 2, formatType: NumberFormat.LOWER_ROMAN } } }, footers: { default: footer() }, children: front },
    { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } }, footers: { default: footer() }, children: [...body, ...app] },
  ],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log("wrote", OUT); });
