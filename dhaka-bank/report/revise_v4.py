"""Targeted revision of the group report (Fin464_report_updated202.docx) as tracked changes.

Usage: python revise_v4.py <unpacked_docx_dir> <new_pretax_chart.png>
Only the paragraphs listed below are touched; every change is a w:ins / w:del by "Claude".
"""
import copy, shutil, sys
from lxml import etree

DOC, CHART = sys.argv[1:3]
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
w = lambda t: f"{{{W}}}{t}"
XS = "{http://www.w3.org/XML/1998/namespace}space"
AUTH, DATE = "Claude", "2026-12-20T15:00:00Z"
path = f"{DOC}/word/document.xml"
tree = etree.parse(path); body = tree.getroot().find(w("body"))
_id = [8000]


def nid():
    _id[0] += 1; return str(_id[0])


def mark(tag):
    e = etree.Element(w(tag)); e.set(w("id"), nid()); e.set(w("author"), AUTH); e.set(w("date"), DATE); return e


def live_runs(p):
    return [r for r in p.iter(w("r")) if r.getparent().tag not in (w("del"), w("ins"))
            and r.find(w("t")) is not None and r.find(w("t")).text]


def vis(p):
    return "".join(r.find(w("t")).text for r in live_runs(p))


def find(start, scope=None, nth=0):
    hits = [p for p in (scope if scope is not None else body).iter(w("p")) if vis(p).strip().startswith(start)]
    assert len(hits) > nth, ("not found", start)
    return hits[nth]


def split_run(r, at):
    t = r.find(w("t")); s = t.text; right = copy.deepcopy(r)
    t.text = s[:at]; t.set(XS, "preserve"); rt = right.find(w("t")); rt.text = s[at:]; rt.set(XS, "preserve")
    r.addnext(right)


def _del_range(p, i, j):
    for cut in (j, i):
        pos = 0
        for r in live_runs(p):
            L = len(r.find(w("t")).text)
            if pos < cut < pos + L:
                split_run(r, cut - pos); break
            pos += L
    pos, tg = 0, []
    for r in live_runs(p):
        L = len(r.find(w("t")).text)
        if pos >= i and pos + L <= j:
            tg.append(r)
        pos += L
    last = None
    for r in tg:
        d = mark("del"); r.addprevious(d); r.find(w("t")).tag = w("delText"); d.append(r); last = d
    return last, tg


def rpr_of(p):
    for r in p.iter(w("r")):
        rp = r.find(w("rPr"))
        if rp is not None:
            rp = copy.deepcopy(rp)
            for x in rp.findall(w("rStyle")) + rp.findall(w("webHidden")):
                rp.remove(x)
            return rp
    return etree.Element(w("rPr"))


def ins_run(text, rpr, bold=None):
    ins = mark("ins"); r = etree.SubElement(ins, w("r")); rp = copy.deepcopy(rpr)
    if bold is not None:
        for x in rp.findall(w("b")) + rp.findall(w("bCs")):
            rp.remove(x)
    if bold:
        rp.insert(0, etree.Element(w("bCs"))); rp.insert(0, etree.Element(w("b")))
    r.append(rp); t = etree.SubElement(r, w("t")); t.text = text; t.set(XS, "preserve")
    return ins


def del_text(p, target, adj_space=True):
    full = vis(p); i = full.find(target); assert i >= 0, ("del_text", target[:50], full[:60]); j = i + len(target)
    if adj_space:
        if j < len(full) and full[j] == " ":
            j += 1
        elif i > 0 and full[i - 1] == " ":
            i -= 1
    return _del_range(p, i, j)


def replace_text(p, old, new):
    rpr = rpr_of(p)
    last, _ = del_text(p, old, adj_space=False)
    last.addnext(ins_run(new, rpr))


def append_text(p, text):
    rpr = rpr_of(p); rs = live_runs(p)
    anchor = rs[-1]
    while anchor.getparent() is not p:
        anchor = anchor.getparent()
    anchor.addnext(ins_run(text, rpr))


def replace_para(p, new, label=None):
    rpr = rpr_of(p); full = vis(p)
    last, _ = _del_range(p, 0, len(full))
    kids = [ins_run(label + " ", rpr, bold=True)] if label else []
    kids.append(ins_run(new, rpr, bold=False if label else None))
    for k in reversed(kids):
        last.addnext(k)


def new_para_after(anchor, template, text, label=None):
    p = etree.Element(w("p"))
    ppr = copy.deepcopy(template.find(w("pPr"))) if template.find(w("pPr")) is not None else etree.Element(w("pPr"))
    for x in ppr.findall(w("sectPr")) + ppr.findall(w("pageBreakBefore")):
        ppr.remove(x)
    rp = ppr.find(w("rPr"))
    if rp is None:
        rp = etree.SubElement(ppr, w("rPr"))
    rp.insert(0, mark("ins"))
    p.append(ppr)
    rpr = rpr_of(template)
    if label:
        p.append(ins_run(label + " ", rpr, bold=True))
    p.append(ins_run(text, rpr, bold=False))
    anchor.addnext(p)
    return p


