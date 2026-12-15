// Report text for the Dhaka Bank PLC FIN464 project.
// Ratio entries: [chart/index name, display heading, definition paragraph, trend paragraph(s)].

exports.execSummary = [
  "This report analyses the financial performance of Dhaka Bank PLC from 2021 to 2025 using ratio analysis. It covers liquidity, profitability, financial risk, efficiency, market position, capital adequacy and the investor's point of view. All figures come from the bank's audited solo financial statements and Basel III capital disclosures.",
  "Dhaka Bank's performance weakened from 2021 to a low point in 2024 and recovered strongly in 2025. Return on equity fell from 10.16% to 5.68% in 2024, when loan-loss provisions rose 80% to Tk 6.89 billion, then rose to 11.09% in 2025. EPS reached a five-year high of Tk 2.54 in 2025, and the NPL ratio fell from 5.33% to 3.77%. Revenue per taka of assets rose from 6.55% to 10.08% as interest rates climbed.",
  "The recovery has three weak spots. First, interest costs rose faster than interest income, so the net interest margin fell back to 1.33% and interest coverage thinned to 1.24 times. Second, the bank became more leveraged: its equity multiplier rose from 16.57 to 18.37 times and its capital adequacy ratio (CRAR) fell from 14.65% to 13.39%, less than one percentage point above the 12.5% requirement. Third, liquidity shifted from cash and interbank placements into government securities, and the hot money ratio stayed below 1.0 in four of the five years.",
  "The market has not rewarded the recovery. The share price fell from Tk 14.00 to Tk 11.30, the P/E ratio fell to 4.44 and the share traded at 0.49 times book value in 2025. The bank should rebuild capital through retained earnings, grow low-cost deposits to protect its margin and reduce its reliance on interbank borrowing. For investors, the share is a value case to monitor rather than a clear buy.",
];

exports.introduction = [
  "This report evaluates the financial performance of Dhaka Bank PLC, a conventional commercial bank listed on the Dhaka Stock Exchange, over the five years from 2021 to 2025. It uses ratios calculated from the bank's annual reports to assess six aspects of performance: liquidity, financial risk, efficiency, profitability, market position and the investor's point of view. Capital adequacy under Basel III is also assessed, because it is central to a bank's solvency.",
  "The aim is to show whether the bank's performance improved or deteriorated during the period and to explain why. The report first describes the bank and the method used. It then presents each ratio with a five-year table and chart, followed by its interpretation and the reasons behind its trend. It ends with recommendations for the bank's management and for investors, and an overall conclusion.",
];

exports.overview = [
  "Dhaka Bank was incorporated as a public limited company on 6 April 1995 under the Companies Act, 1994, and began banking operations on 5 July 1995. It was founded by a group of entrepreneurs led by Mr. Mirza Abbas Uddin Ahmed. The bank was listed on the Dhaka and Chittagong Stock Exchanges in 2000 and now trades as Dhaka Bank PLC (DSE code: DHAKABANK).",
  "The bank offers corporate, SME, retail and Islamic banking, together with treasury, trade finance and offshore banking services. At the end of 2025 it operated 117 branches (including 2 Islamic banking branches), 36 sub-branches, 3 SME service centres, 2 offshore banking units, 75 ATMs, 5 ADMs and 45 CRMs. It has two subsidiaries: Dhaka Bank Securities Limited, a stock brokerage with 7 branches, and Dhaka Bank Investment Limited, which carries out merchant banking.",
  "At 31 December 2025 the bank had total assets of Tk 445.21 billion, deposits of Tk 338.84 billion, loans and advances of Tk 276.12 billion and 2,145 employees. Emerging Credit Rating Limited (ECRL) rated the bank AA+ for the long term and ST-1 for the short term, with a stable outlook. The bank's vision is \"Excellence in Banking\", and its mission is to be the premier financial institution in the country, providing high-quality products and services backed by the latest technology and highly motivated people.",
];

