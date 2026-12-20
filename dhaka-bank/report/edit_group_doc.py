"""Apply the agreed edits to the group's own Word report (Fin46420report.docx).

Usage: python edit_group_doc.py <unpacked_docx_dir> <excel.xlsx> <charts_dir>
Edits document.xml in place:
  * delete every Capital Adequacy / Basel item (section, TOC line, method bullet, references,
    Appendix C, summary-table row, CRAR mentions in data collection and investors' view point)
  * rewrite Executive Summary, Recommendations and Conclusion
  * add an indicative CAMELS Rating System section (table + 2 charts) before Recommendations
  * rebuild Appendix A/B from the Excel file and add Appendix C (CAMELS indicators)
Everything else (the group's ratio analyses) is left untouched.
"""
import copy, os, re, shutil, sys
from lxml import etree
from openpyxl import load_workbook

DOC, XLSX, CHARTS = sys.argv[1:4]
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
w = lambda t: f"{{{W}}}{t}"
XML = os.path.join(DOC, "word", "document.xml")
tree = etree.parse(XML)
body = tree.getroot().find(w("body"))
E = list(body)  # original element order, addressed by original index


def text(el):
    return "".join(el.itertext()).strip()


def set_text(p, new):
    """Replace a paragraph's runs with one run carrying `new`, keeping pPr and the first run's rPr."""
    runs = p.findall(".//" + w("r"))
    rpr = copy.deepcopy(runs[0].find(w("rPr"))) if runs and runs[0].find(w("rPr")) is not None else None
    for child in list(p):
        if child.tag != w("pPr") and not child.tag.endswith("bookmarkStart") and not child.tag.endswith("bookmarkEnd"):
            p.remove(child)
    r = etree.SubElement(p, w("r"))
    if rpr is not None:
        for x in rpr.findall(w("b")) + rpr.findall(w("bCs")):
            pass
        r.append(rpr)
    t = etree.SubElement(r, w("t")); t.text = new
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    # keep bookmarkEnd after the run
    for be in p.findall(w("bookmarkEnd")):
        p.remove(be); p.append(be)
    return p


def replace_in(p, old, new):
    full = text(p)
    assert old in full, (old[:60], full[:80])
    set_text(p, full.replace(old, new))


def clone_para(template, new_text):
    p = copy.deepcopy(template)
    for a in list(p.attrib):
        if "paraId" in a or "textId" in a:
            del p.attrib[a]
    return set_text(p, new_text)


def label_item(template, label, body_text):
    """Recommendation bullet: bold label + normal text (template = an existing bullet)."""
    p = copy.deepcopy(template)
    for a in list(p.attrib):
        if "paraId" in a or "textId" in a:
            del p.attrib[a]
    runs = p.findall(w("r"))
    bold, normal = copy.deepcopy(runs[0]), copy.deepcopy(runs[1])
    for r in runs:
        p.remove(r)
    bold.find(w("t")).text = label
    nt = normal.find(w("t")); nt.text = " " + body_text
    nt.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    p.append(bold); p.append(normal)
    return p


def insert_after(anchor, *els):
    for el in reversed(els):
        anchor.addnext(el)


def page_break_before(p):
    ppr = p.find(w("pPr"))
    if ppr is None:
        ppr = etree.SubElement(p, w("pPr")); p.insert(0, ppr)
    if ppr.find(w("pageBreakBefore")) is None:
        el = etree.Element(w("pageBreakBefore"))
        # schema order: pStyle, keepNext, keepLines, pageBreakBefore ...
        st = ppr.find(w("pStyle"))
        (st.addnext(el) if st is not None else ppr.insert(0, el))


def drop_empty_run_before(el):
    """Remove the run of empty padding paragraphs directly before `el`."""
    prev = el.getprevious()
    while prev is not None and prev.tag == w("p") and not text(prev) and not prev.findall(".//" + w("drawing")) \
            and prev.find(f"{w('pPr')}/{w('sectPr')}") is None:
        nxt = prev.getprevious(); body.remove(prev); prev = nxt


