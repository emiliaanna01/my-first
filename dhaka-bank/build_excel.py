"""Build Dhaka_Bank_FIN464_Excel.xlsx (same layout as the sample workbook).

Usage: python build_excel.py <screenshots_dir> <output.xlsx>
Screenshots are PNG renders of the annual-report pages named BS<year>.png,
PL<year>.png and CAR<year>.png.
"""
import os
import sys

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

SHOTS, OUT = sys.argv[1], sys.argv[2]
YEARS = [2021, 2022, 2023, 2024, 2025]
YC = ["B", "C", "D", "E", "F"]          # year columns on Data / CAR
RC = ["C", "D", "E", "F", "G"]          # year columns on Ratios
FONT = "Times New Roman"

BLUE = Font(name=FONT, size=11, color="0000FF")
BLACK = Font(name=FONT, size=11, color="000000")
GREEN = Font(name=FONT, size=11, color="008000")
BOLD = Font(name=FONT, size=11, bold=True)
TITLE = Font(name=FONT, size=14, bold=True, color="1F3864")
HDR_FONT = Font(name=FONT, size=11, bold=True, color="FFFFFF")
HDR_FILL = PatternFill("solid", fgColor="1F5FBF")
GRP_FILL = PatternFill("solid", fgColor="DCE6F5")
SEC_FILL = PatternFill("solid", fgColor="F2F2F2")
CHK_FILL = PatternFill("solid", fgColor="E2EFDA")
THIN = Side(style="thin", color="BFBFBF")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")

BDT = '#,##0;(#,##0);"-"'
PCT = '0.00%;(0.00%);"-"'
X2 = '0.00"x";(0.00"x");"-"'
TK = '"৳"0.00;("৳"0.00);"-"'
CR = '#,##0.00;(#,##0.00);"-"'

AR = {
    2021: "https://dhakabank.com.bd/wp-content/uploads/2022/06/DBL-Annual-Report-2021_Final.pdf",
    2022: "https://dhakabank.com.bd/wp-content/uploads/2023/05/Dhaka-Bank-Limited_Annual-Report_2022.pdf",
    2023: "https://dhakabank.com.bd/wp-content/uploads/2024/06/Dhaka-Bank-Annual-Report-2023.pdf",
    2024: "https://dhakabank.com.bd/wp-content/uploads/2025/07/Dhaka-Bank-Annual-Report-2024-v2.pdf",
    2025: "https://dhakabank.com.bd/wp-content/uploads/2026/06/Dhaka-Bank-Annual-Report-2025.pdf",
}
BASEL = {
    2021: "https://dhakabank.com.bd/wp-content/uploads/2022/04/Disclosure-on-Risk-Based-Capital-Adequacy-Basel-III_2021.pdf",
    2022: "https://dhakabank.com.bd/wp-content/uploads/2023/05/Disclosure-on-Risk-Based-Capital-Basel-III-for-the-year-ended-December-2022-Updated.pdf",
    2023: "https://dhakabank.com.bd/wp-content/uploads/2024/05/DISCLOSURES-ON-RISK-BASED-CAPITAL-ADEQUACY-BASEL-III-FOR-THE-YEAR-ENDED-DEC-2023-v2.pdf",
    2024: "https://dhakabank.com.bd/wp-content/uploads/2025/07/DISCLOSURES-ON-RISK-BASED-CAPITAL-ADEQUACY-BASEL-III-FOR-THE-YEAR-ENDE.pdf",
    2025: "https://dhakabank.com.bd/wp-content/uploads/2026/05/Disclosures-on-Risk-Based-Capital-Adequacy-Basel-III-for-the-year-2025.pdf",
}
PAGES = {  # PDF page numbers in each year's Annual Report (solo statements)
    2021: (145, 147, 304), 2022: (202, 204, 348), 2023: (245, 247, 387),
    2024: (317, 319, 466), 2025: (312, 314, 458),
}

wb = Workbook()


def title(ws, text, sub=None):
    ws["A1"] = text
    ws["A1"].font = TITLE
    if sub:
        ws["A2"] = sub
        ws["A2"].font = Font(name=FONT, size=10, italic=True, color="595959")


def header(ws, row, cells):
    for col, val in cells:
        c = ws[f"{col}{row}"]
        c.value = val
        c.font = HDR_FONT
        c.fill = HDR_FILL
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = BOX


# ---------------------------------------------------------------- Data sheet
ws = wb.active
ws.title = "Data"
title(ws, "Dhaka Bank PLC — Financial Data (Bank Solo, BDT)",
      "Blue = figure typed from the audited Annual Report · Black = formula · "
      "Source column cites the statement line. All amounts in Taka unless stated.")
header(ws, 3, [("A", "Particulars")] + [(c, str(y)) for c, y in zip(YC, YEARS)]
       + [("G", "Source / Note")])