def delete_para(p):
    for r in [r for r in p.iter(w("r")) if r.getparent().tag != w("del")]:
        d = mark("del"); r.addprevious(d)
        for t in r.findall(w("t")):
            t.tag = w("delText")
        d.append(r)
    ppr = p.find(w("pPr"))
    if ppr is None:
        ppr = etree.Element(w("pPr")); p.insert(0, ppr)
    rp = ppr.find(w("rPr"))
    if rp is None:
        rp = etree.SubElement(ppr, w("rPr"))
    rp.insert(0, mark("del"))


def delete_table(tbl):
    for tr in tbl.findall(w("tr")):
        trpr = tr.find(w("trPr"))
        if trpr is None:
            trpr = etree.Element(w("trPr")); tr.insert(0 if tr.find(w("tblPrEx")) is None else 1, trpr)
        trpr.append(mark("del"))
        for p in tr.iter(w("p")):
            delete_para(p)


def cell_replace(tbl, old, new):
    for p in tbl.iter(w("p")):
        if vis(p).strip() == old:
            replace_para(p, new); return
    raise KeyError(old)


# ======================================================================= edits
log = []

# ---------- Executive Summary (replace the 4 paragraphs)
EXEC_OLD = ["This report analyses the financial performance", "The bank\u2019s performance weakened from 2021",
            "Three concerns remain.", "On an indicative CAMELS basis"]
EXEC_NEW = [
    "This report studies the financial performance of Dhaka Bank PLC from 2021 to 2025. We used ratio analysis to look at six areas: liquidity, financial risk, efficiency, profitability, market position and the investors\u2019 viewpoint. All figures come from the bank\u2019s audited solo financial statements, and share prices are year-end DSE prices.",
    "The bank\u2019s performance became weaker from 2021 to 2024 and then improved strongly in 2025. ROE fell from 10.16% in 2021 to 5.68% in 2024, mainly because provisions for loans rose by 80% to Tk 6.89 billion in 2024. In 2025, ROE rose to 11.09%, EPS reached Tk 2.54 and the NPL ratio fell from its 2024 peak of 5.33% to 3.77%. Revenue per taka of assets also rose from 6.55% to 10.08% as interest rates in Bangladesh went up.",
    "Some problems remain. Interest expense grew faster than interest income, so NIM fell from 1.77% in 2023 to 1.33% in 2025 and interest coverage was only 1.24 times. The equity multiplier rose from 16.57 to 18.37, so the bank now depends more on borrowed funds. The bank moved money from cash and bank balances into government securities, and the hot money ratio stayed below 1.0 in four of the five years. The share price fell from Tk 14.00 in 2021 to Tk 11.30 in 2025, and the share traded at 4.44 times earnings and 0.49 times book value.",
    "Based on the six areas, we give the bank an overall rating of 3 (Fair), and a short indicative CAMELS check gives the same result. We recommend that the bank keeps more of its profit, collects more low-cost deposits to protect its margin, relies less on short-term interbank borrowing and keeps its loan quality under control.",
]
for o, n in zip(EXEC_OLD, EXEC_NEW):
    replace_para(find(o), n)
log.append("Executive Summary: rewritten (all 4 paragraphs)")

# ---------- Introduction
p = find("This report aims to evaluate the financial performance")
replace_text(p, "liquidity, profitability, financial risk, efficiency, and market position.",
             "liquidity, profitability, financial risk, efficiency, market position and the investors\u2019 viewpoint.")
p = find("This report also aims to create")
for s in ["Then the numbers will be explored.",
          "Finally, the results of the use of the ratios will be presented, showing the trend of each ratio from 2021 to 2025 to indicate the trends of the performance of the bank.",
          "Finally, using these results, some recommendations will be provided: suggestions for what the bank could do to improve areas of its financial performance and what a potential investor could infer from the results of this.",
          "These recommendations should then take the results and turn them into practical outcomes rather than just numbers."]:
    del_text(p, s)
append_text(p, " After that, the report presents the trend of each ratio from 2021 to 2025 and ends with recommendations for the bank and points for investors.")
log.append("Introduction: added investors\u2019 viewpoint; shortened the outline paragraph")

# ---------- Overview
p = find("Dhaka Bank was incorporated on 6th April 1995")
replace_text(p, "The company was listed on the Dhaka Stock Exchange and Chittagong Stock Exchange (under the name Dhaka Bank PLC) in the year 2000 (DSE: DHAKABANK).",
             "The bank was listed on the Dhaka Stock Exchange and Chittagong Stock Exchange in 2000, and its shares now trade as Dhaka Bank PLC (DSE: DHAKABANK).")