def set_cell(tc, value, align=None):
    ps = tc.findall(w("p"))
    for extra in ps[1:]:
        tc.remove(extra)
    set_text(ps[0], value)
    if align:
        jc = ps[0].find(f"{w('pPr')}/{w('jc')}")
        if jc is not None:
            jc.set(w("val"), align)


def keep_together(*els):
    for el in els:
        for p in el.iter(w("p")):
            ppr = p.find(w("pPr"))
            if ppr is None:
                ppr = etree.Element(w("pPr")); p.insert(0, ppr)
            if ppr.find(w("keepNext")) is None:
                st = ppr.find(w("pStyle"))
                k = etree.Element(w("keepNext"))
                (st.addnext(k) if st is not None else ppr.insert(0, k))


# ------------------------------------------------------------------ locate by text
def find(pred, start=0):
    for i in range(start, len(E)):
        if pred(E[i]):
            return i
    raise KeyError


idx_exec = find(lambda e: text(e).startswith("Ratio analysis, namely liquidity"))
idx_toc_title = find(lambda e: text(e) == "Table of Contents")
idx_toc_car = find(lambda e: e.tag == w("p") and text(e).startswith("Capital Adequacy Ratio (CAR):") and "PAGEREF" in etree.tostring(e, encoding="unicode"))
idx_toc_rec = find(lambda e: text(e).startswith("Recommendations") and "PAGEREF" in etree.tostring(e, encoding="unicode"))
idx_data = find(lambda e: text(e).startswith("For the present analysis, only secondary data"))
idx_bullet_car = find(lambda e: text(e).startswith("Capital Adequacy Ratios: Assess capital"))
idx_car_head = find(lambda e: text(e) == "Capital Adequacy Ratio (CAR):" and "PAGEREF" not in etree.tostring(e, encoding="unicode"), idx_toc_rec + 1)
idx_inv_head = find(lambda e: text(e) == "Investors View Point", idx_car_head)
idx_inv = idx_inv_head + 1
idx_sum_text = find(lambda e: text(e).startswith("The following table displays the trend"), idx_inv)
idx_sum_tbl = idx_sum_text + 1
idx_rec_head = find(lambda e: text(e) == "Recommendations", idx_sum_tbl)
idx_rec_intro = idx_rec_head + 1
idx_rec_items = [i for i in range(idx_rec_intro + 1, idx_rec_intro + 9) if E[i].tag == w("p") and text(E[i]) and ":" in text(E[i])[:25]]
idx_con_head = find(lambda e: text(e) == "Conclusion", idx_rec_head)
idx_con = [idx_con_head + 1, idx_con_head + 2, idx_con_head + 3]
idx_ref_head = find(lambda e: text(e) == "References", idx_con_head)
idx_ref_basel = [i for i in range(idx_ref_head, idx_ref_head + 6) if "Basel" in text(E[i]) or "risk-based capital" in text(E[i])]
idx_app_head = find(lambda e: text(e) == "Appendix", idx_ref_head)
idx_app_intro = idx_app_head + 1
idx_app_a_tbl = find(lambda e: e.tag == w("tbl"), idx_app_head)
idx_app_b_head = find(lambda e: text(e).startswith("Appendix B"), idx_app_a_tbl)
idx_app_b_tbl = idx_app_b_head + 1
idx_app_c_head = find(lambda e: text(e).startswith("Appendix C"), idx_app_b_tbl)
assert len(idx_rec_items) == 6 and all(text(E[i]) for i in idx_con), (idx_rec_items, idx_con)

tpl_body = E[idx_con[0]]          # body paragraph (1.5 spacing, justified, TNR)
tpl_exec = E[idx_exec]
tpl_item = E[idx_rec_items[0]]
tpl_h1 = E[idx_rec_head]
tpl_h2 = E[idx_app_b_head]
tpl_pagebreak = E[idx_app_b_head - 1]