# (row, label, values-or-formula-template, format, source)
# A formula template uses {c} for the year column.
DATA = [
    (4, "Net Income", [2055727658, 1659842961, 1731648640, 1250919229, 2687777122], BDT,
     "P&L: Net Profit after Taxation"),
    (5, "Total Assets", [335351203372, 346556213151, 378639199155, 431459062275, 445206064429], BDT,
     "Balance Sheet: Total Assets"),
    (6, "Total Liabilities", [315109355297, 325783508342, 356852908676, 409420895312, 420975874641], BDT,
     "Balance Sheet: Total Liabilities"),
    (7, "Equity Capital", [20241848075, 20772704809, 21786290479, 22038166963, 24230189788], BDT,
     "Balance Sheet: Total Shareholders' Equity"),
    (8, "Interest Income", [14913888936, 16210256283, 21156171842, 27820122395, 31114793942], BDT,
     "P&L Note 22: Interest income/profit on investments. 2023 = restated figure from AR 2024 "
     "(originally 21,511,974,195)"),
    (9, "Interest Expense", [10394221944, 12801155909, 14445489297, 20603872077, 25202416822], BDT,
     "P&L Note 23: Interest/profit paid on deposits & borrowings. 2023 = restated figure from AR 2024 "
     "(originally 14,801,291,650)"),
    (10, "Net Interest Income", "={c}8-{c}9", BDT, "Formula: Interest Income − Interest Expense"),
    (11, "Non Interest Income", "={c}38+{c}39+{c}40", BDT,
     "Formula: Investment income + Commission/exchange/brokerage + Other operating income"),
    (12, "Non Interest Expense including Provisions", "={c}41+{c}42", BDT,
     "Formula: Total operating expenses + Total provisions (so NOI = reported PBT)"),
    (13, "Net Non Interest Income", "={c}11-{c}12", BDT, "Formula"),
    (14, "Total Operating Revenue", "={c}8+{c}11", BDT, "Formula: Interest Income + Non Interest Income"),
    (15, "Total Operating Expense", "={c}9+{c}12", BDT, "Formula: Interest Expense + Non Interest Expense"),
    (16, "Net Operating Income / Net Profit Before Tax", "={c}14-{c}15", BDT,
     "Formula: equals reported Profit Before Tax (see check row 54)"),
    (17, "Provision For Loan Loss (PLL)", [2022909960, 3174074774, 3827009782, 6885319959, 5505830802], BDT,
     "P&L Note 37: Provision against loans and advances"),
    (18, "Common Stock Dividend (Cash)", "={c}48*{c}46", BDT,
     "Formula: Cash dividend % declared for the year × Paid-up capital"),
    (19, "Market Price Per Share", [14.00, 13.20, 12.50, 10.90, 11.30], TK,
     "AR 2025 'Five Years' Financial Progress' (year-end DSE price), p.64"),
    (20, "No. Of Full Time Employees", [2012, 1975, 1989, 1979, 2145], "#,##0",
     "AR 2025 'Five Years' Financial Progress', p.64"),
    (21, "No. of Common Stocks Outstanding", "={c}46/{c}47", "#,##0",
     "Formula: Paid-up capital ÷ face value ৳10"),
    (22, "Cash & Dues from Other Depository Institutions", "={c}43+{c}44", BDT,
     "Formula: Cash (in hand + Bangladesh Bank) + Balance with other banks & FIs"),
    (23, "Investments in Securities", [49124077080, 53369835960, 50886481131, 99337607035, 116969197099], BDT,
     "Balance Sheet Note 6: Investments"),
    (24, "Liquid Portion of Securities", [38596716627, 44012496595, 42660199827, 91677063427, 108454322401], BDT,
     "Balance Sheet Note 6.1: Government securities"),
    (25, "Total Loans", [215458643693, 239685748429, 256187206406, 268985049741, 276121395585], BDT,
     "Balance Sheet Note 7: Loans, advances and lease/investments"),
    (26, "Miscellaneous Assets", [14114146537, 16156425152, 20610223185, 26830848557, 16851741339], BDT,
     "Balance Sheet Note 10: Other assets"),
    (27, "Money Market Assets", "={c}45+{c}44", BDT,
     "Formula: Money at call on short notice + Balance with other banks & FIs"),
    (28, "Money Market Liabilities", [44565190826, 35385087024, 23473817095, 50164399998, 33074335223], BDT,
     "Balance Sheet Note 12: Borrowings from other banks, FIs and agents"),
    (29, "Retained Earnings", [1631778599, 1725490083, 1587997681, 1591305480, 2549011496], BDT,
     "Balance Sheet Note 19: Surplus in profit and loss account"),
    (30, "Book Value Per Share", "={c}7/{c}21", TK, "Formula: Equity ÷ Shares outstanding"),
    (31, "Total Deposits", [230417348446, 243427305558, 282079254245, 299530946326, 338844369587], BDT,
     "Balance Sheet Note 13: Deposits and other accounts"),
    # ---- supporting inputs
    (38, "Investment Income", [3445847615, 3885346738, 4183532794, 5940867686, 8928889975], BDT,
     "P&L Note 24"),
    (39, "Commission, Exchange and Brokerage", [3335726780, 5949131021, 3364721089, 4441054268, 4361559466], BDT,
     "P&L Note 25"),
    (40, "Other Operating Income", [257236937, 227974940, 266672105, 433040168, 478964685], BDT,
     "P&L Note 26"),
    (41, "Total Operating Expenses", [4930616274, 6576205416, 6374063695, 7425540848, 7927889121], BDT,
     "P&L: Total operating expenses (b)"),
    (42, "Total Provisions", [2513732358, 2999892777, 4033135882, 7155300950, 5740193940], BDT,
     "P&L: Total provision (d) — loans + investments + other"),
    (43, "Cash (in hand + Bangladesh Bank)", [19838425649, 13420667807, 14268528349, 18524141335, 18183594511], BDT,
     "Balance Sheet Note 3: Cash"),
    (44, "Balance with Other Banks & Financial Institutions", [22211041163, 14702011051, 27691837152, 5421938359, 8904949743], BDT,
     "Balance Sheet Note 4"),
    (45, "Money at Call on Short Notice", [5650000000, 280000000, 400000000, 3900000000, 0], BDT,
     "Balance Sheet Note 5"),
    (46, "Paid-up Capital", [9496247530, 9496247530, 10066022382, 10066022382, 10569323490], BDT,
     "Balance Sheet Note 16.2"),
    (47, "Face Value Per Share", [10, 10, 10, 10, 10], TK, "Fixed at ৳10 per share"),
    (48, "Cash Dividend Declared (% of face value)", [0.12, 0.06, 0.10, 0.05, 0.10], "0%",
     "Directors' Report / 5-yr summary: dividend recommended for the year"),
    (49, "Stock Dividend Declared (% of face value)", [0, 0.06, 0, 0.05, 0], '0%;-0%;"-"',
     "For information only: stock dividends add shares, not cash"),
    (50, "Reported Profit Before Tax", [4114129692, 3895454880, 4118408955, 3450370642, 6013708184], BDT,
     "P&L: Total Profit before taxes (c−d). Used for the check in row 54"),
    (51, "Reported EPS (bank's own, restated for bonus shares)", [2.16, 1.75, 1.72, 1.18, 2.54], TK,
     "P&L Note 40 in each year's AR. Our EPS uses year-end shares, like the sample"),
]