p = find("As of 31st December 2025, the bank has total assets")
replace_text(p, "and employs 2,145 employees.", "and 2,145 employees.")
replace_text(p, "The mission of the bank is to be the excellence in the financial institution by delivering quality products and services through motivated staff, the latest technology, and the vision of being \u201cExcellence in Banking.\"",
             "The bank\u2019s vision is \u201cExcellence in Banking\u201d, and its mission is to be the leading financial institution in the country by offering quality products and services through modern technology and motivated staff.")
log.append("Overview: fixed listing-name date and the vision/mission sentence")

# ---------- Methodology
p = find("This section will elaborate on the research methodology")
delete_para(p)
p = find("For the present analysis, only secondary data")
replace_text(p, "Data regarding the stock price are derived from DSE closing prices,", "Data regarding the stock price are year-end DSE closing prices as reported in the annual reports,")
for s in ["The data regarding the financial ratios are obtained from the public information provided by the bank.",
          "These are proven and reliable sources of data."]:
    del_text(p, s)
p = find("A time series analysis was performed on each ratio")
for s in ["When a textbook formula is used, it is mentioned in the corresponding area.",
          "For instance, the calculation for the internal capital growth rate equals ICGR = ROE \u00d7 retention rate (Rose & Hudgins, 2013)."]:
    del_text(p, s)
new_para_after(p, p, "Year-end balances were used for all ratios, including ROA and ROE, as in the course textbook (Rose & Hudgins, 2013); average balances were not used. NIM was calculated on total assets in the same way, so it is a simple proxy for the conventional NIM based on average earning assets. EPS is the basic EPS from the solo statements. Because the bank issued only bonus shares during 2021\u20132025, this equals net income divided by year-end shares. Consolidated figures were not used for any ratio.")
log.append("Methodology: removed filler; added year-end basis, NIM proxy and EPS basis")

# ---------- Limitations
p = find("Few limitations were found in this study.")
del_text(p, "No statements can be made as to whether the bank is performing strong or weak in comparison to the other commercial banks or the industry.")
replace_text(p, "Other external factors affecting the ratios of the bank other than management were not accounted for (such as interest rates, inflation, and Bangladesh Bank constraints).",
             "The study also did not measure the effect of outside factors in Bangladesh, such as inflation, interest rate changes, exchange rate movements, loan recovery conditions and Bangladesh Bank rules, although these may have affected the bank\u2019s results.")
replace_text(p, "Finally, future revisions or changes to the financial statements of the bank can affect the data used in this study or the comparability of data over time.",
             "Finally, the study depends fully on published annual report and DSE data, so any later revision of these figures may change the results.")
log.append("Limitations: added Bangladesh economic factors and reliance on published data")

# ---------- Liquidity
p = find("A low cash cover means")
del_text(p, "A low cash cover means more assets are not earning anything or very little, which also means less liquid cash is available.")
replace_text(p, "This means there is less immediate cash; the money was put into other very liquid items instead of being withdrawn from the bank.",
             "This fall in cash does not mean a liquidity crisis. The bank moved part of its cash and bank balances into government securities, which can still be sold or used for repo when money is needed.")
del_text(find("Liquid securities refer to"), "The larger this ratio, the greater the liquidity.")
p = find("The ratio nearly doubled (11.51% to 24.36%).")
replace_text(p, "primarily in 2024 due to low loan demand and high treasury yields.",
             "primarily in 2024 due to low loan demand and high treasury yields. Bangladesh Bank raised its policy rate several times during 2022\u20132024 to control inflation, which pushed treasury yields up and made government securities attractive for banks.")
p = find("Capacity is equal to total loans")
for s in ["However, loans also provide the most interest revenue.", "A very small capacity ratio would also result in less revenue."]:
    del_text(p, s)
p = find("The capacity ratio peaked in 2022")
replace_text(p, "This increases the liquidity but decreases potential future interest earned.",
             "This improves liquidity but may reduce future interest income. A lower capacity ratio does not mean poor lending; it shows the bank chose slower and more careful loan growth.")
p = find("The hot money ratio is defined as")
for s in ["This occurred for less than one in one out of four of the five years.",
          "The hot money ratio for 2024 therefore equals 0.19 (Tk 5.42 billion + Tk 3.90 billion in money market assets divided by Tk 50.16 billion in borrowings)."]:
    del_text(p, s)
replace_text(p, "Even though repos can be secured by the large holdings of government securities, the more concerning component to the liquidity at the bank is the hot money ratio because it shows that the bank has more short-term liabilities than short-term deposits.",
             "The large holding of government securities can be used for repo, which reduces the risk. Still, the low ratios in 2024 (0.19) and 2025 (0.27) show that the bank depends on short-term borrowing from other banks, which is a short-term funding concern.")
log.append("Liquidity: cash fall explained as a shift to securities; policy-rate context; capacity and hot money wording fixed")