# ------------------------------------------------------------------ Executive Summary
EXEC = [
    "This report analyses the financial performance of Dhaka Bank PLC from 2021 to 2025 using ratio analysis of liquidity, financial risk, efficiency, profitability, market position and the investors\u2019 view point, based on the bank\u2019s audited solo financial statements. An indicative CAMELS assessment of the bank is also included.",
    "The bank\u2019s performance weakened from 2021 to a low point in 2024 and improved sharply in 2025. ROE fell from 10.16% to 5.68% in 2024, when loan loss provisions rose 80% to Tk 6.89 billion, and recovered to 11.09% in 2025. EPS reached a five-year high of Tk 2.54, the NPL ratio fell from 5.33% to 3.77%, and revenue per taka of assets rose from 6.55% to 10.08% as interest rates increased.",
    "Three concerns remain. Interest expenses grew faster than interest income, so the net interest margin fell back to 1.33% and interest coverage thinned to 1.24. Leverage increased, with the equity multiplier rising from 16.57 to 18.37. Liquidity moved from cash and interbank placements into government securities, and the hot money ratio stayed below 1.0 in four of the five years. The market has not rewarded the recovery: the share price fell from Tk 14.00 in 2021 to Tk 11.30 in 2025, the P/E ratio fell to 4.44 and the share traded at 0.49 times book value.",
    "On an indicative CAMELS basis the bank is rated \u2018Fair\u2019 (composite 2.5): asset quality, management and liquidity are satisfactory, while capital, earnings and sensitivity to market risk are weaker. The bank should rebuild equity through retained earnings, grow low-cost deposits to protect its margin and reduce its reliance on interbank borrowing. For investors, the share is a value opportunity to monitor rather than a safe investment.",
]
set_text(E[idx_exec], EXEC[0])
insert_after(E[idx_exec], *[clone_para(tpl_exec, t) for t in EXEC[1:]])
drop_empty_run_before(E[idx_toc_title])
page_break_before(E[idx_toc_title])

# ------------------------------------------------------------------ TOC
new_bm = "_Toc248577830"
toc_cam = etree.fromstring(etree.tostring(E[idx_toc_rec]).decode().replace("_Toc248577826", new_bm))
for t in toc_cam.iter(w("t")):
    if t.text == "Recommendations":
        t.text = "CAMELS Rating System"
E[idx_toc_rec].addprevious(toc_cam)
body.remove(E[idx_toc_car])

# ------------------------------------------------------------------ Methodology
replace_in(E[idx_data],
           ", data regarding the financial ratios are derived from the individual statements of the bank, and data regarding the capital adequacy are derived from the capital adequacy disclosure and annual reports (2021-25) of Dhaka Bank PLC. Slight variations exist for values such as CRAR 13.73% and EPS Tk 2.65",
           ", and data regarding the financial ratios are derived from the individual (solo) statements of the bank in the annual reports (2021-25) of Dhaka Bank PLC. Slight variations exist for values such as EPS Tk 2.65")
body.remove(E[idx_bullet_car])

# ------------------------------------------------------------------ Delete CAR section
for i in range(idx_car_head, idx_inv_head):
    body.remove(E[i])

# ------------------------------------------------------------------ Investors' view point
replace_in(E[idx_inv], "The bank currently sits close to the capital restriction.", "The bank currently operates with high leverage.")
replace_in(E[idx_inv], "2) increasing CRAR", "2) a recovering net interest margin")

# ------------------------------------------------------------------ Summary of findings
replace_in(E[idx_sum_text], "Three out of six findings decreased.", "Two out of five findings decreased.")
for tr in E[idx_sum_tbl].findall(w("tr")):
    if text(tr).startswith("Capital Adequacy"):
        E[idx_sum_tbl].remove(tr)
keep_together(E[idx_sum_text - 1], E[idx_sum_text])
for tr in E[idx_sum_tbl].findall(w("tr"))[:-1]:
    keep_together(tr)

# ------------------------------------------------------------------ CAMELS section (before Recommendations)
xl = load_workbook(XLSX, data_only=True)
cm = xl["CAMELS"]
cv = {r: [cm[f"{c}{r}"].value for c in "BCDEF"] for r in range(4, 10)}
pct = lambda v: f"{v*100:.2f}%"

h1 = copy.deepcopy(tpl_h1)
for a in list(h1.attrib):
    if "paraId" in a or "textId" in a:
        del h1.attrib[a]
