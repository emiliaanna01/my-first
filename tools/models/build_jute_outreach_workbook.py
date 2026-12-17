"""Build the jute bag buyer outreach workbook (price calculator, buyer price sheet,
target list, pipeline tracker, sample log).

Usage: python3 tools/models/build_jute_outreach_workbook.py
Writes outreach/jute-bags-germany/price-sheet-and-tracker.xlsx
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parents[2] / "outreach/jute-bags-germany/price-sheet-and-tracker.xlsx"

HEAD = Font(bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="2F5D50")
INPUT_FILL = PatternFill("solid", fgColor="FFF2CC")
TITLE = Font(bold=True, size=14)
WRAP = Alignment(wrap_text=True, vertical="top")


def header(ws, row, labels, widths=None):
    for i, label in enumerate(labels, start=1):
        c = ws.cell(row=row, column=i, value=label)
        c.font, c.fill, c.alignment = HEAD, HEAD_FILL, WRAP
    if widths:
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w


wb = Workbook()

# ---------------------------------------------------------------- Read me
ws = wb.active
ws.title = "Read me"
ws.column_dimensions["A"].width = 110
lines = [
    ("Jute bags to Germany: price sheet and buyer tracker", TITLE),
    ("Built 15 Dec 2026 from the jute bag research. All prices are placeholders until you have written quotes.", None),
    ("", None),
    ("Tabs", Font(bold=True)),
    ("Price calc: your internal calculator. Change only the yellow cells (supplier cost, margin, exchange rate, freight).", None),
    ("Buyer price sheet: the price list you send to buyers. It updates from Price calc. Save it as PDF before sending.", None),
    ("Target list: German and EU buyers named in the research, with priority and how to reach them. Add contacts yourself.", None),
    ("Pipeline: one row per conversation. Record consent to email before sending any email (German law, see the kit).", None),
    ("Sample log: what you sent, to whom, when, and the feedback.", None),
    ("", None),
    ("Key assumptions (from the report's cost model)", Font(bold=True)),
    ("Tk 125 = US$1; US$1 = €0.89. Export overhead US$0.05 per bag (trucking to port, documents, inspection, bank, samples).", None),
    ("Ocean freight US$5,000 per 40ft high-cube (Aug 2026 quotes ranged US$3,850-6,850). Insurance 0.2% of 110% of FOB.", None),
    ("Bags per container = the smaller of 66 m3 / volume per bag and 26,000 kg / weight per bag, capped at 60,000.", None),
    ("Quantity tiers: +8% for 3,000-9,999 pcs, base price for 10,000-39,999, -4% for a full container (40,000+). These are suggestions.", None),
    ("Cash incentive: 10% of FOB for diversified jute products, 5% for hessian sacks (FY26-27, shipments to 30 Jun 2027).", None),
    ("CIF Hamburg covers sea freight and insurance only; the buyer pays German port, customs broker, trucking and import VAT.", None),
]
for i, (text, font) in enumerate(lines, start=1):
    c = ws.cell(row=i, column=1, value=text)
    c.alignment = WRAP
    if font:
        c.font = font

# ---------------------------------------------------------------- Price calc
pc = wb.create_sheet("Price calc")
pc["A1"] = "Internal price calculator (yellow cells are inputs)"
pc["A1"].font = TITLE
inputs = [
    ("Tk per US$", 125),
    ("€ per US$", 0.89),
    ("Export overhead per bag (US$)", 0.05),
    ("Ocean freight per 40ft HC (US$)", 5000),
    ("Insurance rate (of 110% FOB)", 0.002),
    ("Tier: 3,000-9,999 pcs adjustment", 0.08),
    ("Tier: full container 40,000+ adjustment", -0.04),
    ("Quote valid for (days)", 30),
]
for i, (label, val) in enumerate(inputs, start=3):
    pc.cell(row=i, column=1, value=label)
    c = pc.cell(row=i, column=2, value=val)
    c.fill = INPUT_FILL
    if isinstance(val, float) and val < 1:
        c.number_format = "0.0%" if "rate" in label.lower() or "adjust" in label.lower() else "0.00"
FX, EURUSD, OH, OCEAN, INS, T_SMALL, T_FCL = "$B$3", "$B$4", "$B$5", "$B$6", "$B$7", "$B$8", "$B$9"

cols = [
    "Product", "Specification", "Ex-factory cost (Tk)", "Target margin on FOB", "Weight per bag (kg)",
    "Volume per bag (m3)", "Cash incentive rate", "Bags per 40ft HC", "FOB base US$ (10,000-39,999)",
    "FOB US$ (3,000-9,999)", "FOB US$ (40,000+)", "Sea freight + insurance per bag (US$)",
    "CIF Hamburg US$ (40,000+)", "CIF Hamburg € (40,000+)", "Your margin per bag (US$, base)",
    "Incentive per bag (US$, base)", "Profit per full container (US$, incl. incentive)",
]
HR = 12
header(pc, HR, cols, [24, 40, 12, 11, 10, 10, 10, 11, 13, 13, 13, 14, 13, 13, 13, 12, 16])
products = [
    ("Plain shopper", "100% jute, ~300-340 g/m2, unlaminated, jute handles, ~42x33x19 cm", 88, 0.11, 0.27, 0.0015, 0.10),
    ("Laminated shopper", "100% jute, 340 g/m2, PP-coated inside, ~42x33x19 cm", 120, 0.12, 0.30, 0.0015, 0.10),
    ("Printed juco tote", "Jute/cotton blend, 1-colour screen print", 180, 0.15, 0.30, 0.0017, 0.10),
    ("Designer tote", "Jute with cotton/leather-look trims, lined, custom design", 470, 0.15, 0.45, 0.0040, 0.10),
    ("Coffee sack (food-grade)", "Hessian 60-70 kg sack, vegetable batching oil; needs mineral-oil test", 115, 0.12, 0.65, 0.0020, 0.05),
]
for r, (name, spec, cost, m, kg, cbm, inc) in enumerate(products, start=HR + 1):
    pc.cell(row=r, column=1, value=name)
    pc.cell(row=r, column=2, value=spec).alignment = WRAP
    for col, val in ((3, cost), (4, m), (5, kg), (6, cbm), (7, inc)):
        c = pc.cell(row=r, column=col, value=val)
        c.fill = INPUT_FILL
    pc.cell(row=r, column=4).number_format = "0%"
    pc.cell(row=r, column=7).number_format = "0%"
    pc.cell(row=r, column=8, value=f"=MIN(INT(66/F{r}),INT(26000/E{r}),60000)")
    pc.cell(row=r, column=9, value=f"=ROUND((C{r}/{FX}+{OH})/(1-D{r}),2)")
    pc.cell(row=r, column=10, value=f"=ROUND(I{r}*(1+{T_SMALL}),2)")
    pc.cell(row=r, column=11, value=f"=ROUND(I{r}*(1+{T_FCL}),2)")
    pc.cell(row=r, column=12, value=f"=ROUND({OCEAN}/H{r}+{INS}*1.1*K{r},3)")
    pc.cell(row=r, column=13, value=f"=ROUND(K{r}+L{r},2)")
    pc.cell(row=r, column=14, value=f"=ROUND(M{r}*{EURUSD},2)")
    pc.cell(row=r, column=15, value=f"=ROUND(I{r}-C{r}/{FX}-{OH},3)")
    pc.cell(row=r, column=16, value=f"=ROUND(G{r}*I{r},3)")
    pc.cell(row=r, column=17, value=f"=ROUND(H{r}*(K{r}-C{r}/{FX}-{OH}+G{r}*K{r}),0)")
    for col in (9, 10, 11, 13):
        pc.cell(row=r, column=col).number_format = "0.00"
    pc.cell(row=r, column=14).number_format = "0.00"
    pc.cell(row=r, column=17).number_format = "#,##0"
pc.cell(row=HR + 7, column=1, value=(
    "Check: with the default inputs the base FOB prices match the report "
    "(plain 0.85, laminated 1.15, juco 1.75, designer 4.48, sack 1.10 US$). "
    "Replace the yellow cost cells with written supplier quotes before quoting buyers."
)).alignment = WRAP
pc.merge_cells(start_row=HR + 7, start_column=1, end_row=HR + 7, end_column=12)
pc.row_dimensions[HR + 7].height = 32
pc.freeze_panes = pc.cell(row=HR + 1, column=2)

# ---------------------------------------------------------------- Buyer price sheet
bp = wb.create_sheet("Buyer price sheet")
bp["A1"] = "[Company name] – Jute bags from Bangladesh – indicative price list"
bp["A1"].font = TITLE
bp["A2"] = '="Prices in US$ per piece. Valid for "&\'Price calc\'!B10&" days from the date of issue. Issue date: [date]"'
bp["A3"] = "Final prices are confirmed in a written quotation after sample approval."
header(bp, 5, ["Model", "Specification", "MOQ (pcs)", "FOB Chattogram 3,000-9,999",
               "FOB Chattogram 10,000-39,999", "FOB Chattogram 40,000+ (full container)",
               "CIF Hamburg 40,000+ (US$)", "CIF Hamburg 40,000+ (€)", "Pieces per 40ft HC (approx.)"],
       [24, 48, 10, 14, 14, 16, 14, 14, 14])
for i in range(len(products)):
    r, src = 6 + i, HR + 1 + i
    bp.cell(row=r, column=1, value=f"='Price calc'!A{src}")
    bp.cell(row=r, column=2, value=f"='Price calc'!B{src}").alignment = WRAP
    bp.cell(row=r, column=3, value=3000).fill = INPUT_FILL
    for col, ref in ((4, "J"), (5, "I"), (6, "K"), (7, "M"), (8, "N"), (9, "H")):
        c = bp.cell(row=r, column=col, value=f"='Price calc'!{ref}{src}")
        c.number_format = "#,##0" if ref == "H" else "0.00"
terms = [
    "Terms",
    "Incoterms: FOB Chattogram or CIF Hamburg (Incoterms 2020). German port charges, customs clearance and import VAT are paid by the buyer.",
    "Payment: 30% deposit with order, 70% against copy of shipping documents, or irrevocable letter of credit.",
    "Lead time: production [X] weeks after sample approval and deposit; sea freight about [X] weeks to Hamburg.",
    "Origin: Bangladesh. Statement on origin (REX) on the commercial invoice for preferential EU import.",
    "Quality: pre-shipment inspection by [inspection company] at AQL 2.5; REACH test report from [lab] available.",
    "Printing: 1-colour screen print included in juco tote price; other print options on request.",
    "Freight in CIF prices is based on the sea freight rate of [date] and is confirmed when the order is placed.",
]
for i, t in enumerate(terms, start=13):
    c = bp.cell(row=i, column=1, value=t)
    if i == 13:
        c.font = Font(bold=True)
    bp.merge_cells(start_row=i, start_column=1, end_row=i, end_column=9)
    c.alignment = WRAP

# ---------------------------------------------------------------- Target list
tl = wb.create_sheet("Target list")
header(tl, 1, ["Priority", "Organisation", "Type", "Location", "Why they fit / what we know",
               "Best route in", "Source of the facts", "Contact name", "Role", "Contact channel",
               "Status", "Next step", "Notes"],
       [8, 26, 22, 16, 50, 30, 30, 18, 16, 18, 12, 24, 30])
targets = [
    ("A", "Halfar", "Promo bag brand-owner / maker", "Bielefeld, DE",
     "amfori BSCI member since 2009; GOTS-certified. Suppliers must sign Halfar's code of conduct; Halfar checks factories and funds BSCI audits in high-risk countries.",
     "Supplier portal or purchasing; PSI", "Halfar sustainability information (2019)"),
    ("A", "Westford Mill / Beechfield", "Promo bag brand-owner (EU stock)", "UK",
     "Sells India-made jute bags (e.g. WM425 laminated, W407 classic shopper) through German wholesalers such as Club Martin.",
     "LinkedIn (sourcing/product managers); PSI", "Club Martin listing; Beechfield product pages"),
    ("A", "midocean", "Promo brand-owner (EU stock)", "Verify",
     "Catalogue includes jute shoppers (e.g. MO6443); holds EU stock for decorators.",
     "LinkedIn; PSI", "midocean product page"),
    ("A-B", "PF Concept", "Promo brand-owner", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("A-B", "Giving Europe / Xindao", "Promo brand-owner", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("A-B", "Inspirion", "Promo brand-owner", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("A-B", "Jassz Bags", "Bag brand", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("A-B", "Bags2Go", "Bag brand", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("A-B", "Mister Bags", "Bag brand", "Verify", "Jute sourcing not checked in research.", "LinkedIn; PSI", "Named in research; not verified"),
    ("B", "Wilhelm G. Clasen GmbH & Co. KG", "Jute importer / trader", "Burchardstrasse 17, Hamburg",
     "Long-established jute trader; publishes monthly Bangladesh/India jute market reports. Sacks and hessian; coffee sacks in year 2.",
     "Phone first, then email with consent", "WGC jute market report Nov 2025"),
    ("B", "Intertrop", "German jute firm, Bangladeshi co-founder", "Germany",
     "Sells jute-leaf tea made with BJMC; possible partner or introducer rather than a bag buyer.",
     "LinkedIn; phone", "Prothom Alo"),
    ("C", "GEPA", "Fair-trade importer", "Germany",
     "Carries Prokritee (Bangladesh) products. Requires WFTO Guaranteed Fair Trade suppliers.",
     "Only with a WFTO-member maker", "Weltladen / WFTO"),
    ("C", "El Puente", "Fair-trade importer", "Germany",
     "Carries Prokritee (Bangladesh) products. Requires WFTO Guaranteed Fair Trade suppliers.",
     "Only with a WFTO-member maker", "Weltladen / WFTO"),
    ("C", "Club Martin", "B2B textile wholesaler", "Germany",
     "Resells brand-owners' stock (e.g. Westford Mill WM425 at €1.62 for 500+). Use as a price benchmark.",
     "Not a first customer", "Club Martin listing, 15 Dec 2026"),
    ("C", "Werbezeichen", "Promo shop", "Munich, DE",
     "19+ jute products from €0.60 (pouch) to €4.39 (laminated). Buys from brand-owners; price benchmark.",
     "Not a first customer", "werbezeichen.de, 15 Dec 2026"),
    ("List", "PSI 2027 exhibitor list (bag suppliers)", "Source list", "Cologne, 12-14 Jan 2027",
     "Every visitor is in the promo trade; bag brand-owners exhibit. Pull names from the exhibitor search.",
     "PSI website", "psi-messe.com"),
    ("List", "Ambiente 2027 exhibitors (bags, gifts)", "Source list", "Frankfurt, 29 Jan-2 Feb 2027",
     "Retail and gift totes; designer totes.", "Messe Frankfurt exhibitor search", "ambiente.messefrankfurt.com"),
    ("Year 2", "German specialty coffee roasters", "Category", "Germany (about 1,000+)",
     "Hessian sacks and jute pouches in hundreds to a few thousand. Needs a weaving-mill partner and mineral-oil test reports.",
     "Later", "Report estimate"),
]
for r, row in enumerate(targets, start=2):
    for c, v in enumerate(row, start=1):
        tl.cell(row=r, column=c, value=v).alignment = WRAP
tl.freeze_panes = "C2"

# ---------------------------------------------------------------- Pipeline
pp = wb.create_sheet("Pipeline")
stages = ["1 Identified", "2 Contacted", "3 Conversation", "4 Samples sent", "5 Quote sent",
          "6 Negotiating", "7 Order won", "8 Lost", "9 Nurture"]
header(pp, 1, ["Organisation", "Contact name", "Role", "Channel (portal/LinkedIn/phone/fair)",
               "Consent to email? (date, how)", "Stage", "First contact date", "Last contact date",
               "Next action", "Next action date", "Models of interest", "Annual volume (pcs)",
               "Target price", "Certificates required", "Quote no.", "Quote value (US$ FOB)", "Notes"],
       [24, 18, 16, 16, 22, 15, 12, 12, 24, 12, 18, 12, 11, 18, 10, 12, 30])
dv = DataValidation(type="list", formula1='"' + ",".join(stages) + '"', allow_blank=True)
pp.add_data_validation(dv)
dv.add("F2:F500")
pp.freeze_panes = "B2"
pp["S1"] = "Stage guide"
pp["S1"].font = Font(bold=True)
for i, s in enumerate(stages, start=2):
    pp.cell(row=i, column=19, value=s)
pp["S12"] = "Day-90 targets"
pp["S12"].font = Font(bold=True)
pp["S13"] = "Conversations (stage 3+)"
pp["T13"] = '=COUNTIF(F2:F500,"3*")+COUNTIF(F2:F500,"4*")+COUNTIF(F2:F500,"5*")+COUNTIF(F2:F500,"6*")+COUNTIF(F2:F500,"7*")'
pp["U13"] = 30
pp["S14"] = "Samples sent (stage 4+)"
pp["T14"] = '=COUNTIF(F2:F500,"4*")+COUNTIF(F2:F500,"5*")+COUNTIF(F2:F500,"6*")+COUNTIF(F2:F500,"7*")'
pp["U14"] = 10
pp["S15"] = "Quotes sent (stage 5+)"
pp["T15"] = '=COUNTIF(F2:F500,"5*")+COUNTIF(F2:F500,"6*")+COUNTIF(F2:F500,"7*")'
pp["U15"] = 3
pp["S16"] = "Orders won (US$ FOB)"
pp["T16"] = '=SUMIF(F2:F500,"7*",P2:P500)'
pp["U16"] = "Month 6: ≥ €8,000 FOB"
pp.column_dimensions["S"].width = 24
pp.column_dimensions["T"].width = 10
pp.column_dimensions["U"].width = 20

# ---------------------------------------------------------------- Sample log
sl = wb.create_sheet("Sample log")
header(sl, 1, ["Date sent", "Organisation", "Contact", "Models sent", "Courier", "Tracking no.",
               "Cost (Tk)", "Delivered on", "Follow-up date", "Feedback", "Result"],
       [12, 24, 18, 26, 12, 16, 10, 12, 12, 40, 14])
sl.freeze_panes = "A2"

OUT.parent.mkdir(parents=True, exist_ok=True)
wb.save(OUT)
print("saved", OUT)