# ---------- Profitability
del_text(find("Profitability ratios are the most important ratios"), "These ratios also represent whether the bank is capable of managing costs and producing a profitable return over the long term.")
p = find("ROA represents the profit that is made")
replace_text(p, "The increase back to, however, can only be achieved because the assets increased by 33% over the period. The higher profit achieved in 2025 is spread across more assets.",
             "ROA only came back to its 2021 level because total assets grew by 33% over the period, so the higher 2025 profit is spread over more assets.")
replace_text(p, "For a commercial, an ROA of under 1% is regarded as small.", "For a commercial bank, an ROA below 1% is usually considered low.")
p = find("Net Interest Margin indicates")
del_text(p, "A NIM of 1.35% means the bank is generating 1.35% net interest income on its assets.")
append_text(p, " In this report NIM is calculated on total assets, as in the textbook, so it is a proxy for the conventional NIM on average earning assets and gives lower values.")
p = find("NIM followed the rate of interest policy.")
append_text(p, " Deposit costs rose because banks had to offer higher rates to attract deposits when inflation and interest rates were high.")
del_text(find("Net Non-Interest Margin represents"), "An NNIM of 0.14% means that the net non-interest income contributed 0.14% of the total assets for the bank.")
del_text(find("Dhaka Bank PLC had a negative NNIM"), " even though the interest rates on the treasury for investments are high", adj_space=False)
p = find("Net Operating Margin represents")
for s in ["The greater the Net Operating Margin, the more efficiently the bank produces operating profits from the assets.",
          "This bank\u2019s net operating margin is 1.12%.", "This means that 1.12% of the total assets produced operating profit."]:
    del_text(p, s)
replace_text(find("Net Operating Margin represents"),
             "It is calculated by dividing the difference between total operating expenses and total operating revenue by the total assets.",
             "It is calculated as total operating revenue minus total operating expenses (that is, profit before tax), divided by total assets.")
log.append("Net Operating Margin: definition corrected (revenue minus expenses, divided by total assets)")
p = find("EPS shows the profit per share")
for s in ["This is important as it relates to the value for the shareholder in regard to the profitability of the bank and the value returned to the shareholders.",
          "The larger this number, the more the value returned to the shareholders and the more the bank maximizes the profit of the bank.",
          "If the EPS is Tk 1.75, this shows that per share owned by the shareholder, the bank makes Tk 1.75."]:
    del_text(p, s)
replace_para(find("Dhaka Bank PLC\u2019s EPS increased from Tk 2.16"),
             "Dhaka Bank PLC\u2019s EPS decreased from Tk 2.16 in 2021 to Tk 1.24 in 2024 and then rose to Tk 2.54 in 2025, the highest in five years. This happened even though the number of shares increased by 11% because of the 6% stock dividend for 2022 and the 5% stock dividend for 2024. We used the basic EPS from each year\u2019s solo statements. The 2025 annual report restates the 2024 EPS to Tk 1.18 because of the bonus shares issued in 2025 (Tk 1.24 \u00f7 1.05).")
p = find("DPS refers to the dividend per share")
for s in ["This is an achieved benefit and not a potential benefit.", "A DPS of Tk 1.00 means Tk 1.00 is paid as a dividend per share in the bank."]:
    del_text(p, s)
p = find("Cash dividends have caught up with the profits.")
replace_text(p, "The stock dividend for the decreasing years allowed the bank to gain capital and money from the market while also allowing the investor to receive a portion of the bank's profits.",
             "Paying part of the dividend in shares let the bank keep cash and build equity, while investors still received a return.")
p = find("REPS represents the amount of profit retained")
for s in ["This represents how much profit is retained by the bank to be used for growth and future use.",
          "This allows the bank to have more money available for future growth and use.",
          "A REPS of Tk. 0.72 represents the bank retaining Tk. 0.72 from the profit per share."]:
    del_text(p, s)
del_text(find("Dividend payout ratio is defined as"), "Dhaka Bank PLC has a dividend payout ratio showing that 55.43% of the profit is paid out to the investors as dividends.")
replace_para(find("Dhaka Bank PLC has a retention rate between 34% and 58%."),
             "Dhaka Bank PLC\u2019s dividend payout ratio was between 34% and 58%. The lowest payout was in 2022, when half of the dividend was paid in shares, and the highest was in 2023, when the whole dividend was paid in cash. Overall, the payout ratio fell from 55.43% in 2021 to 39.32% in 2025 because profit grew faster than the cash dividend.")
p = find("Retention rate is the percentage of the profit")
for s in ["In the short term this can lead to a poorer satisfaction of the investors, as a smaller amount of the profit will be given out as dividends.",
          "If 44.57% of the profit is retained, then the retention rate equals 44.57%."]:
    del_text(p, s)