exports.methodology = {
  intro: "This section describes the research design, data sources and analytical framework used to evaluate Dhaka Bank PLC.",
  parts: [
    ["Research Design", "The study is descriptive and uses time-series analysis. It presents the bank's performance through financial ratios and follows each ratio over five years (2021 to 2025) to identify trends, improvements and concerns."],
    ["Data Collection", "The analysis uses secondary data only. Financial figures come from the bank's audited solo (bank-only) financial statements in its Annual Reports for 2021 to 2025. Capital adequacy figures come from the bank's Disclosures on Risk Based Capital (Basel III). Year-end market prices, employee numbers and non-performing loan ratios come from the Five Years' Financial Progress table in the 2025 Annual Report. All documents were downloaded from the bank's official website."],
    ["Analytical Framework", "The ratios follow the bank performance framework of Rose and Hudgins (2013) used in this course, grouped as follows:"],
  ],
  bullets: [
    "Liquidity ratios: the bank's ability to meet withdrawals and short-term obligations.",
    "Profitability ratios: the returns generated for shareholders and the value delivered per share.",
    "Financial risk ratios: the bank's reliance on debt and its ability to service it.",
    "Efficiency ratios: how well the bank uses its assets and controls its costs.",
    "Market ratios: how investors value the bank's earnings and equity.",
    "Capital adequacy ratios: capital strength relative to risk-weighted assets under Basel III.",
  ],
  closing: [
    "All ratios use year-end balances and were calculated in Microsoft Excel; the workbook is submitted with this report. Non-interest expense includes operating expenses and all provisions, so that net operating income equals the bank's reported profit before tax. Money market assets are money at call plus balances with other banks, and money market liabilities are borrowings from banks and financial institutions. Liquid securities are government treasury bills and bonds. Dividends are the cash dividends declared for each year. For 2023, interest income and expense are the restated figures shown in the 2024 Annual Report.",
  ],
};

exports.limitations = [
  "The study has several limitations. First, it analyses Dhaka Bank alone and does not compare it with other banks or an industry benchmark, so it cannot show whether the bank performed better or worse than its peers. Second, five years is a short period, and an unusual year such as 2024 can strongly influence the direction of a trend. Third, the ratios use year-end balances, which may not represent average conditions during the year. Fourth, the analysis does not fully account for external factors such as inflation, changes in interest-rate policy and Bangladesh Bank regulations, although these are mentioned where they help explain a trend. Finally, the figures are taken as published; later restatements, such as the restatement of 2023 interest figures, could change some results.",
];

exports.findingsIntro = "The findings are presented by category. For each ratio, a table and chart show the five-year values, followed by the definition of the ratio and an explanation of its trend.";

