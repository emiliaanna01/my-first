# Correction Log: Dhaka_Bank_FIN464_Excel.xlsx

All sheets, names, layout, charts and screenshots are kept: Data, Ratios, Balance Sheets, Income Statements, Charts, CAMELS, Sources & Notes. No original source figure was changed, and no capital adequacy (CAR, Tier 1/Tier 2, Basel) item was added. Every formula was recalculated: 296 formulas, 0 errors.

## 1. Methodology decision: Rose & Hudgins textbook basis

An interim version tried average-balance ROE/ROA, NIM on average earning assets, and renamed Expense Control Efficiency. It was **reverted** so the workbook follows the course textbook, matches the sample workbook, and agrees with the figures in the group's report:

| Ratio | Formula used | 2021 → 2025 |
|---|---|---|
| ROE | Net income ÷ year-end equity | 10.16% → 11.09% |
| ROA | Net income ÷ year-end total assets | 0.61% → 0.60% |
| NIM | Net interest income ÷ total assets (Rose & Hudgins definition) | 1.35% → 1.33% |
| ICGR | ROE × retention rate (= (NI − cash dividend) ÷ equity) | 4.53% → 6.73% |
| Expense Control Efficiency | NOI ÷ total operating revenue (Rose & Hudgins name), with a note saying it is a pre-tax profit margin | 18.74% → 13.40% |

Notes under the Ratios table explain the year-end basis and the NIM definition. They also mention the earning-assets alternative used in practice.

## 2. Added (all from the audited reports)

- **Rows 51–52: EPS reference rows.**
  - Row 51 is the basic EPS printed in each year's own P&L: 2.16, 1.75, 1.72, 1.24, 2.54. The old row was labelled "restated" but mixed bases.
  - Row 52 is the restated EPS from the following year's report: 2.16, 1.65, 1.72, 1.18, and blank for 2025.
- **Row 56: EPS check.** Calculated − reported = 0 in all five years.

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

- All ratios use year-end balances, not averages: the course method, applied consistently.
- NIM uses total assets as in the textbook, so it is lower than an earning-assets NIM would be.
- 2025 has no restated EPS yet, because the 2026 Annual Report doesn't exist.
- Bangladesh Bank's official CAMELS ratings are confidential, so the CAMELS ratings are the group's judgement.

## 5. Effect on the report

The ratio values are the same as those quoted in the group's report, so no report figures need to change.
