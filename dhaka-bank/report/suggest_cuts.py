"""Mark suggested word-count cuts as tracked deletions (author "Claude") in the group report.

Usage: python suggest_cuts.py <unpacked_docx_dir>
Only deletes whole sentences/clauses (no rewording), so each cut can be accepted or rejected in Word.
"""
import copy, sys
from lxml import etree

DOC = sys.argv[1]
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
w = lambda t: f"{{{W}}}{t}"
XS = "{http://www.w3.org/XML/1998/namespace}space"
AUTHOR, DATE = "Claude", "2026-12-20T12:00:00Z"
path = f"{DOC}/word/document.xml"
tree = etree.parse(path); body = tree.getroot().find(w("body"))
next_id = [7000]

# (paragraph starts with, text to delete) ; text is deleted together with one adjoining space
CUTS = [
    # Introduction / Methodology / Limitations: filler and repetition
    ("This report also aims to create", "Then the numbers will be explored."),
    ("This report also aims to create", "Finally, the results of the use of the ratios will be presented, showing the trend of each ratio from 2021 to 2025 to indicate the trends of the performance of the bank."),
    ("This report also aims to create", "Finally, using these results, some recommendations will be provided: suggestions for what the bank could do to improve areas of its financial performance and what a potential investor could infer from the results of this."),
    ("This report also aims to create", "These recommendations should then take the results and turn them into practical outcomes rather than just numbers."),
    ("This section will elaborate on the research methodology", "This section will elaborate on the research methodology followed in the financial analysis of Dhaka Bank PLC regarding research design, data collection, analysis, and constraints."),
    ("For the present analysis, only secondary data", "The data regarding the financial ratios are obtained from the public information provided by the bank."),
    ("For the present analysis, only secondary data", "These are proven and reliable sources of data."),
    ("A time series analysis was performed on each ratio", "When a textbook formula is used, it is mentioned in the corresponding area."),
    ("A time series analysis was performed on each ratio", "For instance, the calculation for the internal capital growth rate equals ICGR = ROE × retention rate (Rose & Hudgins, 2013)."),
    ("Few limitations were found in this study.", "No statements can be made as to whether the bank is performing strong or weak in comparison to the other commercial banks or the industry."),
    # Liquidity
    ("A low cash cover means", "A low cash cover means more assets are not earning anything or very little, which also means less liquid cash is available."),
    ("Liquid securities refer to", "The larger this ratio, the greater the liquidity."),
    ("Capacity is equal to total loans", "However, loans also provide the most interest revenue."),
    ("Capacity is equal to total loans", "A very small capacity ratio would also result in less revenue."),
    ("The hot money ratio is defined as", "This occurred for less than one in one out of four of the five years."),
    ("The hot money ratio is defined as", "The hot money ratio for 2024 therefore equals 0.19 (Tk 5.42 billion + Tk 3.90 billion in money market assets divided by Tk 50.16 billion in borrowings)."),
    # Profitability
    ("Profitability ratios are the most important ratios", "These ratios also represent whether the bank is capable of managing costs and producing a profitable return over the long term."),
    ("Net Interest Margin indicates", "A NIM of 1.35% means the bank is generating 1.35% net interest income on its assets."),
    ("Net Non-Interest Margin represents", "An NNIM of 0.14% means that the net non-interest income contributed 0.14% of the total assets for the bank."),
    ("Dhaka Bank PLC had a negative NNIM", " even though the interest rates on the treasury for investments are high"),
    ("Net Operating Margin represents", "The greater the Net Operating Margin, the more efficiently the bank produces operating profits from the assets."),
    ("Net Operating Margin represents", "This bank’s net operating margin is 1.12%."),
    ("Net Operating Margin represents", "This means that 1.12% of the total assets produced operating profit."),
    ("EPS shows the profit per share", "This is important as it relates to the value for the shareholder in regard to the profitability of the bank and the value returned to the shareholders."),
    ("EPS shows the profit per share", "The larger this number, the more the value returned to the shareholders and the more the bank maximizes the profit of the bank."),
    ("EPS shows the profit per share", "If the EPS is Tk 1.75, this shows that per share owned by the shareholder, the bank makes Tk 1.75."),
    ("DPS refers to the dividend per share", "This is an achieved benefit and not a potential benefit."),
    ("DPS refers to the dividend per share", "A DPS of Tk 1.00 means Tk 1.00 is paid as a dividend per share in the bank."),
    ("REPS represents the amount of profit retained", "This represents how much profit is retained by the bank to be used for growth and future use."),
    ("REPS represents the amount of profit retained", "This allows the bank to have more money available for future growth and use."),
    ("REPS represents the amount of profit retained", "A REPS of Tk. 0.72 represents the bank retaining Tk. 0.72 from the profit per share."),
    ("Dividend payout ratio is defined as", "Dhaka Bank PLC has a dividend payout ratio showing that 55.43% of the profit is paid out to the investors as dividends."),
    ("Retention rate is the percentage of the profit", "In the short term this can lead to a poorer satisfaction of the investors, as a smaller amount of the profit will be given out as dividends."),
    ("Retention rate is the percentage of the profit", "If 44.57% of the profit is retained, then the retention rate equals 44.57%."),
    ("The retention rate has increased from 44.57%", "This is appropriate for a bank with a capital near the minimum, as they should retain more of the profits."),
    ("The dividend yield ratio represents", "This is achieved by transforming DPS into a dividend rate."),
    ("The dividend yield ratio represents", "Dhaka Bank PLC's Dividend Yield Ratio of 8.57% means that the dividend per share is 8.57% of the market price."),
    ("The dividend yield ratio represents", "The market price is lower than the dividend."),
    ("Net Profit Margin represents the conversion", "A net profit margin of 9.36% means that 9.36% of the operating revenue for each taka is converted into net income for the bank."),
    # Financial risk
    ("These ratios show the financial leverage risk", "These ratios show what the financial risk is encountered by the bank as well as what the actual risk is encountered by the bank."),
    ("This ratio represents the percentage of assets financed", "This ratio shows that 93.96% of the assets of the bank are financed by liabilities or debt."),
    ("Dhaka Bank PLC’s Leverage ratio increased", "This decrease is, however, in the wrong direction since banks tend to be highly leveraged."),
    ("The equity multiplier is also referred to", "An equity multiplier of 16.57 implies that Tk 16.57 of assets are financed by Tk 1 of equity."),
    ("The equity multiplier is also referred to", "The greater the equity multiplier, the greater the use of debt in financing, thus greater leverage risk."),
    ("This ratio shows how the company can cover", "An interest coverage ratio of 1.40 means that the company can cover its interest payment 1.40 times using its income."),
    ("ICGR is a measure of a bank’s growth", "Dhaka Bank PLC has an ICGR of 4.53%."),
    ("ICGR is a measure of a bank’s growth", "This implies that the bank can grow its capital 4.53% in a year using only retained earnings (no bonds or new shares are issued)."),
    # Efficiency
    ("Efficiency ratios show the ability of a bank", "These ratios show the efficiency with which the resources (assets, employees, etc.) are used to conduct the operations of the bank."),
    ("Efficiency ratios show the ability of a bank", "These ratios are used to evaluate the efficiency of a bank and the ability to manage costs to maintain or increase the ability to produce revenue."),
    ("The asset utilization ratio, also known as", "The asset utilization ratio of 6.55% indicates that the bank earns about Tk 6.55 in operating revenue for every Tk 100 of its assets."),
    ("The Asset Utilization ratio has increased annually", "A large portion of this also can be attributed to the interest rates."),
    ("This ratio shows the efficiency with which a bank manages its operating expenses.", "An expense control ratio of 18.74% shows that 81.26% of operating revenue is used for operating expenses, while 18.74% remains."),
    ("This ratio decreased from 18.74% in 2021", "The margin was also decreased due to decreased investment income and provisions but was made up in 2025."),
    ("This ratio shows the efficiency with which a bank manages its operating costs", "An operating efficiency ratio of 81.26% shows that for every Tk 100 of operating income the bank spends Tk 81.26 on operating costs. 18.74% of the operating income represents the pre-tax income."),
    ("This ratio shows the efficiency with which a bank manages its taxes", "A smaller tax management efficiency ratio may show that the bank pays more in taxes."),
    ("This ratio shows the efficiency with which a bank manages its taxes", "A larger ratio shows that a smaller percent of the bank's earnings goes towards taxes."),
    ("This ratio shows the efficiency with which a bank manages its taxes", "If the ratio equals 49.97%, then approximately 49.97% of earnings before tax represents the net income after taxes."),
    ("This ratio demonstrates the contribution of an employee", "The larger this number, the more productive the employee will be in contributing to the operating profit; in other words, the more productive he/she will be."),
    ("This ratio demonstrates the contribution of an employee", "The employee productivity ratio for this bank equals Tk. 2,040,000."),
    ("This ratio demonstrates the contribution of an employee", "This means that per employee approximately Tk. 2,040,000 is added to the operating profit of the bank."),
    # Market
    ("Market ratios show what the market believes", "These ratios also show the confidence that investors have in the bank and the relationship between the market and the stock value versus the book value and earnings of the bank."),
    ("This shows the growth and faith placed in the bank.", "A P/E ratio of 6.47 shows that the investor is prepared to put Tk. 6.47 in order to get every Tk earned by the bank."),
    ("The M/B ratio shows the opinion of the market", "This therefore shows the market value of the bank based on the book value of the bank."),
    ("The M/B ratio shows the opinion of the market", "The smaller the ratio, the more negative the market feels about the bank."),
    ("The M/B ratio shows the opinion of the market", "A M/B ratio of 0.66 shows that the market values the bank at Tk 0.66 per Tk of the book value."),
    ("EPS and ROE are investor-friendly metrics.", "These metrics show a recovery in the earning ability of the bank."),
    ("EPS and ROE are investor-friendly metrics.", "The dividend yield was 8.85%."),
]