bs = h1.find(w("bookmarkStart")); bs.set(w("name"), new_bm); bs.set(w("id"), "9001")
h1.find(w("bookmarkEnd")).set(w("id"), "9001")
for lr in h1.iter(w("lastRenderedPageBreak")):
    lr.getparent().remove(lr)
set_text(h1, "CAMELS Rating System")
page_break_before(h1)

cam_intro = clone_para(tpl_body, "CAMELS is the supervisory rating system used by Bangladesh Bank and other bank regulators to judge a bank\u2019s overall soundness. It rates six components, namely Capital, Asset quality, Management, Earnings, Liquidity and Sensitivity to market risk, from 1 (strong) to 5 (unsatisfactory), and combines them into a composite rating. Official CAMELS ratings are confidential and are based on many years of detailed supervisory data, so a full rating may not be possible for an outside analyst. The assessment below is therefore indicative: it uses one public indicator for each component over 2021\u20132025, and the ratings are the group\u2019s own judgement.")

cam_rows = [
    ["Capital", f"Equity to total assets: {pct(cv[4][0])} \u2192 {pct(cv[4][4])}", "Thin and falling; equity grew more slowly than assets", "3 (Fair)"],
    ["Asset quality", f"NPL ratio: {pct(cv[5][0])} \u2192 {pct(cv[5][4])} (peak {pct(max(cv[5]))} in 2024)", "Improved sharply in 2025; below the industry average", "2 (Satisfactory)"],
    ["Management", f"Cost-to-income: {pct(cv[6][0])} \u2192 {pct(cv[6][4])}", "Overheads well controlled; 2024 provisioning shock", "2 (Satisfactory)"],
    ["Earnings", f"ROA: {pct(cv[7][0])} \u2192 {pct(cv[7][4])} (low {pct(min(cv[7]))} in 2024)", "Recovered in 2025 but well below 1%", "3 (Fair)"],
    ["Liquidity", f"Cash and govt securities to assets: {pct(cv[8][0])} \u2192 {pct(cv[8][4])}", "Large liquid buffer, but hot money ratio below 1.0", "2 (Satisfactory)"],
    ["Sensitivity to market risk", f"NIM between {pct(min(cv[9]))} and {pct(max(cv[9]))}; interest coverage 1.24", "Earnings swing with interest-rate changes", "3 (Fair)"],
    ["Composite", "Average of the six ratings: 2.5", "Satisfactory in A, M, L; weaker in C, E, S", "3 (Fair)"],
]
cam_tbl = copy.deepcopy(E[idx_sum_tbl])
trs = cam_tbl.findall(w("tr"))
CW = [1700, 2850, 2800, 2000]
for g, wd in zip(cam_tbl.find(w("tblGrid")).findall(w("gridCol")), CW):
    g.set(w("w"), str(wd))
for tr in trs:
    for tc, wd in zip(tr.findall(w("tc")), CW):
        tc.find(f"{w('tcPr')}/{w('tcW')}").set(w("w"), str(wd))
for tc, h in zip(trs[0].findall(w("tc")), ["Component", "Indicator (2021 \u2192 2025)", "Assessment", "Indicative rating"]):
    set_cell(tc, h, "left")
row_tpl = trs[1]
for tr in trs[1:]:
    cam_tbl.remove(tr)
for vals in cam_rows:
    tr = copy.deepcopy(row_tpl)
    for tc, v in zip(tr.findall(w("tc")), vals):
        set_cell(tc, v, "left")
    cam_tbl.append(tr)
for k in list(cam_tbl.iter(w("keepNext"))):
    k.getparent().remove(k)
for cp in cam_tbl.iter(w("p")):
    ppr = cp.find(w("pPr"))
    sp = ppr.find(w("spacing"))
    if sp is not None:
        sp.set(w("line"), "240"); sp.set(w("before"), "40"); sp.set(w("after"), "40")
    for r in cp.findall(w("r")):
        rpr = r.find(w("rPr"))
        if rpr is None:
            rpr = etree.Element(w("rPr")); r.insert(0, rpr)
        if rpr.find(w("rFonts")) is None:
            f = etree.Element(w("rFonts"))
            for k in ("ascii", "hAnsi", "cs"):
                f.set(w(k), "Times New Roman")
            rpr.insert(0, f)