exports.groups = [
  {
    title: "Liquidity Ratios",
    intro: "Liquidity ratios measure the bank's ability to meet deposit withdrawals and other short-term obligations. Dhaka Bank's liquidity changed shape over the period: cash fell as a share of assets while holdings of government securities more than doubled.",
    ratios: [
      ["Cash Position Indicator", "Cash Position Indicator",
        "The cash position indicator is cash in hand plus balances with Bangladesh Bank and other banks, divided by total assets. It shows how much of the bank's assets are immediately available to meet withdrawals. A higher ratio means more ready cash, but also more assets that earn little or nothing.",
        ["The ratio fell from 12.54% in 2021 to 6.08% in 2025, with its lowest point of 5.55% in 2024. Cash and bank balances fell from Tk 42.05 billion to Tk 27.09 billion while total assets grew 33%. The sharpest change came in 2024, when balances with other banks dropped from Tk 27.69 billion to Tk 5.42 billion as funds were moved into government securities. Immediate cash cover is therefore thinner, but the money went into other liquid assets rather than leaving the bank."]],
      ["Liquid Securities Indicator", "Liquid Securities Indicator",
        "The liquid securities indicator is government securities (treasury bills and bonds) divided by total assets. It shows how much the bank could raise by selling securities or using them for repo, instead of borrowing or calling in loans. A higher ratio means stronger liquidity.",
        ["The ratio more than doubled, from 11.51% to 24.36%. Government securities grew 2.8 times, from Tk 38.60 billion to Tk 108.45 billion, with most of the jump in 2024 (from Tk 42.66 billion to Tk 91.68 billion), when treasury yields were high and loan demand was weak. This more than offsets the fall in cash: cash plus government securities rose from 24.0% to 30.4% of total assets."]],
      ["Capacity Ratio", "Capacity Ratio",
        "The capacity ratio is total loans divided by total assets. Loans are the bank's least liquid assets, so a lower ratio means more room to meet unexpected cash demands. However, loans are also the main source of interest income, so a very low ratio reduces earnings.",
        ["The ratio rose to a peak of 69.16% in 2022, when loans grew 11.2%, and then fell every year to 62.02% in 2025. Loan growth slowed to 6.9% in 2023, 5.0% in 2024 and 2.7% in 2025, while deposits grew 13.1% in 2025 alone. The bank placed new deposits in securities rather than new loans. This improved liquidity but limits future interest income."]],
      ["Hot Money Ratio", "Hot Money Ratio",
        "The hot money ratio is money market assets (money at call plus placements with other banks) divided by money market liabilities (borrowings from banks and financial institutions). A ratio of 1.0 is the minimum acceptable level; below 1.0, the bank's volatile short-term borrowings exceed its own short-term placements.",
        ["The ratio was below 1.0 in four of the five years. 2023 was the only exception (1.20), when the bank cut its borrowings to Tk 23.47 billion while its placements with other banks rose to Tk 27.69 billion. In 2024 borrowings more than doubled to Tk 50.16 billion and placements fell to Tk 5.42 billion, pushing the ratio down to 0.19. The large holding of government securities, which can be pledged for repo, softens this risk, but the hot money ratio remains the weakest point of the bank's liquidity."]],
    ],
  },
  {
    title: "Profitability Ratios",
    intro: "Profitability ratios show how effectively the bank generates earnings from its equity, assets and operations. Dhaka Bank's profitability followed a U-shape. Net profit after tax fell from Tk 2.06 billion in 2021 to Tk 1.25 billion in 2024, mainly because of a Tk 6.89 billion provision against bad loans, and then rose 115% to Tk 2.69 billion in 2025.",
    ratios: [
      ["Return on Equity (ROE)", "Return on Equity (ROE)",
        "ROE is net income divided by shareholders' equity. It is the return the bank earns for its owners on each taka of their capital and the most important profitability measure for a commercial bank.",
        ["ROE fell from 10.16% in 2021 to 5.68% in 2024 and then nearly doubled to 11.09% in 2025, the best result of the period. Equity grew slowly, from Tk 20.24 billion to Tk 24.23 billion, so ROE moved almost entirely with net income. The 2024 dip reflects heavy provisioning rather than weak operations: profit before provisions actually rose 30% that year."]],
      ["Return on Assets (ROA)", "Return on Assets (ROA)",
        "ROA is net income divided by total assets. It shows how much profit management earns from every taka of assets.",
        ["ROA followed the same path as ROE, falling from 0.61% to 0.29% in 2024 and recovering to 0.60% in 2025. Unlike ROE, it only returned to its 2021 level, because assets grew 33% over the period and the higher 2025 profit was spread over a much larger balance sheet. An ROA below 1% is generally considered modest for a commercial bank."]],
      ["Net Interest Margin (NIM)", "Net Interest Margin (NIM)",
        "NIM is net interest income (interest earned minus interest paid) divided by total assets. It measures the spread the bank earns on its core lending and deposit business.",
        ["NIM moved with interest-rate policy. In 2022 it fell to 0.98% because interest expense rose 23% while interest income rose only 9% under the 9% lending-rate cap. After Bangladesh Bank removed the cap in mid-2023, loan yields rose and NIM reached its peak of 1.77% that year. In 2025 it slipped to 1.33% as interest expense rose 22% against interest income growth of 12%, and net interest income fell 18% to Tk 5.91 billion."]],
      ["Net Non Interest Margin (NNIM)", "Net Non-Interest Margin (NNIM)",
        "NNIM is non-interest income minus non-interest expense (operating costs plus provisions), divided by total assets. It shows whether fee, commission and investment income cover the bank's overheads and provisions.",
        ["NNIM was negative in 2021, 2023 and 2024, when operating costs and provisions exceeded non-interest income. The worst year was 2024 (-0.87%), when total provisions reached Tk 7.16 billion. It was positive in 2022 thanks to a jump in commission and exchange income to Tk 5.95 billion, and turned slightly positive again in 2025 as investment income rose 50% to Tk 8.93 billion on high treasury yields."]],
      ["Net Operating Margin", "Net Operating Margin",
        "The net operating margin is net operating income (profit before tax) divided by total assets. It combines the interest and non-interest margins into one measure of pre-tax profitability.",
        ["The margin slid from 1.23% in 2021 to 0.80% in 2024 and then rose to a five-year high of 1.35% in 2025. Profit before tax fell from Tk 4.11 billion to Tk 3.45 billion and then rose to Tk 6.01 billion. The 2025 improvement had two sources: higher non-interest income more than offset the weaker interest margin, and provisions fell by Tk 1.42 billion."]],
      ["Earnings Per Share (EPS)", "Earnings Per Share (EPS)",
        "EPS is net income divided by the number of ordinary shares outstanding at year-end. It is the profit attributable to each share.",
        ["EPS fell from Tk 2.16 in 2021 to Tk 1.24 in 2024 and then rose to Tk 2.54 in 2025, the highest of the period. This came despite an 11% increase in the number of shares from the 6% stock dividend for 2022 and the 5% stock dividend for 2024. The bank's own published EPS is restated for later bonus shares (for example, Tk 1.18 for 2024); this report uses each year's actual year-end share count."]],
      ["Dividend Per Share (DPS)", "Dividend Per Share (DPS)",
        "DPS is the cash dividend declared for the year divided by the number of shares outstanding. It is the cash each shareholder receives per share.",
        ["The cash dividend moved with profits. It was cut from 12% (Tk 1.20) for 2021 to 6% for 2022 and 5% for 2024; in both of those weaker years part of the dividend was paid in shares instead. It was 10% (Tk 1.00) for 2023 and again for 2025. Paying stock dividends in weak years let the bank conserve cash and capital while still rewarding shareholders."]],
      ["Retained Earnings Per Share (REPS)", "Retained Earnings Per Share (REPS)",
        "REPS is EPS minus DPS: the part of each share's earnings that the bank keeps to build capital.",
        ["REPS ranged between Tk 0.72 and Tk 1.15 from 2021 to 2024 and then jumped to Tk 1.54 in 2025. This rise is the main reason equity grew by Tk 2.19 billion in 2025. Retained profit is the bank's cheapest source of new capital, which matters given its thin capital adequacy margin."]],
      ["Dividend Payout Ratio", "Dividend Payout Ratio",
        "The dividend payout ratio is DPS divided by EPS. It shows the share of earnings paid out to shareholders in cash.",
        ["The payout ratio ranged from 34% to 58%. It was lowest in 2022, when half of the dividend was paid in shares, and highest in 2023, when the whole dividend was paid in cash. It fell from 55.43% in 2021 to 39.32% in 2025 because earnings grew faster than the dividend."]],
      ["Retention Rate", "Retention Rate",
        "The retention rate is one minus the payout ratio: the share of earnings kept in the business.",
        ["The retention rate rose from 44.57% in 2021 to 60.68% in 2025, mirroring the fall in payout. Keeping more profit is a sensible choice for a bank whose capital ratio is close to the regulatory minimum."]],
      ["Dividend Yield Ratio", "Dividend Yield Ratio",
        "The dividend yield is DPS divided by the year-end market price per share. It is the cash return an investor buying at that price would receive.",
        ["The yield was high throughout, between 4.55% and 8.85%, because the share price is low relative to the dividend. It reached 8.85% in 2025, when a Tk 1.00 dividend was declared on a share priced at Tk 11.30. A high yield caused by a falling share price signals low market confidence rather than generous payouts."]],
      ["Net Profit Margin", "Net Profit Margin",
        "The net profit margin is net income divided by total operating revenue (interest income plus non-interest income). It shows how much of each taka of revenue the bank keeps as profit after all costs and tax.",
        ["The margin fell from 9.36% in 2021 to 3.24% in 2024 and recovered to 5.99% in 2025, still well below its 2021 level. Revenue more than doubled, from Tk 21.95 billion to Tk 44.88 billion, mainly because interest rates rose, but most of the increase went to higher interest expense, provisions and tax rather than to profit."]],
    ],
  },
  {
    title: "Financial Risk Ratios",
    intro: "Financial risk ratios assess the bank's reliance on borrowed funds and its ability to service them. Dhaka Bank's financial risk rose over the period: assets grew 33% while equity grew only 20%, and interest costs rose much faster than earnings.",
    ratios: [
      ["Leverage Ratio", "Leverage Ratio",
        "The leverage ratio is total liabilities divided by total assets. It shows the share of assets funded by deposits and borrowings rather than by shareholders. A lower ratio means less financial risk.",
        ["The ratio edged up from 93.96% to a peak of 94.89% in 2024 and eased to 94.56% in 2025. Banks always carry high leverage, so the change is small, but it moved in the wrong direction. Liabilities grew 33.6% while equity grew 19.7%, driven by a 47% rise in deposits and, in 2024, a doubling of interbank borrowing."]],
      ["Equity Multiplier", "Equity Multiplier",
        "The equity multiplier is total assets divided by shareholders' equity. It shows how many taka of assets each taka of equity supports. A higher multiplier raises ROE when the bank is profitable but also magnifies losses.",
        ["The multiplier rose from 16.57 in 2021 to 19.58 in 2024 and fell back to 18.37 in 2025. The 2024 jump came because assets grew 14% while equity grew just 1.2%, as low profits and dividend payouts added almost no capital. At 18.37, a loss equal to about 5.4% of assets would wipe out the bank's entire equity."]],
      ["Interest Coverage Ratio", "Interest Coverage Ratio",
        "The interest coverage ratio is net operating income plus interest expense, divided by interest expense. It shows how many times the bank's earnings before interest and tax cover its interest bill.",
        ["Coverage fell from 1.40 in 2021 to 1.17 in 2024 and recovered only to 1.24 in 2025. Interest expense rose 2.4 times, from Tk 10.39 billion to Tk 25.20 billion, as the bank paid more for deposits in a rising-rate environment, while pre-tax profit grew only 46%. The cushion is thin: a further rise in deposit costs that loan yields do not match could push coverage close to 1.0."]],
      ["Internal Capital Growth Rate (ICGR)", "Internal Capital Growth Rate (ICGR)",
        "The internal capital growth rate is measured here, as in the course framework, as retained earnings divided by shareholders' equity. It indicates how much of the bank's capital is generated internally from undistributed profit.",
        ["The ratio stayed between 7.2% and 8.3% from 2021 to 2024 and rose to 10.52% in 2025, as retained earnings increased from Tk 1.59 billion to Tk 2.55 billion. Retained profit is the only way to add capital without issuing new shares or bonds. The 2025 improvement helped, but it was not enough to stop the capital adequacy ratio from falling."]],
      ["NPL to Total Loans", "Supplementary: Non-Performing Loan (NPL) Ratio",
        "The NPL ratio is classified (non-performing) loans divided by total loans and advances, as reported by the bank. It is not one of the core ratios but helps explain the provisioning that drove the profitability trend.",
        ["The NPL ratio rose from 3.32% in 2021 to 5.33% in 2024, when non-performing loans reached Tk 14.34 billion, and fell to 3.77% in 2025 as non-performing loans dropped 27% to Tk 10.40 billion. This explains both the heavy provisions of 2024 and their reduction in 2025. The 2025 Annual Report notes that this ratio is well below the industry average."]],
    ],
  },
  {
    title: "Efficiency Ratios",
    intro: "Efficiency ratios measure how well the bank uses its assets and controls its expenses. Dhaka Bank earned much more revenue per taka of assets, but kept less of it. The pressure came from interest expense rather than from overheads.",
    ratios: [
      ["Asset Utilization Ratio", "Asset Utilization Ratio",
        "Asset utilization is total operating revenue (interest plus non-interest income) divided by total assets. It measures how much revenue the bank generates from each taka of assets.",
        ["The ratio rose every year, from 6.55% to 10.08%. Revenue more than doubled while assets grew 33%. Higher loan yields after the lending-rate cap was removed and high treasury yields both lifted revenue. This is the clearest improvement in the analysis, although much of it reflects the interest-rate environment rather than management action."]],
      ["Expense Control Efficiency Ratio", "Expense Control Efficiency Ratio",
        "The expense control efficiency ratio is net operating income divided by total operating revenue. It shows the share of revenue left as pre-tax profit after all expenses and provisions. A higher ratio is better.",
        ["The ratio fell from 18.74% in 2021 to 8.93% in 2024 and recovered to 13.40% in 2025. Interest expense grew faster than revenue throughout, and in 2024 provisions absorbed 18.5% of revenue. Lower provisions and strong investment income restored part of the margin in 2025, but it remains below its 2021 level."]],
      ["Operating Efficiency Ratio", "Operating Efficiency Ratio",
        "The operating efficiency ratio is total operating expense (interest expense, operating costs and provisions) divided by total operating revenue. It shows how many taka the bank spends to earn one taka of revenue, so a lower ratio is better.",
        ["The ratio worsened from 81.26% to 91.07% in 2024 and improved to 86.60% in 2025. Interest expense rose from 47.4% to 56.2% of revenue, while operating costs fell from 22.5% to 17.7% of revenue. The deterioration is therefore a funding-cost problem, not a failure of cost control."]],
      ["Tax Management Efficiency Ratio", "Tax Management Efficiency Ratio",
        "The tax management efficiency ratio is net income divided by net profit before tax. It shows the share of pre-tax profit the bank keeps after tax. A higher ratio is better.",
        ["The bank kept between 36% and 50% of its pre-tax profit, implying effective tax rates of 50% to 64%. These are well above the 37.5% corporate tax rate for listed banks, most likely because part of the loan-loss provisions is not tax-deductible. The worst year was 2024 (36.25%), when tax of Tk 2.20 billion was charged on pre-tax profit of Tk 3.45 billion; the ratio improved to 44.69% in 2025 as provisions fell."]],
      ["Employee Productivity Ratio", "Employee Productivity Ratio",
        "Employee productivity is net operating income (pre-tax profit) divided by the number of full-time employees. It measures the profit generated per employee.",
        ["Productivity was steady at about Tk 2.0 million per employee from 2021 to 2023, fell to Tk 1.74 million in 2024 and reached a five-year high of Tk 2.80 million in 2025, even though headcount rose by 166 to 2,145. The 2024 dip reflects provisioning rather than lower staff output."]],
    ],
  },
  {
    title: "Market Ratios",
    intro: "Market ratios show how investors value the bank's earnings and equity. The market did not reward Dhaka Bank's recovery: the share price fell 19%, from Tk 14.00 at the end of 2021 to Tk 11.30 at the end of 2025, while EPS rose 17%.",
    ratios: [
      ["Price-to-Earnings Ratio", "Price-to-Earnings Ratio (P/E)",
        "The P/E ratio is the market price per share divided by EPS. It shows how much investors pay for each taka of annual earnings, and therefore how confident they are in future earnings.",
        ["P/E rose from 6.47 to 8.77 in 2024, but not because investors became more optimistic: EPS fell faster than the share price. In 2025 EPS doubled while the price rose only 3.7%, from Tk 10.90 to Tk 11.30, so P/E fell to 4.44. A P/E this low suggests investors doubt that the 2025 profit level will last."]],
      ["Market-to-Book Ratio", "Market-to-Book Ratio (M/B)",
        "The market-to-book ratio is the market price per share divided by book value per share (equity per share). A ratio below 1.0 means the market values the bank at less than the accounting value of its equity.",
        ["The ratio was below 1.0 in every year and fell from 0.66 to 0.49, while book value per share rose from Tk 21.32 to Tk 22.93. Investors are discounting the bank's reported equity. Likely reasons include the sector-wide loss of confidence in private banks during 2024 and 2025, when several weak banks were merged into a state-overseen institution under the Bank Resolution Ordinance, the provision shortfall the bank deferred in 2024, and its thin capital margin."]],
    ],
  },
];