ws["A36"] = "Supporting Inputs (feed the formula rows above)"
ws["A36"].font = BOLD
for col in "ABCDEFG":
    ws[f"{col}36"].fill = SEC_FILL
header(ws, 37, [("A", "Particulars")] + [(c, str(y)) for c, y in zip(YC, YEARS)]
       + [("G", "Source / Note")])

for row, label, vals, fmt, src in DATA:
    ws[f"A{row}"] = label
    ws[f"A{row}"].font = BLACK
    ws[f"A{row}"].border = BOX
    for i, c in enumerate(YC):
        cell = ws[f"{c}{row}"]
        if isinstance(vals, str):
            cell.value = vals.format(c=c)
            cell.font = BLACK
        else:
            cell.value = vals[i]
            cell.font = BLUE
        cell.number_format = fmt
        cell.border = BOX
    ws[f"G{row}"] = src
    ws[f"G{row}"].font = Font(name=FONT, size=9, color="595959")
    ws[f"G{row}"].border = BOX

ws["A53"] = "Checks (all should be 0)"
ws["A53"].font = BOLD
for col in "ABCDEFG":
    ws[f"{col}53"].fill = CHK_FILL
checks = [
    (54, "Net Operating Income − Reported PBT", "={c}16-{c}50", "Within ৳1 = rounding in the published statements"),
    (55, "Total Assets − Liabilities − Equity", "={c}5-{c}6-{c}7", "Balance sheet balances"),
]
for row, label, f, note in checks:
    ws[f"A{row}"] = label
    ws[f"A{row}"].font = BLACK
    for c in YC:
        ws[f"{c}{row}"] = f.format(c=c)
        ws[f"{c}{row}"].number_format = BDT
        ws[f"{c}{row}"].font = BLACK
    ws[f"G{row}"] = note
    ws[f"G{row}"].font = Font(name=FONT, size=9, color="595959")

ws.column_dimensions["A"].width = 46
for c in YC:
    ws.column_dimensions[c].width = 19
ws.column_dimensions["G"].width = 70
ws.freeze_panes = "B4"

# ------------------------------------------------------------- Ratios sheet
rs = wb.create_sheet("Ratios")
title(rs, "Dhaka Bank PLC — Ratio Analysis 2021–2025 (Bank Solo)",
      "All ratios are live formulas on the Data and CAR sheets. Green = link to another sheet.")
header(rs, 3, [("A", "Category"), ("B", "Ratio")] + [(c, str(y)) for c, y in zip(RC, YEARS)]
       + [("H", "Formula"), ("I", "Better if"), ("J", "Change 2021→2025"), ("K", "Verdict")])