del_text(find("The retention rate has increased from 44.57%"), "This is appropriate for a bank with a capital near the minimum, as they should retain more of the profits.")
p = find("The dividend yield ratio represents")
for s in ["This is achieved by transforming DPS into a dividend rate.",
          "Dhaka Bank PLC's Dividend Yield Ratio of 8.57% means that the dividend per share is 8.57% of the market price.",
          "The market price is lower than the dividend."]:
    del_text(p, s)
del_text(find("Net Profit Margin represents the conversion"), "A net profit margin of 9.36% means that 9.36% of the operating revenue for each taka is converted into net income for the bank.")
replace_text(find("Dhaka Bank PLC's net profit margin decreased"), "the majority of the increase in revenue comes from tax, provisions, and interest expense.",
             "most of the extra revenue went to higher interest expense, provisions and tax.")
log.append("Profitability: EPS wording/basis fixed; payout paragraph corrected; ROA, NIM (proxy), DPS, NPM sentences fixed; repeated example sentences removed")

# ---------- Financial risk
del_text(find("These ratios show the financial leverage risk"), "These ratios show what the financial risk is encountered by the bank as well as what the actual risk is encountered by the bank.")
del_text(find("This ratio represents the percentage of assets financed"), "This ratio shows that 93.96% of the assets of the bank are financed by liabilities or debt.")
replace_para(find("Dhaka Bank PLC\u2019s Leverage ratio increased"),
             "Dhaka Bank PLC\u2019s leverage ratio rose from 93.96% in 2021 to a peak of 94.89% in 2024 and then fell slightly to 94.56% in 2025, which is a small improvement. Over the five years, liabilities grew by 33.6% while equity grew by only 19.7%, mainly because deposits rose by 47% and interbank borrowing more than doubled in 2024. This shows that the bank depends heavily on deposits and borrowed funds, so it must manage its funding costs carefully.")
p = find("The equity multiplier is also referred to")
for s in ["An equity multiplier of 16.57 implies that Tk 16.57 of assets are financed by Tk 1 of equity.",
          "The greater the equity multiplier, the greater the use of debt in financing, thus greater leverage risk."]:
    del_text(p, s)
del_text(find("This ratio shows how the company can cover"), "An interest coverage ratio of 1.40 means that the company can cover its interest payment 1.40 times using its income.")
append_text(find("Dhaka Bank PLC\u2019s coverage decreased from 1.40"), " Since interest is a bank\u2019s main cost, this ratio should be read together with NIM, deposit costs and liquidity, not on its own.")
p = find("ICGR is a measure of a bank\u2019s growth")
for s in ["Dhaka Bank PLC has an ICGR of 4.53%.",
          "This implies that the bank can grow its capital 4.53% in a year using only retained earnings (no bonds or new shares are issued)."]:
    del_text(p, s)
npl = [p for p in body.iter(w("p")) if vis(p).strip().startswith("The NPL ratio measures the number of nonperforming loans")]
assert len(npl) == 2
delete_para(npl[0])
p = find("Dhaka Bank PLC\u2019s NPL ratio increased from 3.32%")
replace_text(p, "In the 2025 Annual Report, it demonstrates that this ratio is below the mean for the industry.",
             "The 2025 Annual Report states that this ratio is below the industry average, and it describes non-performing loans as a major problem for Bangladesh\u2019s banking sector in this period.")
log.append("Financial risk: leverage 2025 described as a slight improvement; interest-coverage caution added; duplicate NPL paragraph removed; NPL industry claim attributed to the annual report")

# ---------- Efficiency
p = find("Efficiency ratios show the ability of a bank")
for s in ["These ratios show the efficiency with which the resources (assets, employees, etc.) are used to conduct the operations of the bank.",
          "These ratios are used to evaluate the efficiency of a bank and the ability to manage costs to maintain or increase the ability to produce revenue."]:
    del_text(p, s)
del_text(find("The asset utilization ratio, also known as"), "The asset utilization ratio of 6.55% indicates that the bank earns about Tk 6.55 in operating revenue for every Tk 100 of its assets.")
del_text(find("The Asset Utilization ratio has increased annually"), "A large portion of this also can be attributed to the interest rates.")
replace_para(find("Expense Control Efficiency Ratio:"), "Pre-tax Profit Margin:")
tbl = find("This ratio shows the efficiency with which a bank manages its operating expenses.").getnext()
cell_replace(tbl, "Expense Control Efficiency Ratio", "Pre-tax Profit Margin")
replace_para(find("This ratio shows the efficiency with which a bank manages its operating expenses."),
             "The pre-tax profit margin is net operating income (profit before tax) divided by total operating revenue. It shows how much of each taka of revenue is left as pre-tax profit after interest expense, operating expenses and provisions. A higher ratio is better. Rose and Hudgins (2013) call this ratio \u201cexpense control efficiency\u201d.")
