"""Build Dhaka_Bank_FIN464_Excel.xlsx (same layout as the sample workbook).

Usage: python build_excel.py <screenshots_dir> <output.xlsx>
Screenshots are PNG renders of the annual-report pages named BS<year>.png,
PL<year>.png.
"""
import os
import sys

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.chart.data_source import AxDataSource, StrRef
from openpyxl.chart.label import DataLabelList
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

SHOTS, OUT = sys.argv[1], sys.argv[2]
YEARS = [2021, 2022, 2023, 2024, 2025]
YC = ["B", "C", "D", "E", "F"]          # year columns on Data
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
    (29, "Addition to Retained Earnings (Net Income − Cash Dividend)", "={c}4-{c}18", BDT,
     "Formula: Net income − Cash dividend declared (feeds ICGR)"),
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
    (51, "Reported basic EPS (as originally reported, P&L Note 40)", [2.16, 1.75, 1.72, 1.24, 2.54], TK,
     "P&L Note 40 of each year's own Annual Report (2021: AR2021 … 2025: AR2025). Used for the EPS check in row 56"),
    (52, "Reported EPS restated in the following year's AR (bonus shares)", [2.16, 1.65, 1.72, 1.18, None], TK,
     "Comparative column of the next AR (AR2022, AR2023, AR2024, AR2025). 2025: no later AR yet. Reference only"),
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
    (56, "Calculated EPS − Reported basic EPS (row 51)", "=ROUND(Ratios!{r}13-{c}51,2)", "0 = workbook EPS equals the audited EPS of that year"),
]
for row, label, f, note in checks:
    ws[f"A{row}"] = label
    ws[f"A{row}"].font = BLACK
    for c, rc in zip(YC, RC):
        ws[f"{c}{row}"] = f.format(c=c, r=rc)
        ws[f"{c}{row}"].number_format = BDT if row != 56 else '0.00;-0.00;"-"'
        ws[f"{c}{row}"].font = BLACK
    ws[f"G{row}"] = note
    ws[f"G{row}"].font = Font(name=FONT, size=9, color="595959")

ws["A57"] = "Average-balance inputs (for ROE, ROA and NIM)"
ws["A57"].font = BOLD
for col in "ABCDEFG":
    ws[f"{col}57"].fill = SEC_FILL
AVG = [
    (58, "Total Assets — opening (previous year-end)", 295337226676, 5, "2021 opening = 31.12.2020 total assets, AR 2021 solo Balance Sheet comparative"),
    (59, "Average Total Assets", None, (5, 58), "Formula: (opening + closing) ÷ 2"),
    (60, "Shareholders' Equity — opening (previous year-end)", 18792153885, 7, "2021 opening = 31.12.2020 equity, AR 2021 solo Balance Sheet comparative"),
    (61, "Average Shareholders' Equity", None, (7, 60), "Formula: (opening + closing) ÷ 2"),
    (62, "Earning Assets (bank-reported, year-end)", [283026e6, 292171e6, 313947e6, 360499e6, 383221e6], None,
     "AR 2025 'Five Years' Financial Progress' (Tk million × 1,000,000)"),
    (63, "Earning Assets — opening (previous year-end)", 247418e6, 62, "2020 = 247,418 million, AR 2022–2024 five-year tables (AR 2021 prints 247,417)"),
    (64, "Average Earning Assets", None, (62, 63), "Formula: (opening + closing) ÷ 2"),
]
for r_, label, v, link, src in AVG:
    ws[f"A{r_}"] = label; ws[f"A{r_}"].font = BLACK; ws[f"A{r_}"].border = BOX
    for i, c in enumerate(YC):
        cell = ws[f"{c}{r_}"]
        if isinstance(v, list):
            cell.value = v[i]; cell.font = BLUE
        elif isinstance(link, tuple):
            cell.value = f"=({c}{link[0]}+{c}{link[1]})/2"; cell.font = BLACK
        elif i == 0:
            cell.value = v; cell.font = BLUE
        else:
            cell.value = f"={YC[i - 1]}{link}"; cell.font = BLACK
        cell.number_format = BDT; cell.border = BOX
    ws[f"G{r_}"] = src; ws[f"G{r_}"].font = Font(name=FONT, size=9, color="595959"); ws[f"G{r_}"].border = BOX