# (label, formula builder (data col, ratio col) -> str, fmt, formula text, better-if)
RATIOS = [
    ("Liquidity Ratios", [
        ("Cash Position Indicator", lambda d, r: f"=Data!{d}22/Data!{d}5", PCT,
         "Cash & dues from banks ÷ Total assets", "Higher"),
        ("Liquid Securities Indicator", lambda d, r: f"=Data!{d}24/Data!{d}5", PCT,
         "Government securities ÷ Total assets", "Higher"),
        ("Capacity Ratio", lambda d, r: f"=Data!{d}25/Data!{d}5", PCT,
         "Total loans ÷ Total assets", "Lower"),
        ("Hot Money Ratio", lambda d, r: f"=Data!{d}27/Data!{d}28", X2,
         "Money market assets ÷ Money market liabilities", "Higher"),
    ]),
    ("Profitability Ratios", [
        ("Return on Equity (ROE)", lambda d, r: f"=Data!{d}4/Data!{d}7", PCT,
         "Net income ÷ Equity", "Higher"),
        ("Return on Assets (ROA)", lambda d, r: f"=Data!{d}4/Data!{d}5", PCT,
         "Net income ÷ Total assets", "Higher"),
        ("Net Interest Margin (NIM)", lambda d, r: f"=Data!{d}10/Data!{d}5", PCT,
         "(Interest income − Interest expense) ÷ Total assets", "Higher"),
        ("Net Non Interest Margin (NNIM)", lambda d, r: f"=Data!{d}13/Data!{d}5", PCT,
         "(Non-interest income − Non-interest expense) ÷ Total assets", "Higher"),
        ("Net Operating Margin", lambda d, r: f"=Data!{d}16/Data!{d}5", PCT,
         "Net operating income ÷ Total assets", "Higher"),
        ("Earnings Per Share (EPS)", lambda d, r: f"=Data!{d}4/Data!{d}21", TK,
         "Net income ÷ Shares outstanding", "Higher"),
        ("Dividend Per Share (DPS)", lambda d, r: f"=Data!{d}18/Data!{d}21", TK,
         "Cash dividend ÷ Shares outstanding", "Higher"),
        ("Retained Earnings Per Share (REPS)", lambda d, r: f"={r}13-{r}14", TK,
         "EPS − DPS", "Higher"),
        ("Dividend Payout Ratio", lambda d, r: f"={r}14/{r}13", PCT,
         "DPS ÷ EPS", "Context"),
        ("Retention Rate", lambda d, r: f"=1-{r}16", PCT,
         "1 − Payout ratio", "Context"),
        ("Dividend Yield Ratio", lambda d, r: f"={r}14/Data!{d}19", PCT,
         "DPS ÷ Market price per share", "Higher"),
        ("Net Profit Margin", lambda d, r: f"=Data!{d}4/Data!{d}14", PCT,
         "Net income ÷ Total operating revenue", "Higher"),
    ]),
    ("Financial Risk Ratios", [
        ("Leverage Ratio", lambda d, r: f"=Data!{d}6/Data!{d}5", PCT,
         "Total liabilities ÷ Total assets", "Lower"),
        ("Equity Multiplier", lambda d, r: f"=Data!{d}5/Data!{d}7", X2,
         "Total assets ÷ Equity", "Lower"),
        ("Interest Coverage Ratio", lambda d, r: f"=(Data!{d}16+Data!{d}9)/Data!{d}9", X2,
         "(Net operating income + Interest expense) ÷ Interest expense", "Higher"),
        ("Internal Capital Growth Rate (ICGR)", lambda d, r: f"=Data!{d}29/Data!{d}7", PCT,
         "Retained earnings ÷ Equity", "Higher"),
    ]),
    ("Efficiency Ratios", [
        ("Asset Utilization Ratio", lambda d, r: f"=Data!{d}14/Data!{d}5", PCT,
         "Total operating revenue ÷ Total assets", "Higher"),
        ("Expense Control Efficiency Ratio", lambda d, r: f"=Data!{d}16/Data!{d}14", PCT,
         "Net operating income ÷ Total operating revenue", "Higher"),
        ("Operating Efficiency Ratio", lambda d, r: f"=Data!{d}15/Data!{d}14", PCT,
         "Total operating expense ÷ Total operating revenue", "Lower"),
        ("Tax Management Efficiency Ratio", lambda d, r: f"=Data!{d}4/Data!{d}16", PCT,
         "Net income ÷ Net profit before tax", "Higher"),
        ("Employee Productivity Ratio", lambda d, r: f"=Data!{d}16/Data!{d}20", BDT,
         "Net operating income ÷ No. of employees (৳ per employee)", "Higher"),
    ]),
    ("Market Ratios", [
        ("Price-to-Earnings Ratio", lambda d, r: f"=Data!{d}19/{r}13", X2,
         "Market price per share ÷ EPS", "Higher"),
        ("Market-to-Book Ratio", lambda d, r: f"=Data!{d}19/Data!{d}30", X2,
         "Market price per share ÷ Book value per share", "Higher"),
    ]),
    ("Capital Adequacy", [
        ("Total Capital to RWA (CRAR)", lambda d, r: f"=CAR!{d}12", PCT,
         "Total regulatory capital ÷ Risk-weighted assets", "Higher"),
        ("Tier-1 Capital to RWA", lambda d, r: f"=CAR!{d}10", PCT,
         "Tier-1 capital (CET-1 + AT-1) ÷ RWA", "Higher"),
        ("Tier-2 Capital to RWA", lambda d, r: f"=CAR!{d}11", PCT,
         "Tier-2 capital ÷ RWA", "Context"),
    ]),
]

row = 4
ratio_rows = {}
for group, items in RATIOS:
    start = row
    for label, fn, fmt, ftext, better in items:
        rs[f"B{row}"] = label
        rs[f"B{row}"].font = BLACK
        for d, r in zip(YC, RC):
            cell = rs[f"{r}{row}"]
            cell.value = fn(d, r)
            cell.number_format = fmt
            cell.font = GREEN if ("Data!" in cell.value or "CAR!" in cell.value) and \
                not any(x in cell.value for x in ("+", "-", "/")) else BLACK
            cell.alignment = Alignment(horizontal="center")
        rs[f"H{row}"] = ftext
        rs[f"H{row}"].font = Font(name=FONT, size=9, color="595959")
        rs[f"I{row}"] = better
        rs[f"I{row}"].font = BLUE
        rs[f"I{row}"].alignment = Alignment(horizontal="center")
        rs[f"J{row}"] = f"=G{row}-C{row}"
        rs[f"J{row}"].number_format = fmt
        rs[f"J{row}"].font = BLACK
        rs[f"J{row}"].alignment = Alignment(horizontal="center")
        rs[f"K{row}"] = (f'=IF(I{row}="Context","Depends on view",'
                         f'IF((G{row}>C{row})=(I{row}="Higher"),"Improving","Deteriorating"))')
        rs[f"K{row}"].font = BLACK
        for col in "BCDEFGHIJK":
            rs[f"{col}{row}"].border = BOX
        ratio_rows[label] = (row, fmt)
        row += 1
    rs.merge_cells(f"A{start}:A{row - 1}")
    a = rs[f"A{start}"]
    a.value = group
    a.font = BOLD
    a.fill = GRP_FILL
    a.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for r_ in range(start, row):
        rs[f"A{r_}"].border = BOX