del_text(find("This ratio decreased from 18.74% in 2021"), "The margin was also decreased due to decreased investment income and provisions but was made up in 2025.")
del_text(find("This ratio shows the efficiency with which a bank manages its operating costs"),
         "An operating efficiency ratio of 81.26% shows that for every Tk 100 of operating income the bank spends Tk 81.26 on operating costs. 18.74% of the operating income represents the pre-tax income.")
p = find("This ratio shows the efficiency with which a bank manages its operating costs")
replace_text(p, "This ratio shows the efficiency with which a bank manages its operating costs with respect to its operating income. This ratio is smaller is preferred because it shows that the operating costs represent a smaller portion of the operating income for the bank.",
             "The operating efficiency ratio is total operating expense (interest expense, operating expenses and provisions) divided by total operating revenue (interest income plus non-interest income). It shows how many taka the bank spends to earn each taka of revenue, so a lower ratio is better. It is not the same as the cost-to-income ratio, which uses operating expenses only.")
log.append("Operating Efficiency Ratio: definition now matches the Excel formula; broken sentence fixed")
replace_para(find("The operating efficiency ratio decreased from 81.26%"),
             "The operating efficiency ratio rose from 81.26% in 2021 to 91.07% in 2024 and then fell to 86.60% in 2025. Since a lower ratio is better, efficiency became weaker until 2024 and improved in 2025. Operating costs rose from Tk 4.93 billion to Tk 7.93 billion between 2021 and 2025, but they fell from 22.5% to 17.7% of total revenue. The main problem was interest expense, which rose from 47.4% to 56.2% of total revenue. So the weaker ratio comes from higher funding costs, not from poor cost control.")
p = find("This ratio shows the efficiency with which a bank manages its taxes")
for s in ["A smaller tax management efficiency ratio may show that the bank pays more in taxes.",
          "A larger ratio shows that a smaller percent of the bank's earnings goes towards taxes.",
          "If the ratio equals 49.97%, then approximately 49.97% of earnings before tax represents the net income after taxes."]:
    del_text(p, s)
replace_text(find("The bank retains between 36% and 50%"), "These rates are larger than the effective tax rate for the listed banks due to some loan loss provisions not being tax deductible.",
             "These rates are higher than the 37.5% corporate tax rate for listed banks, probably because some loan loss provisions are not tax deductible.")
p = find("This ratio demonstrates the contribution of an employee")
for s in ["The larger this number, the more productive the employee will be in contributing to the operating profit; in other words, the more productive he/she will be.",
          "The employee productivity ratio for this bank equals Tk. 2,040,000.",
          "This means that per employee approximately Tk. 2,040,000 is added to the operating profit of the bank."]:
    del_text(p, s)
log.append("Efficiency: 'Expense Control Efficiency' renamed Pre-tax Profit Margin (heading, table, chart, definition); operating efficiency paragraph corrected; tax sentence fixed")

# ---------- Market
del_text(find("Market ratios show what the market believes"), "These ratios also show the confidence that investors have in the bank and the relationship between the market and the stock value versus the book value and earnings of the bank.")
del_text(find("This shows the growth and faith placed in the bank."), "A P/E ratio of 6.47 shows that the investor is prepared to put Tk. 6.47 in order to get every Tk earned by the bank.")
p = find("The M/B ratio shows the opinion of the market")
for s in ["This therefore shows the market value of the bank based on the book value of the bank.",
          "The smaller the ratio, the more negative the market feels about the bank.",
          "A M/B ratio of 0.66 shows that the market values the bank at Tk 0.66 per Tk of the book value."]:
    del_text(p, s)
p = find("The P/E ratio for Dhaka Bank PLC has increased")
replace_text(p, "This is due to the share price not increasing as fast as the EPS.", "This happened because EPS fell faster than the share price.")
replace_text(p, "A small P/E like this shows that the potential earning in 2025 is not expected to be sustained by the investors.",
             "A low P/E like this suggests that investors may not expect the 2025 profit level to continue.")
p = find("The ratio has been less than 1 for all the years")
replace_text(p, "This can be due to the lack of trust across the banking sector in 2024\u201325 because of merging several weak banks into a government-owned bank using the Bank Resolution Ordinance, the partial failure to provide provisions in 2024, and also the low capital held by the bank.",
             "The share price fell from Tk 14.00 in 2021 to Tk 11.30 in 2025, even though EPS was higher in 2025. Possible reasons are weak confidence in the whole banking sector in 2024\u201325, when several weak banks were merged under the Bank Resolution Ordinance, the provision shortfall that Dhaka Bank was allowed to defer in 2024, and the bank\u2019s rising leverage.")
log.append("Market: P/E cause corrected; share-price trend added; M/B reasons made balanced")