# images
rels_path = os.path.join(DOC, "word", "_rels", "document.xml.rels")
rels = etree.parse(rels_path)
PR = "http://schemas.openxmlformats.org/package/2006/relationships"
for n, f in (("rIdCamels1", "camels_ratings.png"), ("rIdCamels2", "camels_indicators.png")):
    shutil.copy(os.path.join(CHARTS, f), os.path.join(DOC, "word", "media", f))
    el = etree.SubElement(rels.getroot(), f"{{{PR}}}Relationship")
    el.set("Id", n); el.set("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image")
    el.set("Target", f"media/{f}")
rels.write(rels_path, xml_declaration=True, encoding="UTF-8", standalone=True)


def image_para(rid, png, width_in, pid):
    from PIL import Image
    wpx, hpx = Image.open(os.path.join(CHARTS, png)).size
    cx = int(width_in * 914400); cy = int(cx * hpx / wpx)
    xml = f'''<w:p xmlns:w="{W}" xmlns:r="{R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:pPr><w:spacing w:before="120" w:after="120"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{pid}" name="{png}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="{pid}" name="{png}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'''
    return etree.fromstring(xml)


cam_after = clone_para(tpl_body, "The indicative composite of 2.5 lies on the border between \u2018Satisfactory\u2019 and \u2018Fair\u2019; on a conservative reading the bank is rated \u2018Fair\u2019. Its strengths are asset quality, management and liquidity. Its weaknesses are a thin and falling capital base, an ROA well below 1%, and earnings that swing with interest-rate changes. Five of the six indicators improved between 2024 and 2025, with only the net interest margin weakening, so the bank\u2019s CAMELS position was weakest in 2024 and is now recovering.")
spacer = clone_para(tpl_body, "")
insert_after(E[idx_sum_tbl], h1, cam_intro, cam_tbl, image_para("rIdCamels1", "camels_ratings.png", 5.2, 9101),
             image_para("rIdCamels2", "camels_indicators.png", 6.3, 9102), cam_after)
drop_empty_run_before(E[idx_rec_head])
page_break_before(E[idx_rec_head])

# ------------------------------------------------------------------ Recommendations
RECS = [
    ("Liquidity:", "Interbank borrowings should be matched more closely to short-term placements and reduced gradually, to bring the hot money ratio towards 1.0. The government securities buffer should be kept, but within limits, because bond values fall when interest rates rise."),
    ("Profitability:", "Rising deposit costs are squeezing net interest income. Low-cost current and savings deposits fell from 27.3% of total deposits in 2021 to 24.9% in 2025, so the bank should grow them through payroll, digital and branch channels. Loans should be priced fully at market-based lending rates, and fee income, which did not grow in 2025, should be developed."),
    ("Asset Quality:", "The fall in the NPL ratio from 5.33% to 3.77% should be protected through careful credit appraisal, early detection of stressed loans and active recovery. Another year like 2024 would erase most of the bank\u2019s profit."),
    ("Financial Risk:", "The equity multiplier rose to 18.37 and interest coverage fell to 1.24. The bank should rebuild equity by retaining more of its earnings and keeping cash dividends moderate until leverage falls, and should reduce its funding costs to strengthen interest coverage."),
    ("Efficiency:", "The bank has controlled its operating costs well; operating expenses fell from 22.5% to 17.7% of revenue. It should keep this discipline and focus on the cost of funds, which is now its main source of inefficiency."),
    ("Market Position:", "The share trades at half its book value. Clear communication with investors about asset quality and equity plans, together with a consistent dividend policy, could help narrow this gap."),
    ("CAMELS Rating:", "To move from an indicative \u2018Fair\u2019 to a \u2018Satisfactory\u2019 CAMELS rating, the bank should work on its three weakest components: build capital through retained earnings, lift ROA towards 1%, and reduce the sensitivity of its earnings to interest-rate changes by matching the repricing of its assets and liabilities."),
]
anchor = E[idx_rec_intro]
new_items = [label_item(tpl_item, l, t) for l, t in RECS]
for i in idx_rec_items:
    body.remove(E[i])