exports.car = {
  intro: "Capital adequacy ratios measure the bank's capital strength relative to its risk-weighted assets (RWA), and therefore its ability to absorb losses and remain solvent. Bangladesh Bank requires a minimum CRAR of 10% plus a capital conservation buffer of 2.5%, a total of 12.5%. Dhaka Bank met the requirement every year, but its margin narrowed: RWA grew 36% while regulatory capital grew 24%.",
  ratios: [
    ["Total Capital to RWA (CRAR)", "Total Capital to Risk-Weighted Assets Ratio (CRAR)",
      "CRAR is total regulatory capital (Tier-1 plus Tier-2) divided by risk-weighted assets. It measures the bank's ability to absorb losses arising from credit, market and operational risk.",
      ["CRAR rose to a peak of 15.04% in 2023, when capital grew 10% against RWA growth of 3.5%. It then fell to 13.41% in 2024, when RWA grew 13.8% but capital grew only 1.5% because profit was low, and to 13.39% in 2025. The 2025 surplus over the 12.5% requirement was only about Tk 259 crore. The 2024 figure was also helped by Bangladesh Bank allowing the bank to defer a provision shortfall of Tk 499.98 crore; the 2025 Annual Report states that no shortfall remained at the end of 2025."]],
    ["Tier-1 Capital to RWA", "Tier-1 Capital to RWA",
      "Tier-1 (core) capital consists of paid-up capital, statutory reserve and retained earnings, plus Additional Tier-1 instruments such as perpetual bonds. It is the capital that absorbs losses while the bank continues operating.",
      ["Tier-1 rose from 9.08% in 2021 to 9.91% in 2023, then fell to 8.63% in 2024 and 8.59% in 2025. Additional Tier-1 perpetual bonds of Tk 142 crore (2022) and Tk 200 crore (from 2023) supported the ratio; without them, common equity alone covered 7.90% of RWA in 2025. Tier-1 remains above the 6% minimum, but core capital is not keeping pace with the growth in risk assets."]],
    ["Tier-2 Capital to RWA", "Tier-2 Capital to RWA",
      "Tier-2 (supplementary) capital consists mainly of general provisions and subordinated bonds. It absorbs losses only in liquidation, so it is regarded as lower-quality capital.",
      ["Tier-2 fell from 5.56% to 4.80%. Tier-2 capital grew 17%, from Tk 1,190 crore to Tk 1,394 crore, while RWA grew 36%. A smaller Tier-2 share means a higher-quality capital mix, but here it also means a thinner total cushion, because Tier-1 did not grow enough to replace it."]],
  ],
};

