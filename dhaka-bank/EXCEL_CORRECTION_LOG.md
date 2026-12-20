# Correction Log: Dhaka_Bank_FIN464_Excel.xlsx

All sheets, names, layout, charts and screenshots are kept: Data, Ratios, Balance Sheets, Income Statements, Charts, CAMELS, Sources & Notes. No original source figure was changed, and no capital adequacy (CAR, Tier 1/Tier 2, Basel) item was added. Every formula was recalculated: 323 formulas, 0 errors.

## 1. Formulas corrected

| Ratio | Before | After | Effect, 2021 → 2025 |
|---|---|---|---|
| ROE | Net income ÷ year-end equity | Net income ÷ **average equity** | 10.16% → 11.09% becomes **10.53% → 11.62%** |
| ROA | Net income ÷ year-end total assets | Net income ÷ **average total assets** | 0.61% → 0.60% becomes **0.65% → 0.61%** |
| NIM | NII ÷ total assets | NII ÷ **average earning assets** (bank-reported) | 1.35% → 1.33% becomes **1.70% → 1.59%** (peak 2.21% in 2023) |
| ICGR | (NI − dividend) ÷ year-end equity | **ROE × retention rate** (Rose & Hudgins) | 4.53% → 6.73% becomes **4.69% → 7.05%** |
| Expense Control Efficiency | NOI ÷ revenue | **Renamed "Pre-tax Profit Margin"**; the formula is correct and unchanged | values unchanged (18.74% → 13.40%) |

The chart titles update automatically with the new names and values.

## 2. New data added (all taken from the audited reports, nothing estimated)

All on the Data sheet:

- **Rows 51–52: EPS reference rows.**
  - Row 51 is the basic EPS printed in each year's own P&L: 2.16, 1.75, 1.72, 1.24, 2.54. The old row was labelled "restated" but mixed bases.
  - Row 52 is the restated EPS from the following year's report: 2.16, 1.65, 1.72, 1.18, and blank for 2025.
- **Row 56: new check.** Calculated EPS − reported EPS = 0 in all five years.
- **Rows 58–64: average-balance inputs.**
  - Opening (31 Dec 2020) total assets Tk 295,337,226,676 and equity Tk 18,792,153,885, from the AR 2021 solo comparatives.
  - Bank-reported earning assets for 2020–2025 (Tk 247,418m to Tk 383,221m), from the five-year summaries.

## 3. Reviewed and kept (with documentation)

- **EPS (including 2024: Tk 1.24 vs Tk 1.18).**
  - Every share increase in 2021–2025 was a bonus issue. So under IAS 33, weighted-average shares equal year-end shares, and the workbook's EPS equals each year's audited basic EPS exactly.
  - Tk 1.18 is the 2025 Annual Report restating 2024 for the 5% bonus shares issued in 2025: 1.24 ÷ 1.05 = 1.18.
  - The as-reported basis is kept so that EPS, DPS, P/E (year-end price), payout and retention all use the same share count. Restated values are shown for reference.
- **Interest Coverage:** the formula is correct. A note now says it is not a stand-alone measure of strength and should be read together with NIM, funding costs and liquidity.
- **CAMELS:** the six scores (3, 2, 2, 3, 2, 3) and the 2.5 average are verified, and they are unchanged after the ROA and NIM corrections.
  - New cell: "Overall indicative rating" = `ROUND(2.5)` = **3 (Fair)**.
  - Stated rule: an average halfway between two ratings is rounded to the less favourable one.
  - Disclaimer added: indicative academic assessment, not an official Bangladesh Bank rating. Capital is measured by equity to assets only.
- **All 27 charts:** each one checked against its ratio row (titles, data ranges, years). There are 0 mismatches, and the ICGR chart reads the same cells as the ICGR calculation. The year axis was switched to a text reference so Excel always labels it 2021–2025.
- **Other ratios:** formulas, cell references, 2021–2025 consistency and formats were all checked, and no errors were found.
  - Liquidity ratios, NNIM, Net Operating Margin, DPS, payout, retention, yield, NPM, leverage, equity multiplier, asset utilization, operating efficiency, tax management, employee productivity, P/E, M/B.
  - The capacity ratio note now says loans are gross (provisions are held in other liabilities).

## 4. Limitations that remain

- Liquidity, leverage, equity multiplier, margins and market ratios use year-end balances, the standard course method. Only ROE, ROA and NIM use averages.
- Earning assets are the bank's own reported totals. The annual reports don't publish a component breakdown, so the figure can't be rebuilt independently. AR 2021 prints the 2020 value as 247,417 and later reports as 247,418; the later figure is used.
- 2025 has no restated EPS yet, because the 2026 Annual Report doesn't exist.
- Bangladesh Bank's official CAMELS ratings are confidential, so the CAMELS ratings are the group's judgement.

## 5. Knock-on effect on the report

The report quotes the old ROE, ROA, NIM and ICGR values, and uses "Expense Control Efficiency" as a heading. Update those figures and the heading in the Word file to match the workbook.