ws.column_dimensions["A"].width = 46
for c in YC:
    ws.column_dimensions[c].width = 19
ws.column_dimensions["G"].width = 70
ws.freeze_panes = "B4"

# ------------------------------------------------------------- Ratios sheet
rs = wb.create_sheet("Ratios")
title(rs, "Dhaka Bank PLC — Ratio Analysis 2021–2025 (Bank Solo)",
      "All ratios are live formulas on the Data sheet.")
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
         "Total loans and advances (gross; provisions sit in other liabilities) ÷ Total assets", "Lower"),
        ("Hot Money Ratio", lambda d, r: f"=Data!{d}27/Data!{d}28", X2,
         "Money market assets ÷ Money market liabilities", "Higher"),
    ]),
    ("Profitability Ratios", [
        ("Return on Equity (ROE)", lambda d, r: f"=Data!{d}4/Data!{d}61", PCT,
         "Net income ÷ Average shareholders' equity (opening + closing) ÷ 2", "Higher"),
        ("Return on Assets (ROA)", lambda d, r: f"=Data!{d}4/Data!{d}59", PCT,
         "Net income ÷ Average total assets (opening + closing) ÷ 2", "Higher"),
        ("Net Interest Margin (NIM)", lambda d, r: f"=Data!{d}10/Data!{d}64", PCT,
         "(Interest income − Interest expense) ÷ Average earning assets (bank-reported)", "Higher"),
        ("Net Non Interest Margin (NNIM)", lambda d, r: f"=Data!{d}13/Data!{d}5", PCT,
         "(Non-interest income − Non-interest expense) ÷ Total assets", "Higher"),
        ("Net Operating Margin", lambda d, r: f"=Data!{d}16/Data!{d}5", PCT,
         "Net operating income ÷ Total assets", "Higher"),
        ("Earnings Per Share (EPS)", lambda d, r: f"=Data!{d}4/Data!{d}21", TK,
         "Net income ÷ Weighted-average shares (= year-end shares: only bonus issues, IAS 33)", "Higher"),
        ("Dividend Per Share (DPS)", lambda d, r: f"=Data!{d}18/Data!{d}21", TK,
         "Cash dividend declared ÷ Shares (same share basis as EPS)", "Higher"),
        ("Retained Earnings Per Share (REPS)", lambda d, r: f"={r}13-{r}14", TK,
         "EPS − DPS", "Higher"),
        ("Dividend Payout Ratio", lambda d, r: f"={r}14/{r}13", PCT,
         "DPS ÷ EPS (= Total cash dividend ÷ Net income)", "Context"),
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
         "(Pre-tax profit + Interest expense) ÷ Interest expense — read with NIM, funding cost & liquidity (note 4)", "Higher"),
        ("Internal Capital Growth Rate (ICGR)", lambda d, r: f"={r}8*{r}17", PCT,
         "ROE × Retention rate  (= Addition to retained earnings ÷ Average equity)", "Higher"),
    ]),
    ("Efficiency Ratios", [
        ("Asset Utilization Ratio", lambda d, r: f"=Data!{d}14/Data!{d}5", PCT,
         "Total operating revenue ÷ Total assets", "Higher"),
        ("Pre-tax Profit Margin", lambda d, r: f"=Data!{d}16/Data!{d}14", PCT,
         "Net operating income (pre-tax profit) ÷ Total operating revenue (note 3)", "Higher"),
        ("Operating Efficiency Ratio", lambda d, r: f"=Data!{d}15/Data!{d}14", PCT,
         "Total operating expense ÷ Total operating revenue", "Lower"),
        ("Tax Management Efficiency Ratio", lambda d, r: f"=Data!{d}4/Data!{d}16", PCT,
         "Net income ÷ Net profit before tax", "Higher"),
        ("Employee Productivity Ratio", lambda d, r: f"=Data!{d}16/Data!{d}20", BDT,
         "Net operating income ÷ No. of employees (৳ per employee)", "Higher"),
    ]),
    ("Market Ratios", [
        ("Price-to-Earnings Ratio", lambda d, r: f"=Data!{d}19/{r}13", X2,
         "Year-end market price ÷ EPS (same share basis as the price)", "Higher"),
        ("Market-to-Book Ratio", lambda d, r: f"=Data!{d}19/Data!{d}30", X2,
         "Market price per share ÷ Book value per share", "Higher"),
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
            cell.font = GREEN if "Data!" in cell.value and \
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
                     "'Context': payout and retention have no single good direction. "
                     "The verdict compares 2021 with 2025 only; the report explains the path in between.")
rs[f"A{row + 1}"].font = Font(name=FONT, size=9, italic=True, color="595959")
NOTES_R = [
    "Methodology notes:",
    "1. ROE and ROA use average balances: (opening + closing) ÷ 2. Opening 2021 balances are the 31 Dec 2020 figures in the AR 2021 comparatives (Data rows 58–61). All other balance-sheet ratios use year-end balances.",
    "2. NIM uses average earning assets as reported by the bank in the Five Years' Financial Progress tables (Data rows 62–64), not total assets. NNIM and Net Operating Margin stay on total assets, as defined by Rose & Hudgins.",
    "3. 'Pre-tax Profit Margin' (net operating income ÷ total operating revenue) was labelled 'Expense Control Efficiency' before. Rose & Hudgins use that name for this ratio in the ROA breakdown; it is renamed here so the label states what is measured. Operating Efficiency (total operating expense ÷ revenue) is its complement.",
    "4. Interest expense is a bank's core funding cost, so interest coverage is close to 1 for most banks. Do not read it as a stand-alone measure of financial strength; interpret it together with NIM, the cost of deposits and the liquidity ratios.",
    "5. EPS: all share increases in 2021–2025 were bonus (stock-dividend) issues, so weighted-average shares under IAS 33 equal year-end shares and the workbook EPS equals the basic EPS each year's audited statements report (check: Data row 56). AR 2025 restates 2024 EPS to Tk 1.18 because the 5% bonus shares for 2024 (issued in 2025) are back-dated: Tk 1.24 ÷ 1.05 = Tk 1.18. The workbook keeps the as-reported basis so that EPS, DPS, P/E (year-end price), payout and retention all use the same share count; restated figures are shown for reference in Data row 52.",
    "6. All figures are bank solo (standalone); consolidated figures are not used anywhere.",
]
for k, t in enumerate(NOTES_R):
    rr = row + 3 + k
    c = rs[f"A{rr}"]; c.value = t
    c.font = Font(name=FONT, size=9, bold=(k == 0), color="404040")
    rs.merge_cells(f"A{rr}:K{rr}")
    c.alignment = Alignment(wrap_text=True, vertical="top")
    rs.row_dimensions[rr].height = 14 if k == 0 else 15 * (1 + len(t) // 190)
rs.column_dimensions["A"].width = 16
rs.column_dimensions["B"].width = 36
for c in RC:
    rs.column_dimensions[c].width = 13
rs.column_dimensions["H"].width = 50
rs.column_dimensions["I"].width = 10
rs.column_dimensions["J"].width = 15
rs.column_dimensions["K"].width = 16
rs.freeze_panes = "C4"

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
    chart.series[0].cat = AxDataSource(strRef=StrRef(f="'Ratios'!$C$3:$G$3"))  # years are text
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

# ------------------------------------------------------------ CAMELS sheet
cm = wb.create_sheet("CAMELS")
title(cm, "Dhaka Bank PLC — Indicative CAMELS Assessment (Bank Solo)",
      "One public indicator per component. Official Bangladesh Bank CAMELS ratings are confidential; "
      "ratings here are our indicative judgement (1 = strong, 5 = unsatisfactory).")
header(cm, 3, [("A", "Component / indicator")] + [(c, str(y)) for c, y in zip(YC, YEARS)]
       + [("G", "Indicative rating"), ("H", "Formula / source")])
CAMELS = [
    (4, "C – Capital: Equity ÷ Total assets", "=Data!{c}7/Data!{c}5", PCT, 3, "Data: Equity ÷ Total assets"),
    (5, "A – Asset quality: NPL ratio", [0.0332, 0.0508, 0.0488, 0.0533, 0.0377], PCT, 2,
     "AR 2025 'Five Years' Financial Progress': NPL to total loans and advances"),
    (6, "M – Management: Cost-to-income ratio", "=Data!{c}41/(Data!{c}10+Data!{c}11)", PCT, 2,
     "Operating expenses ÷ (Net interest income + Non-interest income)"),
    (7, "E – Earnings: Return on assets", "=Ratios!{r}9", PCT, 3, "Ratios sheet: ROA"),
    (8, "L – Liquidity: (Cash & dues + Govt securities) ÷ Total assets", "=(Data!{c}22+Data!{c}24)/Data!{c}5", PCT, 2,
     "Data: liquid assets ÷ Total assets"),
    (9, "S – Sensitivity to market risk: Net interest margin", "=Ratios!{r}10", PCT, 3,
     "Ratios sheet: NIM (swings with interest rates); see also interest coverage"),
]
for r_, label, vals, fmt, rating, src in CAMELS:
    cm[f"A{r_}"] = label
    cm[f"A{r_}"].font = BLACK
    for i, (c, rc) in enumerate(zip(YC, RC)):
        cell = cm[f"{c}{r_}"]
        if isinstance(vals, str):
            cell.value = vals.format(c=c, r=rc)
            cell.font = GREEN if vals.startswith("=Ratios!") else BLACK
        else:
            cell.value = vals[i]
            cell.font = BLUE
        cell.number_format = fmt
        cell.border = BOX
    cm[f"G{r_}"] = rating
    cm[f"G{r_}"].font = BLUE
    cm[f"G{r_}"].alignment = Alignment(horizontal="center")
    cm[f"H{r_}"] = src
    cm[f"H{r_}"].font = Font(name=FONT, size=9, color="595959")
cm["A10"] = "Composite (average of the six ratings)"
cm["A10"].font = BOLD
cm["G10"] = "=AVERAGE(G4:G9)"
cm["G10"].number_format = "0.0"
cm["G10"].font = BOLD
cm["G10"].alignment = Alignment(horizontal="center")
cm["H10"] = "Simple average of the six component ratings (equal weights)."
cm["A11"] = "Overall indicative rating"
cm["A11"].font = BOLD
cm["G11"] = '=ROUND(G10,0)&" ("&CHOOSE(ROUND(G10,0),"Strong","Satisfactory","Fair","Marginal","Unsatisfactory")&")"'
cm["G11"].font = BOLD
cm["G11"].alignment = Alignment(horizontal="center")
cm["H11"] = ("Classification rule: the average is rounded half-up to a whole rating, so an average exactly "
             "between two ratings goes to the less favourable one (2.5 → 3, Fair). Scale: 1 Strong, 2 Satisfactory, "
             "3 Fair, 4 Marginal, 5 Unsatisfactory.")
cm["H11"].font = Font(name=FONT, size=9, color="595959")
cm["A13"] = ("Note: this is an indicative academic assessment built from public annual-report data, not an official "
             "Bangladesh Bank CAMELS rating (official ratings are confidential). Capital is measured only by equity to "
             "total assets; no regulatory capital measures are used.")
cm["A13"].font = Font(name=FONT, size=9, italic=True, color="595959")
cm["H10"].font = Font(name=FONT, size=9, color="595959")
cm.column_dimensions["A"].width = 52
for c in YC:
    cm.column_dimensions[c].width = 11
cm.column_dimensions["G"].width = 16
cm.column_dimensions["H"].width = 70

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
    lines.append((f"Annual Report {y}", f"{AR[y]}  — solo Balance Sheet PDF p.{bs}, P&L p.{pl}"))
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
    ("7. EPS", "Basic EPS = net income ÷ weighted-average shares. Only bonus issues occurred, so this equals year-end shares and the EPS printed in each year's audited P&L (2024: Tk 1.24). AR 2025 restates 2024 to Tk 1.18 for the 5% bonus shares issued in 2025; see Data row 52 and Ratios note 5."),
    ("8. ICGR", "Internal capital growth rate = ROE × retention rate (Rose & Hudgins), with ROE on average equity."),
    ("9. Ratios", "ROE and ROA use average equity and average total assets; NIM uses average earning assets. All other ratios use year-end balances. See the methodology notes under the Ratios table."),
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