exports.investors = [
  "From an investor's perspective, the key measures are ROE, ROA, EPS and P/E. ROE and EPS reached their best levels of the period in 2025 (11.09% and Tk 2.54), and ROA returned to its 2021 level of about 0.60%. On these measures the bank's earning power has recovered. Yet the share traded at only 4.44 times earnings and 0.49 times book value at the end of 2025, with a dividend yield of 8.85%.",
  "On paper the share looks cheap, but the discount reflects real risks. Capital is close to the regulatory floor, which may lead to further stock dividends or new capital that dilutes existing shareholders. Rising deposit costs are squeezing the lending margin, and interest coverage is thin. The 2024 provisioning shows how quickly loan problems can erase profit, although the fall in the NPL ratio to 3.77% in 2025 is encouraging. An investor should treat Dhaka Bank as a value case to monitor rather than a clear buy, and watch for two signals: stable provisions and a rising CRAR.",
];

exports.summaryTable = [
  ["Liquidity", "Liquid securities, capacity ratio", "Cash position, hot money ratio", "Mixed"],
  ["Profitability", "ROE, EPS, net operating margin, retention", "ROA (flat), NIM, net profit margin, DPS", "Mixed"],
  ["Financial risk", "Internal capital growth rate", "Leverage, equity multiplier, interest coverage", "Deteriorating"],
  ["Efficiency", "Asset utilization, employee productivity", "Operating efficiency, expense control, tax management", "Mixed"],
  ["Market position", "Dividend yield", "P/E, market-to-book", "Deteriorating"],
  ["Capital adequacy", "None", "CRAR, Tier-1, Tier-2", "Deteriorating"],
];