rs[f"A{row + 1}"] = ("'Better if' is the direction that counts as an improvement (blue = our judgement). "
                     "'Context': payout/retention and Tier-2 have no single good direction. "
                     "The verdict compares 2021 with 2025 only; see Analysis Notes for the path in between.")
rs[f"A{row + 1}"].font = Font(name=FONT, size=9, italic=True, color="595959")
rs.column_dimensions["A"].width = 16
rs.column_dimensions["B"].width = 36
for c in RC:
    rs.column_dimensions[c].width = 13
rs.column_dimensions["H"].width = 50
rs.column_dimensions["I"].width = 10
rs.column_dimensions["J"].width = 15
rs.column_dimensions["K"].width = 16
rs.freeze_panes = "C4"

# ---------------------------------------------------------------- CAR sheet
cs = wb.create_sheet("CAR")
title(cs, "Dhaka Bank PLC — Capital Adequacy (Basel III, Bank Solo, BDT crore)",
      "Amounts from 'Disclosures on Risk Based Capital (Basel III)', section 3.2 Quantitative Disclosure, "
      "Solo column. Ratios are formulas; reported ratios are kept to check them.")
header(cs, 3, [("A", "Particulars (৳ crore)")] + [(c, str(y)) for c, y in zip(YC, YEARS)]
       + [("G", "Source / Note")])
CAR = [
    (4, "Common Equity Tier-1 (CET-1) Capital", [1943.26, 1997.46, 2106.42, 2085.50, 2293.35], CR,
     "Tier-1 Capital/Core Capital"),
    (5, "Additional Tier-1 Capital (AT-1)", [0, 142.00, 200.00, 200.00, 200.00], CR,
     "Perpetual bond counted as AT-1 (none in 2021)"),
    (6, "Total Tier-1 Capital", "={c}4+{c}5", CR, "Formula"),
    (7, "Tier-2 Capital", [1190.18, 1036.98, 1193.41, 1265.20, 1393.56], CR,
     "Total Tier-2 Capital. 2024: AR p.466 prints 2,285.50 (typo); 1,265.20 is from the "
     "Basel III 2024 capital-structure table and reconciles to 4.78%"),
    (8, "Total Regulatory Capital", "={c}6+{c}7", CR, "Formula"),
    (9, "Total Risk-Weighted Assets (RWA)", [21389.86, 22490.67, 23274.96, 26486.11, 29023.74], CR,
     "Credit + Market + Operational risk RWA"),
    (10, "Tier-1 Capital to RWA", "={c}6/{c}9", PCT, "Formula"),
    (11, "Tier-2 Capital to RWA", "={c}7/{c}9", PCT, "Formula"),
    (12, "Total Capital to RWA (CRAR)", "={c}8/{c}9", PCT, "Formula"),
    (13, "Minimum CRAR incl. Conservation Buffer", [0.125] * 5, PCT,
     "Bangladesh Bank: 10% minimum + 2.5% capital conservation buffer"),
    (14, "Surplus over Requirement (percentage points)", "={c}12-{c}13", PCT, "Formula"),
    (15, "Minimum Capital Required (10% of RWA)", [2138.99, 2249.07, 2327.50, 2648.61, 2902.37], CR,
     "As reported"),
    (17, "Reported Tier-1 Capital to RWA", [0.0909, 0.0951, 0.0991, 0.0863, 0.0859], PCT, "As reported"),
    (18, "Reported Tier-2 Capital to RWA", [0.0556, 0.0461, 0.0513, 0.0478, 0.0480], PCT, "As reported"),
    (19, "Reported CRAR", [0.1465, 0.1412, 0.1504, 0.1341, 0.1339], PCT, "As reported"),
    (20, "Check: Calculated CRAR − Reported (should be ≈0)", "={c}12-{c}19", '0.00%;-0.00%;"-"',
     "Differences under 0.01% are rounding"),
]
for r_, label, vals, fmt, src in CAR:
    cs[f"A{r_}"] = label
    cs[f"A{r_}"].font = BOLD if r_ in (12,) else BLACK
    cs[f"A{r_}"].border = BOX
    for i, c in enumerate(YC):
        cell = cs[f"{c}{r_}"]
        if isinstance(vals, str):
            cell.value = vals.format(c=c)
            cell.font = BLACK
        else:
            cell.value = vals[i]
            cell.font = BLUE
        cell.number_format = fmt
        cell.border = BOX
    cs[f"G{r_}"] = src
    cs[f"G{r_}"].font = Font(name=FONT, size=9, color="595959")
    cs[f"G{r_}"].border = BOX
for c in YC:
    cs[f"{c}20"].fill = CHK_FILL