insert_after(anchor, *new_items)

# ------------------------------------------------------------------ Conclusion
CON = [
    "Dhaka Bank PLC\u2019s performance between 2021 and 2025 was uneven. Profitability declined until 2024, when an 80% rise in loan loss provisions cut profit after tax to Tk 1.25 billion, and then recovered strongly in 2025, with ROE of 11.09%, EPS of Tk 2.54 and an NPL ratio of 3.77%. Revenue per taka of assets improved throughout, and the bank kept its overheads under control.",
    "However, the recovery rests on lower provisions and high treasury yields rather than a stronger lending spread. Interest expense grew faster than interest income, interest coverage thinned to 1.24, and the equity multiplier rose to 18.37 as assets grew faster than equity. Liquidity moved from cash into government securities, while the bank continued to rely on interbank borrowing. The market values the bank at only half its book value.",
    "The indicative CAMELS assessment supports this picture: the bank is \u2018Fair\u2019 overall, satisfactory in asset quality, management and liquidity but weaker in capital, earnings and sensitivity to market risk. Overall, Dhaka Bank is a mid-sized, profitable bank whose earning power has recovered but whose risk has risen. If it rebuilds equity, protects its margin through cheaper funding and keeps asset quality under control, its CAMELS standing should improve, and the low share price leaves room for a re-rating.",
]
for i, t in zip(idx_con, CON):
    set_text(E[i], t)
drop_empty_run_before(E[idx_con_head])
page_break_before(E[idx_con_head])

# ------------------------------------------------------------------ References
for i in idx_ref_basel:
    body.remove(E[i])
drop_empty_run_before(E[idx_ref_head])
page_break_before(E[idx_ref_head])

# ------------------------------------------------------------------ Appendix
ap_intro = E[idx_app_intro]
ap_intro.remove(ap_intro.find(w("pPr")))
ap_intro.insert(0, copy.deepcopy(tpl_body.find(w("pPr"))))
set_text(ap_intro, "An Excel file (Dhaka_Bank_FIN464_Excel.xlsx) is included with this report. It contains the data used in the report, all ratios calculated as live formulas, the indicative CAMELS indicators, and the bank\u2019s solo balance sheets and profit and loss accounts, together with a chart for each ratio. The tables below are taken directly from the Data, Ratios and CAMELS sheets of that file.")

d = xl["Data"]; rs = xl["Ratios"]
dv = lambda r: [d[f"{c}{r}"].value for c in "BCDEF"]
mil = lambda v: f"{v/1e6:,.0f}"
A_MAP = {
    "Net income (profit after tax)": (4, mil), "Total assets": (5, mil), "Total liabilities": (6, mil),
    "Shareholders' equity": (7, mil), "Interest income": (8, mil), "Interest expense": (9, mil),
    "Non-interest income": (11, mil), "Operating expenses": (41, mil), "Total provisions": (42, mil),
    "of which: provision for loans": (17, mil), "Total deposits": (31, mil), "Total loans and advances": (25, mil),
    "Investments": (23, mil), "of which: government securities": (24, mil), "Cash and balances with banks": (22, mil),
    "of which: placements with other banks & FIs": (44, mil), "Money at call on short notice": (45, mil),
    "Borrowings from banks and FIs": (28, mil), "Addition to retained earnings (net income \u2212 cash dividend)": (29, mil),
    "Cash dividend declared": (18, mil), "Shares outstanding (million)": (21, mil),
    "Market price per share (Tk)": (19, lambda v: f"{v:.2f}"), "Full-time employees": (20, lambda v: f"{v:,.0f}"),
}
changes = []
for tr in E[idx_app_a_tbl].findall(w("tr"))[1:]:
    tcs = tr.findall(w("tc")); label = text(tcs[0]).replace("\u2019", "'")
    r, f = A_MAP[label]
    for tc, v in zip(tcs[1:], dv(r)):
        new = f(v)
        if text(tc) != new:
            changes.append(("A", label, text(tc), new))
        set_cell(tc, new)

ratio_vals = {}
for row in rs.iter_rows(min_row=4, max_row=33):
    if row[1].value:
        ratio_vals[row[1].value] = ([c.value for c in row[2:7]], row[2].number_format)