exports.recommendations = {
  intro: "Based on the findings, the following recommendations are made for Dhaka Bank PLC:",
  items: [
    ["Liquidity", "The bank should reduce its reliance on interbank borrowing, which left the hot money ratio at 0.27 in 2025, by matching short-term placements more closely with short-term borrowings. The large holding of government securities is a useful buffer, but it should be kept within limits that protect the bank from losses if interest rates rise."],
    ["Profitability", "The net interest margin is under pressure from deposit costs. Low-cost current and savings deposits fell from 27.3% of total deposits in 2021 to 24.9% in 2025, so the bank should grow these deposits through its branch, digital and payroll channels. It should also price loans fully under the market-based lending rate and grow fee income, which was flat in 2025."],
    ["Asset Quality", "The fall in the NPL ratio from 5.33% to 3.77% should be protected through strict credit appraisal, early monitoring of stressed loans and active recovery. Another year like 2024 would erase most of the bank's profit."],
    ["Capital Adequacy", "With CRAR only 0.89 percentage points above the requirement, the bank should strengthen capital before expanding risk assets further. It can retain more earnings, issue further subordinated or perpetual bonds, and reduce risk weights by improving collateral and lending more to rated corporate borrowers."],
    ["Efficiency", "The bank controlled its operating costs well; operating expenses fell from 22.5% to 17.7% of revenue. It should continue this discipline and focus on reducing funding costs, which are now the main source of inefficiency."],
    ["Market Position", "The share trades at half its book value. Clear communication with investors about asset quality, capital plans and a consistent dividend policy could help close part of this gap."],
  ],
};