def runs_with_text(p):
    out = []
    for r in p.iter(w("r")):
        if r.getparent().tag == w("del"):
            continue
        t = r.find(w("t"))
        if t is not None and t.text:
            out.append(r)
    return out


def split_run(r, at):
    """Split run r so that its text is divided at character `at`; returns (left, right)."""
    t = r.find(w("t")); s = t.text
    right = copy.deepcopy(r)
    t.text = s[:at]; t.set(XS, "preserve")
    rt = right.find(w("t")); rt.text = s[at:]; rt.set(XS, "preserve")
    r.addnext(right)
    return r, right


def track_delete(p, target):
    full = "".join(r.find(w("t")).text for r in runs_with_text(p))
    i = full.find(target)
    assert i >= 0, ("not found", target[:60], full[:60])
    j = i + len(target)
    if j < len(full) and full[j] == " ":
        j += 1                       # take the following space
    elif i > 0 and full[i - 1] == " ":
        i -= 1                       # sentence at paragraph end: take the preceding space
    # split runs at i and j
    for cut in (j, i):
        pos = 0
        for r in runs_with_text(p):
            L = len(r.find(w("t")).text)
            if pos < cut < pos + L:
                split_run(r, cut - pos); break
            pos += L
    pos, targets = 0, []
    for r in runs_with_text(p):
        L = len(r.find(w("t")).text)
        if pos >= i and pos + L <= j:
            targets.append(r)
        pos += L
    for r in targets:                # wrap each run in place, so document order never changes
        d = etree.Element(w("del")); d.set(w("id"), str(next_id[0])); next_id[0] += 1
        d.set(w("author"), AUTHOR); d.set(w("date"), DATE)
        r.addprevious(d)
        r.find(w("t")).tag = w("delText")
        d.append(r)
    return len(target.split())