# ---------- Investors' viewpoint
p = find("EPS and ROE are investor-friendly metrics.")
replace_para(p, "For a potential investor, Dhaka Bank shows both positive and negative signs. On the positive side, earnings recovered in 2025: ROE rose to 11.09%, EPS reached Tk 2.54 and ROA returned to 0.60%. The bank paid a cash dividend every year, and the 10% cash dividend for 2025 gave a dividend yield of 8.85%. Loan quality also improved, as the NPL ratio fell to 3.77%, and the bank holds a large amount of government securities that can be turned into cash.")
new_para_after(p, p, "On the negative side, profit fell sharply in 2024 because of high provisions, which shows that earnings can change quickly. NIM fell to 1.33% in 2025, interest coverage was only 1.24 and the equity multiplier rose to 18.37. The bank also depends on short-term interbank borrowing. The share price fell from Tk 14.00 to Tk 11.30 and traded at 0.49 times book value, so the market is still cautious. An investor would want to see stable provisions and a recovering NIM for a few years before treating the 2025 recovery as lasting.")
log.append("Investors\u2019 viewpoint: rewritten as balanced positives and negatives (no buy/sell advice)")

# ---------- Summary of findings
p = find("The following table displays the trend for each finding")
replace_para(p, "The table below shows the overall direction of each area from 2021 to 2025. Two areas deteriorated (financial risk and market position) and four showed mixed results. No area improved clearly over the whole period, but most indicators recovered in 2025 compared with 2024.")
tbl = p.getnext()
cell_replace(tbl, "Operating efficiency, expense control, tax management", "Operating efficiency, pre-tax profit margin, tax management")
rows = tbl.findall(w("tr")); tpl = rows[-1]
nr = copy.deepcopy(rows[1])   # Liquidity row: same cell styles as a "Mixed" row
for x in nr.iter(w("del")):
    pass
trpr = nr.find(w("trPr"))
if trpr is None:
    trpr = etree.Element(w("trPr")); nr.insert(0, trpr)
trpr.append(mark("ins"))
for tc, val in zip(nr.findall(w("tc")), ["Investors\u2019 viewpoint", "ROE, EPS, dividend yield, NPL ratio", "ROA (flat), P/E, share price", "Mixed"]):
    cp = tc.find(w("p")); rpr = rpr_of(tc)
    for extra in tc.findall(w("p"))[1:]:
        tc.remove(extra)
    for r in list(cp):
        if r.tag != w("pPr"):
            cp.remove(r)
    cp.append(ins_run(val, rpr))
tpl.addnext(nr)
log.append("Summary of Findings: text matches the table; added the Investors\u2019 viewpoint row; renamed pre-tax margin")

# ---------- CAMELS -> CAMELS and Overall Rating
h = find("CAMELS Rating System", nth=1)
replace_para(h, "CAMELS and Overall Rating")
intro = h.getnext()
tblc = intro.getnext(); d1 = tblc.getnext(); d2 = d1.getnext(); a1 = d2.getnext(); a2 = a1.getnext()
assert tblc.tag == w("tbl") and vis(a2).startswith("Overall, the bank has received"), vis(a2)[:40]
replace_para(intro, "CAMELS is the rating system that regulators such as Bangladesh Bank use to judge a bank\u2019s soundness, based on Capital, Asset quality, Management, Earnings, Liquidity and Sensitivity to market risk. Official ratings are confidential, so we made a simple indicative check with public data. Asset quality, management and liquidity looked satisfactory, while capital (equity to total assets fell from 6.04% to 5.44%), earnings (ROA below 1%) and sensitivity to interest rates were weaker. Overall, the bank looks \u2018Fair\u2019 on this check.")
delete_table(tblc); delete_para(d1); delete_para(d2)
replace_para(a1, "For the overall rating, we used the 1\u20135 scale from our lecture (1 = Strong, 2 = Satisfactory, 3 = Fair, 4 = Marginal, 5 = Unsatisfactory) and rated each of the six areas using the Summary of Findings: an area that improved gets 2, a mixed area gets 3 and an area that deteriorated gets 4. This gives liquidity 3, financial risk 4, efficiency 3, profitability 3, market position 4 and investors\u2019 viewpoint 3. The average is 3.3, so Dhaka Bank\u2019s overall rating is 3 (Fair).")
replace_para(a2, "Both this rating and the CAMELS check are our own indicative assessments based on public data, not official Bangladesh Bank ratings.")
log.append("CAMELS: shortened to one paragraph; detailed table and two charts removed; added a rule-based overall rating (3, Fair) from the six areas")

