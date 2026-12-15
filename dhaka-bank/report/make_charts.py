"""Render one PNG chart per ratio from the workbook (values recalculated by LibreOffice)."""
import json, sys, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from openpyxl import load_workbook

XLSX, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
plt.rcParams.update({"font.family": "Liberation Serif", "font.size": 10})
BLUE, GREY, REF = "#5B9BD5", "#7F7F7F", "#C00000"
YEARS = ["2021", "2022", "2023", "2024", "2025"]

wb = load_workbook(XLSX, data_only=True)
rs = wb["Ratios"]
vals = {}
for row in rs.iter_rows(min_row=4, max_row=33):
    if row[1].value:
        vals[row[1].value] = [row[i].value for i in range(2, 7)]
# supplementary: NPL ratio from AR 2025 five-year summary (not in workbook ratios)
vals["NPL to Total Loans"] = [0.0332, 0.0508, 0.0488, 0.0533, 0.0377]

FMT = {"pct": lambda v: f"{v*100:.2f}%", "x": lambda v: f"{v:.2f}", "tk": lambda v: f"Tk {v:.2f}",
       "bdt": lambda v: f"Tk {v/1e6:.2f}m"}
LINE = {"Return on Equity (ROE)", "Return on Assets (ROA)", "Earnings Per Share (EPS)",
        "Price-to-Earnings Ratio", "Market-to-Book Ratio"}
SPEC = {  # name: (fmt, reference value, reference label)
 "Cash Position Indicator": ("pct", None, None), "Liquid Securities Indicator": ("pct", None, None),
 "Capacity Ratio": ("pct", None, None), "Hot Money Ratio": ("x", 1.0, "Minimum acceptable = 1.0"),
 "Return on Equity (ROE)": ("pct", None, None), "Return on Assets (ROA)": ("pct", None, None),
 "Net Interest Margin (NIM)": ("pct", None, None), "Net Non Interest Margin (NNIM)": ("pct", None, None),
 "Net Operating Margin": ("pct", None, None), "Earnings Per Share (EPS)": ("tk", None, None),
 "Dividend Per Share (DPS)": ("tk", None, None), "Retained Earnings Per Share (REPS)": ("tk", None, None),
 "Dividend Payout Ratio": ("pct", None, None), "Retention Rate": ("pct", None, None),
 "Dividend Yield Ratio": ("pct", None, None), "Net Profit Margin": ("pct", None, None),
 "Leverage Ratio": ("pct", None, None), "Equity Multiplier": ("x", None, None),
 "Interest Coverage Ratio": ("x", 1.0, "1.0 = interest just covered"),
 "Internal Capital Growth Rate (ICGR)": ("pct", None, None),
 "Asset Utilization Ratio": ("pct", None, None), "Expense Control Efficiency Ratio": ("pct", None, None),
 "Operating Efficiency Ratio": ("pct", None, None), "Tax Management Efficiency Ratio": ("pct", None, None),
 "Employee Productivity Ratio": ("bdt", None, None), "Price-to-Earnings Ratio": ("x", None, None),
 "Market-to-Book Ratio": ("x", 1.0, "1.0 = book value"),
 "Total Capital to RWA (CRAR)": ("pct", 0.125, "Minimum incl. buffer = 12.5%"),
 "Tier-1 Capital to RWA": ("pct", 0.06, "Minimum = 6.0%"), "Tier-2 Capital to RWA": ("pct", None, None),
 "NPL to Total Loans": ("pct", None, None),
}
index = {}
for i, (name, (fmt, ref, rlab)) in enumerate(SPEC.items()):
    v = vals[name]; f = FMT[fmt]
    fig, ax = plt.subplots(figsize=(5.6, 2.9), dpi=200)
    lo, hi = min(0, min(v)), max(max(v), ref or 0)
    span = hi - lo
    if name in LINE:
        ax.plot(YEARS, v, color=BLUE, marker="o", linewidth=2.2, markersize=5)
        for x, y in zip(YEARS, v):
            ax.annotate(f(y), (x, y), textcoords="offset points", xytext=(0, 8), ha="center",
                        fontsize=9.5, fontweight="bold")
    else:
        bars = ax.bar(YEARS, v, color=BLUE, width=0.42)
        for b, y in zip(bars, v):
            ax.annotate(f(y), (b.get_x() + b.get_width() / 2, y), textcoords="offset points",
                        xytext=(0, 4 if y >= 0 else -12), ha="center", fontsize=9.5, fontweight="bold")
    if ref is not None:
        ax.axhline(ref, color=REF, linestyle="--", linewidth=1.1, label=rlab)
        ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.11), frameon=False, fontsize=8.5,
                  handlelength=2.5)
    ax.axhline(0, color="#BFBFBF", linewidth=0.8)
    ax.set_ylim(lo - (0.12 * span if lo < 0 else 0), hi + 0.22 * span)
    if name in LINE and lo >= 0:
        ax.set_ylim(0, hi + 0.25 * span)
    ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda y, _: f(y) if fmt != "bdt" else f"{y/1e6:.1f}m"))
    ax.set_title(name, fontsize=12, fontweight="bold", fontstyle="italic")
    ax.grid(axis="y", color="#E5E5E5", linewidth=0.7); ax.set_axisbelow(True)
    for s in ("top", "right"): ax.spines[s].set_visible(False)
    ax.spines["left"].set_color("#BFBFBF"); ax.spines["bottom"].set_color("#BFBFBF")
    ax.tick_params(colors="#404040", labelsize=9)
    fig.tight_layout()
    fn = f"c{i:02d}.png"
    fig.savefig(os.path.join(OUT, fn), facecolor="white"); plt.close(fig)
    index[name] = {"file": fn, "values": [f(x) for x in v], "raw": v}
json.dump(index, open(os.path.join(OUT, "index.json"), "w"), ensure_ascii=False, indent=1)
print(len(index), "charts")
