"""CAMELS figures for the report: indicator trends (2x3) and indicative component ratings."""
import sys, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from openpyxl import load_workbook

XLSX, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
plt.rcParams.update({"font.family": "Liberation Serif", "font.size": 10})
BLUE = "#5B9BD5"
YEARS = ["2021", "2022", "2023", "2024", "2025"]
ws = load_workbook(XLSX, data_only=True)["CAMELS"]
rows = [(ws[f"A{r}"].value, [ws[f"{c}{r}"].value for c in "BCDEF"], ws[f"G{r}"].value) for r in range(4, 10)]
titles = ["C: Equity / Total Assets", "A: NPL Ratio (lower is better)", "M: Cost-to-Income (lower is better)",
          "E: Return on Assets", "L: Liquid Assets / Total Assets", "S: Net Interest Margin"]

fig, axes = plt.subplots(2, 3, figsize=(9.2, 5.0), dpi=200)
for ax, (label, v, _), t in zip(axes.flat, rows, titles):
    bars = ax.bar(YEARS, v, color=BLUE, width=0.5)
    for b, y in zip(bars, v):
        ax.annotate(f"{y*100:.2f}%", (b.get_x() + b.get_width() / 2, y), textcoords="offset points",
                    xytext=(0, 3), ha="center", fontsize=7.5, fontweight="bold")
    ax.set_ylim(0, max(v) * 1.25)
    ax.set_title(t, fontsize=10, fontweight="bold", fontstyle="italic")
    dec = 1 if max(v) < 0.03 else 0
    ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda y, _, d=dec: f"{y*100:.{d}f}%"))
    ax.tick_params(labelsize=8)
    ax.grid(axis="y", color="#E5E5E5", linewidth=0.7); ax.set_axisbelow(True)
    for s in ("top", "right"): ax.spines[s].set_visible(False)
fig.suptitle("CAMELS Indicators, 2021–2025", fontsize=12, fontweight="bold", fontstyle="italic")
fig.tight_layout()
fig.savefig(os.path.join(OUT, "camels_indicators.png"), facecolor="white"); plt.close(fig)

names = ["Capital", "Asset quality", "Management", "Earnings", "Liquidity", "Sensitivity"]
ratings = [r[2] for r in rows]
labels = {1: "Strong", 2: "Satisfactory", 3: "Fair", 4: "Marginal", 5: "Unsatisfactory"}
fig, ax = plt.subplots(figsize=(6.2, 3.2), dpi=200)
colors = ["#5B9BD5" if x <= 2 else "#ED7D31" for x in ratings]
bars = ax.barh(names[::-1], ratings[::-1], color=colors[::-1], height=0.55)
for b, x in zip(bars, ratings[::-1]):
    ax.text(3.15, b.get_y() + b.get_height() / 2, f"{x} ({labels[x]})", va="center", fontsize=9, fontweight="bold")
comp = sum(ratings) / len(ratings)
ax.axvline(comp, color="#C00000", linestyle="--", linewidth=1.1, label=f"Composite average = {comp:.1f} (Fair)")
ax.set_xlim(0, 5); ax.set_xticks([1, 2, 3, 4, 5])
ax.set_xlabel("Indicative rating (1 = strong, 5 = unsatisfactory)", fontsize=9)
ax.set_title("Indicative CAMELS Ratings, 2025", fontsize=12, fontweight="bold", fontstyle="italic")
ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.22), fontsize=8.5, frameon=False)
for s in ("top", "right"): ax.spines[s].set_visible(False)
ax.tick_params(labelsize=9)
fig.tight_layout()
fig.savefig(os.path.join(OUT, "camels_ratings.png"), facecolor="white"); plt.close(fig)
print("ok")