# ---------- Recommendations
RECS = [
    ("Liquidity:", "Interbank borrowing should be reduced step by step and matched with short-term placements, to bring the hot money ratio closer to 1.0. The bank can keep its government securities as a liquidity buffer, but it should not depend on them alone, because their value falls when interest rates rise."),
    ("Financial Risk:", "The equity multiplier rose to 18.37 and interest coverage was only 1.24. The bank should keep more of its profit, keep cash dividends at a moderate level until leverage falls, and lower its funding costs."),
    ("Efficiency:", "The bank controlled its operating costs well, as they fell from 22.5% to 17.7% of revenue. It should continue this and focus on reducing the cost of funds, which is now its main cost problem."),
    ("Profitability:", "Low-cost current and savings deposits fell from 27.3% of total deposits in 2021 to 24.9% in 2025. The bank should collect more of these deposits through payroll, digital and branch services, price its loans at market rates and grow its fee income, which did not increase in 2025. It should also keep the NPL ratio low through careful credit checks and strong loan recovery, so that a year like 2024 does not happen again."),
    ("Market Position:", "The share trades at about half of its book value. Clear and regular information about loan quality, provisions and future plans could help improve market confidence."),
    ("Investors\u2019 Viewpoint:", "Shareholders value a steady return. A clear and stable dividend policy, together with steady profits, would make the share more attractive to investors."),
    ("Overall Rating:", "Both the overall rating and the CAMELS check show \u2018Fair\u2019 performance. To move towards \u2018Satisfactory\u2019, the bank should focus on its weaker areas: funding costs, leverage and the stability of its earnings."),
]
old_items = []
p = find("Based on the above analysis, the following are recommendations")
q = p.getnext()
while q is not None and q.tag == w("p") and vis(q).strip() and ":" in vis(q)[:25]:
    old_items.append(q); q = q.getnext()
assert len(old_items) == 7, len(old_items)
for (lab, txt), op in zip(RECS, old_items):
    replace_para(op, txt, label=lab)
log.append("Recommendations: reorganised around the six areas plus one overall-rating point")

# ---------- Conclusion
CON_OLD = ["Dhaka Bank PLC\u2019s performance between 2021 and 2025 was uneven.", "However, the recovery rests on lower provisions",
           "The indicative CAMELS assessment supports this picture"]
CON_NEW = [
    "Dhaka Bank PLC\u2019s performance between 2021 and 2025 was mixed. Profitability fell until 2024, when an 80% rise in provisions for loans cut net profit to Tk 1.25 billion. In 2025 the bank recovered well, with ROE of 11.09%, EPS of Tk 2.54 and a lower NPL ratio of 3.77%. Revenue per taka of assets improved every year, and operating costs were kept under control.",
    "However, some challenges remain. Interest expense grew faster than interest income, so NIM fell to 1.33% and interest coverage stayed low at 1.24. Leverage was higher than in 2021, the bank still depends on short-term interbank borrowing, and the market values the share at about half of its book value.",
    "Our overall rating of 3 (Fair), supported by the indicative CAMELS check, sums up this picture: the bank is profitable and its loan quality has improved, but its funding costs, leverage and earnings stability still need work. If the bank keeps more of its profit, attracts cheaper deposits and keeps its loan quality under control, its performance should become more stable in the coming years.",
]
for o, n in zip(CON_OLD, CON_NEW):
    replace_para(find(o), n)
log.append("Conclusion: rewritten with the overall rating")

# ---------- References
p = find("Dhaka Bank PLC. (2022")
new_para_after(p.getprevious(), p, "Bangladesh Bank. (2022\u20132024). Monetary policy statements. https://www.bb.org.bd")
log.append("References: added Bangladesh Bank monetary policy statements")

# ---------- Appendix
p = find("An Excel file (Dhaka_Bank_FIN464_Excel.xlsx) is included")
replace_text(p, "the indicative CAMELS indicators, and the bank\u2019s solo balance sheets", "and the bank\u2019s solo balance sheets")
replace_text(p, "The tables below are taken directly from the Data, Ratios and CAMELS sheets of that file.", "Appendix A and B are taken directly from the Data and Ratios sheets of that file.")
tb = find("Appendix B: Summary of Ratios").getnext()
cell_replace(tb, "Expense Control Efficiency Ratio", "Pre-tax Profit Margin")
hc = find("Appendix C: Indicative CAMELS Indicators")
pb = hc.getprevious(); tc_ = hc.getnext(); src = tc_.getnext()
delete_para(pb); delete_para(hc); delete_table(tc_); delete_para(src)
log.append("Appendix: Appendix C (CAMELS indicators) removed; pre-tax margin renamed in Appendix B; Excel description fixed")

# ---------- TOC entry text
for p in body.iter(w("p")):
    st = p.find(f"{w('pPr')}/{w('pStyle')}")
    if st is not None and st.get(w("val")).startswith("TOC"):
        for t in p.iter(w("t")):
            if t.text == "CAMELS Rating System":
                t.text = "CAMELS and Overall Rating"

tree.write(path, xml_declaration=True, encoding="UTF-8", standalone=True)
shutil.copy(CHART, f"{DOC}/word/media/image23.png")
shutil.copy(CHART.replace("c21.png", "c19.png"), f"{DOC}/word/media/image20.png")  # ICGR chart: was the old definition (8.06%…10.52%)
print("\n".join(log))