for i, (c, y) in enumerate(zip(YC, YEARS)):
    cs[f"{c}3"].comment = Comment(f"Source: Annual Report {y}, PDF p.{PAGES[y][2]}; "
                                  f"Basel III disclosure {y}: {BASEL[y]}", "Source")
cs.column_dimensions["A"].width = 46
for c in YC:
    cs.column_dimensions[c].width = 14
cs.column_dimensions["G"].width = 70


# ------------------------------------------------------- screenshot sheets
def picture_sheet(name, prefix, page_idx, caption):
    sh = wb.create_sheet(name)
    title(sh, f"Dhaka Bank PLC — {caption} (Bank Solo)",
          "Page images from the audited Annual Reports. Source PDFs are listed on the Sources & Notes sheet.")
    col = 1
    for y in YEARS:
        path = os.path.join(SHOTS, f"{prefix}{y}.png")
        letter = get_column_letter(col)
        sh[f"{letter}4"] = f"For the year {y}  (Annual Report {y}, PDF p.{PAGES[y][page_idx]})"
        sh[f"{letter}4"].font = BOLD
        img = XLImage(path)
        img.width, img.height = int(img.width * 0.7), int(img.height * 0.7)
        sh.add_image(img, f"{letter}5")
        col += 11  # ~ 11 default columns (64 px each) per image
    return sh


picture_sheet("Balance Sheets", "BS", 0, "Balance Sheets")
picture_sheet("Income Statements", "PL", 1, "Profit & Loss Accounts")
cs_img_row = 23
cs[f"A{cs_img_row}"] = "Source tables (Annual Report, Capital Adequacy disclosure, Solo column):"
cs[f"A{cs_img_row}"].font = BOLD
r_ = cs_img_row + 1
for y in reversed(YEARS):
    cs[f"A{r_}"] = f"For the year {y}  (Annual Report {y}, PDF p.{PAGES[y][2]})"
    cs[f"A{r_}"].font = BOLD
    img = XLImage(os.path.join(SHOTS, f"CAR{y}.png"))
    img.width, img.height = int(img.width * 0.6), int(img.height * 0.6)
    cs.add_image(img, f"A{r_ + 1}")
    r_ += 42

# ------------------------------------------------------------- Charts sheet
ch = wb.create_sheet("Charts")
title(ch, "Dhaka Bank PLC — Ratio Charts 2021–2025",
      "One chart per ratio, linked to the Ratios sheet. Copy into the Word report.")
LINE = {"Return on Equity (ROE)", "Return on Assets (ROA)", "Earnings Per Share (EPS)",
        "Net Interest Margin (NIM)", "Price-to-Earnings Ratio", "Market-to-Book Ratio"}