def paragraphs():
    return [p for p in body.iter(w("p"))]


def ptext(p):
    return "".join(p.itertext())


saved = 0
for start, target in CUTS:
    cands = [p for p in paragraphs() if ptext(p).strip().startswith(start) and target.strip() in "".join(
        (r.find(w("t")).text or "") for r in runs_with_text(p))]
    assert len(cands) >= 1, ("paragraph not found", start, target[:50])
    saved += track_delete(cands[0], target.strip() if not target.startswith(" ") else target)

# duplicated NPL definition: the copy that is NOT directly under the NPL heading
dups = [p for p in paragraphs() if ptext(p).strip().startswith("The NPL ratio measures the number of nonperforming loans")]
assert len(dups) == 2
p = dups[0]
n = len(ptext(p).split())
d = etree.Element(w("del")); d.set(w("id"), str(next_id[0])); next_id[0] += 1
d.set(w("author"), AUTHOR); d.set(w("date"), DATE)
rs = runs_with_text(p); rs[0].addprevious(d)
for r in rs:
    r.find(w("t")).tag = w("delText"); d.append(r)
ppr = p.find(w("pPr"))
rpr = ppr.find(w("rPr"))
if rpr is None:
    rpr = etree.SubElement(ppr, w("rPr"))
md = etree.Element(w("del")); md.set(w("id"), str(next_id[0])); next_id[0] += 1
md.set(w("author"), AUTHOR); md.set(w("date"), DATE); rpr.insert(0, md)
saved += n

tree.write(path, xml_declaration=True, encoding="UTF-8", standalone=True)
print(f"{len(CUTS) + 1} tracked deletions, about {saved} words")
