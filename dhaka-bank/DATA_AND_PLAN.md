# Dhaka Bank PLC: FIN464 Ratio Analysis, 2021–2025

**Scope:** the calculations only. The Excel workbook copies the sample's layout (`Data` → `Ratios` → `Balance Sheets` → `Income Statements` → `CAR`).
**Basis:** the **bank's own (solo) statements, not the consolidated ones**, as in the sample. Taka are full amounts unless marked.
**Years:** 2021, 2022, 2023, 2024, 2025. The bank's financial year ends on 31 December. These are the assignment's "2020-21 … 2024-25" periods.

---

## 1. Sources (all from dhakabank.com.bd and verified)

| Year | Annual Report (solo Balance Sheet / P&L, PDF page) | Capital adequacy (Basel III, solo) |
|---|---|---|
| 2021 | [AR 2021](https://dhakabank.com.bd/wp-content/uploads/2022/06/DBL-Annual-Report-2021_Final.pdf), p.145 / p.147 | AR p.304 · [Basel III 2021](https://dhakabank.com.bd/wp-content/uploads/2022/04/Disclosure-on-Risk-Based-Capital-Adequacy-Basel-III_2021.pdf) |
| 2022 | [AR 2022](https://dhakabank.com.bd/wp-content/uploads/2023/05/Dhaka-Bank-Limited_Annual-Report_2022.pdf), p.202 / p.204 | AR p.348 · [Basel III 2022](https://dhakabank.com.bd/wp-content/uploads/2023/05/Disclosure-on-Risk-Based-Capital-Basel-III-for-the-year-ended-December-2022-Updated.pdf) |
| 2023 | [AR 2023](https://dhakabank.com.bd/wp-content/uploads/2024/06/Dhaka-Bank-Annual-Report-2023.pdf), p.245 / p.247 | AR p.387 · [Basel III 2023](https://dhakabank.com.bd/wp-content/uploads/2024/05/DISCLOSURES-ON-RISK-BASED-CAPITAL-ADEQUACY-BASEL-III-FOR-THE-YEAR-ENDED-DEC-2023-v2.pdf) |
| 2024 | [AR 2024](https://dhakabank.com.bd/wp-content/uploads/2025/07/Dhaka-Bank-Annual-Report-2024-v2.pdf), p.317 / p.319 | AR p.466 · [Basel III 2024](https://dhakabank.com.bd/wp-content/uploads/2025/07/DISCLOSURES-ON-RISK-BASED-CAPITAL-ADEQUACY-BASEL-III-FOR-THE-YEAR-ENDE.pdf) |
| 2025 | [AR 2025](https://dhakabank.com.bd/wp-content/uploads/2026/06/Dhaka-Bank-Annual-Report-2025.pdf), p.312 / p.314 | AR p.458 · [Basel III 2025](https://dhakabank.com.bd/wp-content/uploads/2026/05/Disclosures-on-Risk-Based-Capital-Adequacy-Basel-III-for-the-year-2025.pdf) |

The market price, employee count and dividend % come from the **"Five Years' Financial Progress"** table (AR 2025, p.64; matches earlier ARs).

---

## 2. The `Data` sheet: every input needed

| # | Item | 2021 | 2022 | 2023 | 2024 | 2025 | Where it comes from |
|---|---|---:|---:|---:|---:|---:|---|
| 1 | Net Income (PAT) | 2,055,727,658 | 1,659,842,961 | 1,731,648,640 | 1,250,919,229 | 2,687,777,122 | P&L – Net Profit after Taxation |
| 2 | Total Assets | 335,351,203,372 | 346,556,213,151 | 378,639,199,155 | 431,459,062,275 | 445,206,064,429 | Balance Sheet |
| 3 | Total Liabilities | 315,109,355,297 | 325,783,508,342 | 356,852,908,676 | 409,420,895,312 | 420,975,874,641 | Balance Sheet |
| 4 | Equity Capital | 20,241,848,075 | 20,772,704,809 | 21,786,290,479 | 22,038,166,963 | 24,230,189,788 | Total Shareholders' Equity |
| 5 | Interest Income | 14,913,888,936 | 16,210,256,283 | 21,156,171,842 ¹ | 27,820,122,395 | 31,114,793,942 | P&L Note 22 |
| 6 | Interest Expense | 10,394,221,944 | 12,801,155,909 | 14,445,489,297 ¹ | 20,603,872,077 | 25,202,416,822 | P&L Note 23 |
| 7 | Non-Interest Income | 7,038,811,332 | 10,062,452,699 | 7,814,925,988 | 10,814,962,122 | 13,769,414,126 | Investment income + Commission/exchange/brokerage + Other op. income |
| 8 | Non-Interest Expense (Total Operating Expenses) | 4,930,616,274 | 6,576,205,416 | 6,374,063,695 | 7,425,540,848 | 7,927,889,121 | P&L (b) |
| 9 | Provision for Loan Loss (PLL) | 2,022,909,960 | 3,174,074,774 | 3,827,009,782 | 6,885,319,959 | 5,505,830,802 | Provision against loans & advances |
| 10 | Total Provisions | 2,513,732,358 | 2,999,892,777 | 4,033,135,882 | 7,155,300,950 | 5,740,193,940 | P&L (d), used in row 8+10 ² |
| 11 | Common Stock (Cash) Dividend | 1,139,549,704 | 569,774,852 | 1,006,602,238 | 503,301,119 | 1,056,932,349 | Cash % declared × paid-up capital |
| | *Cash / Stock dividend declared* | *12% / –* | *6% / 6%* | *10% / –* | *5% / 5%* | *10% / –* | |
| 12 | Market Price Per Share (৳) | 14.00 | 13.20 | 12.50 | 10.90 | 11.30 | 5-yr summary (year-end DSE) |
| 13 | No. of Full-Time Employees | 2,012 | 1,975 | 1,989 | 1,979 | 2,145 | 5-yr summary |
| 14 | No. of Shares Outstanding | 949,624,753 | 949,624,753 | 1,006,602,238 | 1,006,602,238 | 1,056,932,349 | Paid-up capital ÷ ৳10 |
| 15 | Cash & Dues from Other Banks | 42,049,466,812 | 28,122,678,858 | 41,960,365,501 | 23,946,079,694 | 27,088,544,254 | Cash (hand + BB) + Balance with other banks/FIs |
| 16 | Investments in Securities | 49,124,077,080 | 53,369,835,960 | 50,886,481,131 | 99,337,607,035 | 116,969,197,099 | Balance Sheet Note 6 |
| 17 | Liquid Portion of Securities | 38,596,716,627 | 44,012,496,595 | 42,660,199,827 | 91,677,063,427 | 108,454,322,401 | Government securities (Note 6.1) |
| 18 | Total Loans | 215,458,643,693 | 239,685,748,429 | 256,187,206,406 | 268,985,049,741 | 276,121,395,585 | Loans, advances & lease/investments |
| 19 | Miscellaneous Assets | 14,114,146,537 | 16,156,425,152 | 20,610,223,185 | 26,830,848,557 | 16,851,741,339 | Other assets |
| 20 | Money Market Assets | 27,861,041,163 | 14,982,011,051 | 28,091,837,152 | 9,321,938,359 | 8,904,949,743 | Money at call + Balance with other banks/FIs ³ |
| 21 | Money Market Liabilities | 44,565,190,826 | 35,385,087,024 | 23,473,817,095 | 50,164,399,998 | 33,074,335,223 | Borrowings from other banks/FIs |
| 22 | Retained Earnings | 1,631,778,599 | 1,725,490,083 | 1,587,997,681 | 1,591,305,480 | 2,549,011,496 | Surplus in P&L account |
| 23 | Total Deposits | 230,417,348,446 | 243,427,305,558 | 282,079,254,245 | 299,530,946,326 | 338,844,369,587 | Deposits and other accounts |

**`CAR` sheet (solo):**

| | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---:|---:|---:|---:|---:|
| CRAR | 14.65% | 14.12% | 15.04% | 13.41% | 13.39% |
| Tier-1 Capital to RWA | 9.09% | 9.51% | 9.91% | 8.63% | 8.59% |
| Tier-2 Capital to RWA | 5.56% | 4.61% | 5.13% | 4.78% | 4.80% |
| Total RWA (৳ crore) | 21,389.86 | 22,490.67 | 23,274.96 | 26,486.11 | 29,023.74 |
| CET-1 / AT-1 / Tier-2 capital (৳ crore) | 1,943.26 / – / 1,190.18 | 1,997.46 / 142.00 / 1,036.98 | 2,106.42 / 200.00 / 1,193.41 | 2,085.50 / 200.00 / 1,265.20 | 2,293.35 / 200.00 / 1,393.56 |

Regulatory minimum: 10% CRAR + 2.5% conservation buffer = **12.5%**.

### Notes on the data
1. **2023 restatement:** the 2024 Annual Report restated 2023 interest income and expense from 21,511,974,195 and 14,801,291,650 to the figures shown. Net interest income is unchanged. We use the restated (latest audited) figures. Mention this in *Limitations*.
2. **Non-interest expense:** the sample used operating expenses + PLL only. Using **total provisions** instead makes the calculated "Net Operating Income" equal the bank's reported Profit Before Tax exactly. This is checked for all 5 years. Recommended.
3. **Money market assets:** the sample doesn't define this. For Dhaka Bank we take *money at call + placements with other banks/FIs* over *borrowings from banks/FIs*. This follows the Rose & Hudgins hot-money ratio.
4. **2024 Tier-2 amount:** the 2024 Annual Report prints the solo Tier-2 capital as ৳2,285.50 crore, which is a typo. The Basel III 2024 disclosure gives ৳1,265.20 crore, which reconciles to 4.78% and 13.41%.
5. **Restated EPS:** the bank's own EPS (e.g. 2024 = ৳1.18) is restated for later stock dividends. Our EPS uses shares at each year-end, the same as the sample, so 2024 = ৳1.24. Note this in the report.

---

## 3. Ratio list (same 27 as the sample, plus CAR)

| Group | Ratios (formula) |
|---|---|
| **Liquidity** | Cash Position (15/2) · Liquid Securities (17/2) · Capacity (18/2) · Hot Money (20/21) |
| **Profitability** | ROE (1/4) · ROA (1/2) · NIM ((5−6)/2) · NNIM ((7−8−10)/2) · Net Operating Margin (NOI/2) · EPS (1/14) · DPS (11/14) · REPS (EPS−DPS) · Payout (DPS/EPS) · Retention (1−Payout) · Dividend Yield (DPS/12) · Net Profit Margin (1/(5+7)) |
| **Financial Risk** | Leverage (3/2) · Equity Multiplier (2/4) · Interest Coverage ((NOI+6)/6) · ICGR (22/4) |
| **Efficiency** | Asset Utilization ((5+7)/2) · Expense Control (NOI/Revenue) · Operating Efficiency ((6+8+10)/Revenue) · Tax Mgmt (1/NOI) · Employee Productivity (NOI/13) |
| **Market** | P/E (12/EPS) · Market-to-Book (12/BVPS), BVPS = 4/14 |
| **Capital Adequacy** | CRAR · Tier-1 · Tier-2 (from Basel III disclosure) |

### Preview of the results (calculated from the data above)

| Ratio | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---:|---:|---:|---:|---:|
| Cash Position | 12.54% | 8.11% | 11.08% | 5.55% | 6.08% |
| Liquid Securities | 11.51% | 12.70% | 11.27% | 21.25% | 24.36% |
| Capacity | 64.25% | 69.16% | 67.66% | 62.34% | 62.02% |
| Hot Money | 0.63 | 0.42 | 1.20 | 0.19 | 0.27 |
| ROE | 10.16% | 7.99% | 7.95% | 5.68% | 11.09% |
| ROA | 0.61% | 0.48% | 0.46% | 0.29% | 0.60% |
| NIM | 1.35% | 0.98% | 1.77% | 1.67% | 1.33% |
| NNIM | −0.12% | 0.14% | −0.68% | −0.87% | 0.02% |
| Net Operating Margin | 1.23% | 1.12% | 1.09% | 0.80% | 1.35% |
| EPS (৳) | 2.16 | 1.75 | 1.72 | 1.24 | 2.54 |
| DPS (৳) | 1.20 | 0.60 | 1.00 | 0.50 | 1.00 |
| Payout | 55.4% | 34.3% | 58.1% | 40.2% | 39.3% |
| Dividend Yield | 8.57% | 4.55% | 8.00% | 4.59% | 8.85% |
| Net Profit Margin | 9.36% | 6.32% | 5.98% | 3.24% | 5.99% |
| Leverage | 93.96% | 94.01% | 94.25% | 94.89% | 94.56% |
| Equity Multiplier | 16.57 | 16.68 | 17.38 | 19.58 | 18.37 |
| Interest Coverage | 1.40 | 1.30 | 1.29 | 1.17 | 1.24 |
| ICGR | 8.06% | 8.31% | 7.29% | 7.22% | 10.52% |
| Asset Utilization | 6.55% | 7.58% | 7.65% | 8.95% | 10.08% |
| Expense Control | 18.74% | 14.83% | 14.22% | 8.93% | 13.40% |
| Operating Efficiency | 81.26% | 85.17% | 85.78% | 91.07% | 86.60% |
| Tax Mgmt Efficiency | 49.97% | 42.61% | 42.05% | 36.25% | 44.69% |
| Employee Productivity (৳) | 2,044,796 | 1,972,382 | 2,070,593 | 1,743,492 | 2,803,594 |
| P/E | 6.47 | 7.55 | 7.27 | 8.77 | 4.44 |
| Market-to-Book | 0.66 | 0.60 | 0.58 | 0.50 | 0.49 |

Net Profit Margin matches the bank's own published figures exactly, which confirms the inputs.
The story in one line: **2024 was the low point** (loan-loss provisions of ৳6.9 bn), and 2025 recovered strongly (PAT +115%). Capital adequacy stays above 12.5% but is getting thin, and the market price is well below book value.

---

## 4. Plan

1. **Build the Excel file** (`Dhaka_Bank_FIN464_Excel.xlsx`), using the same sheets as the sample:
   - `Data`: rows 1–23 above, as hard values. Derived rows (NII, Net Non-Int Income, Total Op. Revenue/Expense, NOI, BVPS) are **live formulas**.
   - `Ratios`: all 27 ratios as formulas pointing to `Data`, formatted as % or ×.
   - `CAR`: the solo capital table for each year (typed in, plus screenshots).
   - `Balance Sheets` / `Income Statements`: screenshots of the solo statement pages listed in §1.
   - A chart per ratio (bar or line), ready to paste into the Word report.
2. **Cross-check:** A = L + E, NOI = reported PBT, and NPM = the bank's published figures (already passing).
3. **Hand-off:** a short "trend + reason" note per ratio, e.g. "ROA fell in 2024 because PLL jumped 80%". The writers can expand these into the Findings & Analysis section.

### Decisions for you (defaults are already applied above)
- Years: **2021–2025, 5 years** (the sample only did 4).
- Solo vs consolidated: **solo** (as in the sample).
- Non-interest expense: **opex + total provisions** (the sample used opex + PLL only).
- 2023 figures: **restated** (latest audited) figures.

---

## 5. Status

- [x] Data collected and verified
- [x] `Dhaka_Bank_FIN464_Excel.xlsx` built (rebuild with `python build_excel.py <screenshots_dir> Dhaka_Bank_FIN464_Excel.xlsx`)