norm = lambda s: re.sub(r"[^a-z]", "", s.lower().split("(")[0])


def fmt_ratio(name, v, nf):
    if "Employee" in name:
        return f"Tk {v/1e6:.2f}m"
    if "%" in nf:
        return f"{v*100:.2f}%"
    if "\u09f3" in nf or "Per Share" in name:
        return f"Tk {v:.2f}"
    return f"{v:.2f}"


btbl = E[idx_app_b_tbl]
for tr in btbl.findall(w("tr"))[1:]:
    tcs = tr.findall(w("tc")); name = text(tcs[1])
    match = [k for k in ratio_vals if norm(k) == norm(name)]
    if not match:
        btbl.remove(tr); changes.append(("B", name, "row", "removed (not in Excel)")); continue
    vals, nf = ratio_vals[match[0]]
    for tc, v in zip(tcs[2:], vals):
        new = fmt_ratio(match[0], v, nf)
        if text(tc) != new:
            changes.append(("B", name, text(tc), new))
        set_cell(tc, new)

# replace old Appendix C (CAR disclosures) with CAMELS indicators
for i in range(idx_app_c_head, len(E)):
    if E[i].tag == w("sectPr"):
        break
    body.remove(E[i])
c_head = clone_para(tpl_h2, "Appendix C: Indicative CAMELS Indicators")
c_tbl = copy.deepcopy(E[idx_app_a_tbl])
trs = c_tbl.findall(w("tr"))
set_cell(trs[0].findall(w("tc"))[0], "Indicator")
tpl_row = trs[1]
for tr in trs[1:]:
    c_tbl.remove(tr)
for r, label in [(4, "C: Equity / total assets"), (5, "A: NPL ratio"), (6, "M: Cost-to-income ratio"),
                 (7, "E: Return on assets"), (8, "L: (Cash & dues + govt securities) / total assets"), (9, "S: Net interest margin")]:
    tr = copy.deepcopy(tpl_row); tcs = tr.findall(w("tc"))
    set_cell(tcs[0], label)
    for tc, v in zip(tcs[1:], cv[r]):
        set_cell(tc, pct(v))
    c_tbl.append(tr)
src_tpl = E[idx_app_a_tbl + 1]
c_src = clone_para(src_tpl, "Source: CAMELS sheet of the Excel file. NPL ratio from the Five Years\u2019 Financial Progress table in the 2025 Annual Report; other indicators calculated from the Data and Ratios sheets. Ratings in the CAMELS section are the group\u2019s indicative judgement, not Bangladesh Bank\u2019s official rating.")
sect = body.find(w("sectPr"))
for el in (copy.deepcopy(tpl_pagebreak), c_head, c_tbl, c_src):
    sect.addprevious(el)
page_break_before(E[idx_app_head])
drop_empty_run_before(E[idx_app_head])

# ------------------------------------------------------------------ two CAR phrases inside ratio analyses
for el in body.iter(w("p")):
    t = text(el)
    if t.endswith("retained profit is the cheapest source of new funds due to the small capital adequacy ratio."):
        replace_in(el, "due to the small capital adequacy ratio.", "due to the slow growth in its equity.")
    if t.endswith("it was not enough to avoid a decrease in the capital adequacy ratio."):
        replace_in(el, "to avoid a decrease in the capital adequacy ratio.", "to stop the rise in leverage.")

# ------------------------------------------------------------------ fix body text styled as headings
for el in body.iter(w("p")):
    st = el.find(f"{w('pPr')}/{w('pStyle')}")
    if st is not None and st.get(w("val")) in ("Heading2", "Heading3") and len(text(el)) > 120:
        ppr = el.find(w("pPr")); sect_in = ppr.find(w("sectPr"))
        el.remove(ppr); new = copy.deepcopy(tpl_body.find(w("pPr")))
        if sect_in is not None: new.append(sect_in)
        el.insert(0, new)

tree.write(XML, xml_declaration=True, encoding="UTF-8", standalone=True)
print("appendix cell changes vs Excel:", len(changes))
for c in changes:
    print("  ", c)