exports.conclusion = [
  "Dhaka Bank PLC's performance between 2021 and 2025 was uneven. Profitability weakened steadily until 2024, when an 80% rise in loan-loss provisions cut profit after tax to Tk 1.25 billion, and then recovered strongly in 2025, when ROE reached 11.09%, EPS Tk 2.54 and the NPL ratio fell to 3.77%. Revenue generation improved throughout, and the bank controlled its overheads well.",
  "However, the recovery rests on lower provisions and high treasury yields rather than a stronger lending margin. Interest costs grew faster than interest income, leverage increased, and capital adequacy fell to 13.39%, close to the 12.5% requirement. Liquidity moved from cash into government securities, and the bank remained dependent on interbank borrowing. The market has responded by valuing the bank at half its book value.",
  "Overall, Dhaka Bank is a mid-sized, profitable bank whose earning power has recovered but whose risk profile has risen. Its priorities should be to rebuild capital, protect its margin through cheaper funding and keep asset quality under control. If it succeeds, the market's low valuation leaves room for a re-rating.",
];

exports.references = [
  ["Bangladesh Bank. (2014). ", "Guidelines on risk based capital adequacy: Revised regulatory capital framework for banks in line with Basel III", ". Bangladesh Bank.", null],
  ["Dhaka Bank PLC. (2022–2026). ", "Annual reports 2021–2025", ". ", "https://dhakabank.com.bd/financial-statements-reports/"],
  ["Dhaka Bank PLC. (2022–2026). ", "Disclosures on risk based capital (Basel III), 2021–2025", ". ", "https://dhakabank.com.bd/disclosures-on-risk-based-capital/"],
  ["Rose, P. S., & Hudgins, S. C. (2013). ", "Bank management & financial services", " (9th ed.). McGraw-Hill.", null],
];