cats = Reference(rs, min_col=3, max_col=7, min_row=3, max_row=3)
i = 0
for label, (r_, fmt) in ratio_rows.items():
    chart = LineChart() if label in LINE else BarChart()
    chart.title = label
    chart.style = 2
    data = Reference(rs, min_col=3, max_col=7, min_row=r_, max_row=r_)
    chart.add_data(data, from_rows=True, titles_from_data=False)
    chart.set_categories(cats)
    chart.legend = None
    chart.height, chart.width = 7.0, 12.5
    chart.roundedCorners = False
    chart.x_axis.delete = False
    chart.y_axis.delete = False
    chart.y_axis.number_format = fmt
    chart.y_axis.majorGridlines = None
    s = chart.series[0]
    s.graphicalProperties.line.solidFill = "5B9BD5"
    if isinstance(chart, BarChart):
        s.graphicalProperties.solidFill = "5B9BD5"
        chart.gapWidth = 120
    else:
        s.graphicalProperties.line.width = 28000
        s.smooth = False
    s.dLbls = DataLabelList()
    s.dLbls.showVal = True
    s.dLbls.numFmt = fmt
    s.dLbls.position = "outEnd" if isinstance(chart, BarChart) else "t"
    for attr in ("showSerName", "showCatName", "showLegendKey", "showPercent"):
        setattr(s.dLbls, attr, False)
    col = 1 + (i % 3) * 9
    rowpos = 4 + (i // 3) * 15
    ch.add_chart(chart, f"{get_column_letter(col)}{rowpos}")
    i += 1

# ------------------------------------------------------ Analysis Notes sheet
an = wb.create_sheet("Analysis Notes")
title(an, "Dhaka Bank PLC — Trend & Reason per Ratio (for Findings and Analysis)",
      "2021, 2025 and verdict link to the Ratios sheet. The 'What happened & why' text is our reading "
      "of the statements; check the figures against the Ratios sheet before writing.")
header(an, 3, [("A", "Ratio"), ("B", "2021"), ("C", "2025"), ("D", "Verdict"), ("E", "What happened & why")])
NOTES = {
    "Cash Position Indicator": "Fell from 12.5% to 6.1%. Cash and bank balances dropped from ৳42.0bn to ৳27.1bn "
        "while total assets grew 33%. The big drop was in 2024: balances with other banks fell from ৳27.7bn "
        "to ৳5.4bn as funds moved into government securities.",
    "Liquid Securities Indicator": "More than doubled (11.5% → 24.4%). Government securities rose from ৳38.6bn "
        "to ৳108.5bn, jumping in 2024 (৳42.7bn → ৳91.7bn) when treasury yields were high. A safer, "
        "more liquid asset mix.",
    "Capacity Ratio": "Peaked at 69.2% in 2022, then eased to 62.0%. Loan growth slowed sharply (+2.7% in 2025) "
        "as the bank put new deposits into securities instead of loans. Lower = more liquid.",
    "Hot Money Ratio": "Below 1.0 in four of five years (only 2023 = 1.20), so money-market borrowings exceed "
        "short-term placements. 2024 was weakest (0.19): interbank borrowing doubled to ৳50.2bn "
        "while placements with other banks fell.",
    "Return on Equity (ROE)": "U-shaped: 10.2% → low of 5.7% in 2024 → 11.1% in 2025. 2024 was hit by a "
        "৳6.9bn loan-loss provision (+80%). In 2025 provisions fell and investment income rose 50%, "
        "so profit after tax rose 115%.",
    "Return on Assets (ROA)": "Same U-shape: 0.61% → 0.29% (2024) → 0.60%. Profit recovered in 2025 but assets "
        "had grown 33% since 2021, so ROA only returned to its 2021 level.",
    "Net Interest Margin (NIM)": "Weak in 2022 (0.98%), when deposit costs rose under the 9% lending-rate cap. "
        "Best in 2023 (1.77%) after the cap was removed in mid-2023. Squeezed again in 2025 (1.33%) as "
        "interest expense rose 22% vs income +12%.",
    "Net Non Interest Margin (NNIM)": "Negative in 2021, 2023 and 2024: operating costs plus provisions exceeded "
        "fee and investment income. 2022 was positive thanks to a jump in commission & exchange income (৳5.9bn). 2025 just positive "
        "on ৳8.9bn investment income.",
    "Net Operating Margin": "Slid from 1.23% to 0.80% in 2024 because of heavy provisioning, then reached a "
        "5-year high of 1.35% in 2025.",
    "Earnings Per Share (EPS)": "৳2.16 → ৳1.24 (2024) → ৳2.54 (2025), the highest of the period, even though "
        "the share count grew 11% from stock dividends.",
    "Dividend Per Share (DPS)": "Cash dividend cut from 12% (৳1.20) to 6% and 5% in weak years (with stock "
        "dividends instead), then restored to 10% (৳1.00) in 2025.",
    "Retained Earnings Per Share (REPS)": "Follows EPS minus DPS: lowest in 2024 and highest in 2025, as "
        "2025's profit was well above the ৳1.00 cash dividend.",
    "Dividend Payout Ratio": "Ranged between 34% and 58%. Lower in 2022 and 2025: in 2022 the bank kept "
        "capital by paying half in stock; in 2025 earnings rose faster than the dividend.",
    "Retention Rate": "Mirror of payout: 45% → 61%. More profit is now kept to build capital, which matters "
        "because CRAR is close to the minimum.",
    "Dividend Yield Ratio": "High (4.5%–8.9%) because the share price is low. 2025's 8.85% is driven by the "
        "10% cash dividend on a ৳11.30 share price.",
    "Net Profit Margin": "Fell from 9.4% to 6.0% (3.2% in 2024). Revenue doubled (৳22.0bn → ৳44.9bn) mainly "
        "from higher interest rates, but interest costs, provisions and tax absorbed most of it.",
    "Leverage Ratio": "Edged up from 93.96% to 94.56% (peak 94.89% in 2024): liabilities grew faster than "
        "equity.",
    "Equity Multiplier": "16.6x → 19.6x (2024) → 18.4x. Assets grew 33% but equity only 20%, as low profits "
        "and dividends limited capital building. 2025's retained profit pulled it back down.",
    "Interest Coverage Ratio": "Weakened from 1.40x to 1.24x (1.17x in 2024). Interest expense rose 2.4x "
        "(৳10.4bn → ৳25.2bn) as deposit rates climbed; thin cushion.",
    "Internal Capital Growth Rate (ICGR)": "Steady at 7%–8% until 2025, when it rose to 10.5% as retained "
        "earnings jumped to ৳2.5bn.",
    "Asset Utilization Ratio": "Rose steadily from 6.6% to 10.1%: higher loan and treasury yields plus "
        "investment income doubled revenue per taka of assets.",
    "Expense Control Efficiency Ratio": "Fell from 18.7% to 13.4% (8.9% in 2024): a smaller share of revenue "
        "is left as profit, mainly because interest costs rose faster than revenue.",
    "Operating Efficiency Ratio": "Worsened from 81.3% to 86.6% (91.1% in 2024). Lower is better; the "
        "increase comes from interest expense and loan-loss provisions, not staff or admin costs.",
    "Tax Management Efficiency Ratio": "Bank keeps 36%–50% of pre-tax profit. 2024 was worst (36%): tax of "
        "৳2.2bn on ৳3.45bn PBT, likely because part of the provisions is not tax-deductible. Improved to 44.7% in 2025.",
    "Employee Productivity Ratio": "Pre-tax profit per employee ৳2.04m → ৳1.74m (2024) → ৳2.80m (2025), "
        "even with 166 more staff in 2025.",
    "Price-to-Earnings Ratio": "Fell from 6.5x to 4.4x: EPS rose 17% while the share price fell from ৳14.00 "
        "to ৳11.30. The market has not rewarded the 2025 recovery.",
    "Market-to-Book Ratio": "Below 1.0 throughout and falling (0.66x → 0.49x): shares trade at about half of "
        "book value (BVPS ≈ ৳22.9), reflecting concerns over asset quality and capital.",
    "Total Capital to RWA (CRAR)": "Fell from 14.65% to 13.39%, under 1pp above the 12.5% requirement. "
        "RWA grew 36% vs capital 24%. 2024 also deferred a ৳500 crore provision shortfall under a "
        "Bangladesh Bank NOC.",
    "Tier-1 Capital to RWA": "Fell from 9.09% to 8.59% even after adding ৳200 crore of AT-1 perpetual bonds. "
        "Core capital grew more slowly than risk assets.",
    "Tier-2 Capital to RWA": "Declined from 5.56% to 4.80%: Tier-2 capital grew only 17% (৳1,190 → ৳1,394 crore) while RWA "
        "grew 36%. A lower Tier-2 share means a higher-quality mix but less total cushion.",
}
r_ = 4
for label, (rr, fmt) in ratio_rows.items():
    an[f"A{r_}"] = label
    an[f"B{r_}"] = f"=Ratios!C{rr}"
    an[f"C{r_}"] = f"=Ratios!G{rr}"
    an[f"D{r_}"] = f"=Ratios!K{rr}"
    an[f"E{r_}"] = NOTES[label]
    for col in "BCD":
        an[f"{col}{r_}"].font = GREEN
        an[f"{col}{r_}"].alignment = Alignment(horizontal="center", vertical="top")
    an[f"B{r_}"].number_format = fmt
    an[f"C{r_}"].number_format = fmt
    an[f"A{r_}"].font = BOLD
    an[f"A{r_}"].alignment = WRAP
    an[f"E{r_}"].font = BLACK
    an[f"E{r_}"].alignment = WRAP
    for col in "ABCDE":
        an[f"{col}{r_}"].border = BOX
    an.row_dimensions[r_].height = 48
    r_ += 1
an.column_dimensions["A"].width = 30
an.column_dimensions["B"].width = 12
an.column_dimensions["C"].width = 12
an.column_dimensions["D"].width = 16
an.column_dimensions["E"].width = 110
an.freeze_panes = "B4"

# --------------------------------------------------------- Sources & Notes
sn = wb.create_sheet("Sources & Notes")
title(sn, "Sources, Assumptions and Colour Legend")
lines = [
    ("Colour legend", None),
    ("Blue text", "Figure typed from a source document (input)."),
    ("Black text", "Formula."),
    ("Green text", "Direct link to another sheet."),
    ("", None),
    ("Sources (all downloaded from dhakabank.com.bd)", None),
]
for y in YEARS:
    bs, pl, car = PAGES[y]
    lines.append((f"Annual Report {y}", f"{AR[y]}  — solo Balance Sheet PDF p.{bs}, P&L p.{pl}, "
                                        f"Capital Adequacy p.{car}"))
for y in YEARS:
    lines.append((f"Basel III disclosure {y}", BASEL[y]))
lines += [
    ("Market price, employees", "Annual Report 2025, 'Five Years' Financial Progress', PDF p.64 "
                                "(matches earlier reports)."),
    ("", None),
    ("Assumptions & notes", None),
    ("1. Basis", "Bank (solo) statements, not consolidated, as in the sample. Financial year = calendar year."),
    ("2. Non-interest expense", "Total operating expenses + total provisions (loans, investments, other). "
                                "The sample used opex + loan provision only; ours makes NOI equal reported PBT."),
    ("3. 2023 restatement", "AR 2024 restated 2023 interest income/expense to 21,156,171,842 / 14,445,489,297 "
                            "(was 21,511,974,195 / 14,801,291,650). Net interest income unchanged. "
                            "We use the restated figures."),
    ("4. Money market assets", "Money at call on short notice + balance with other banks & FIs. "
                               "Money market liabilities = borrowings from other banks, FIs & agents."),
    ("5. Liquid securities", "Government securities (Note 6.1): treasury bills and bonds."),
    ("6. Dividend", "Cash dividend declared for each year × year-end paid-up capital. "
                    "Stock dividends (6% for 2022, 5% for 2024) add shares, not cash."),
    ("7. EPS", "Net income ÷ year-end shares, like the sample. The bank's own EPS is restated for later "
               "bonus shares (e.g. 2024: ৳1.18 vs our ৳1.24)."),
    ("8. 2024 Tier-2 capital", "AR 2024 p.466 prints ৳2,285.50 crore (typo). Basel III 2024 table gives "
                               "৳1,265.20 crore, which matches the 4.78% ratio."),
    ("9. Ratios", "Year-end balances (not averages), same as the sample workbook."),
]
for i, (k, v) in enumerate(lines, start=3):
    sn[f"A{i}"] = k
    sn[f"A{i}"].font = BOLD if v is None or k.endswith("text") else BLACK
    if v:
        sn[f"B{i}"] = v
        sn[f"B{i}"].font = BLACK
        sn[f"B{i}"].alignment = Alignment(wrap_text=True, vertical="top")
sn["A4"].font = Font(name=FONT, size=11, bold=True, color="0000FF")
sn["A6"].font = Font(name=FONT, size=11, bold=True, color="008000")
sn.column_dimensions["A"].width = 32
sn.column_dimensions["B"].width = 140

# default font for any untouched cell
for sh in wb.worksheets:
    for rowc in sh.iter_rows():
        for cell in rowc:
            if cell.value is not None and cell.font.name != FONT:
                cell.font = Font(name=FONT, size=11)

wb.save(OUT)
print("saved", OUT)
