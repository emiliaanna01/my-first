"""Write real page numbers into the (never-updated) TOC field results and make them visible.

Usage: python update_toc_numbers.py <unpacked_docx_dir> <rendered.pdf>
Page number = the footer number ("N | Page") on the page where the heading appears.
"""
import re, subprocess, sys
from lxml import etree
DOC, PDF = sys.argv[1:3]
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
w = lambda t: f"{{{W}}}{t}"
path = f"{DOC}/word/document.xml"
tree = etree.parse(path); body = tree.getroot().find(w("body"))
pages = subprocess.run(["pdftotext", "-layout", PDF, "-"], capture_output=True, text=True).stdout.split("\f")
toc_page = next(i for i, p in enumerate(pages) if "Table of Contents" in p)


def printed(i):
    m = re.findall(r"^\s*(\d+)\s*\|\s*Page", pages[i], re.M)
    return m[-1] if m else str(i + 1)


done = []
for p in body.iter(w("p")):
    st = p.find(f"{w('pPr')}/{w('pStyle')}")
    if st is None or not st.get(w("val")).startswith("TOC"):
        continue
    label = "".join(t.text or "" for t in p.iter(w("t"))).rstrip("0123456789").strip()
    hit = next((i for i in range(toc_page + 1, len(pages))
                if any(l.strip() == label for l in pages[i].splitlines())), None)
    if hit is None:
        print("NOT FOUND:", label); continue
    num = printed(hit)
    in_result = False
    for r in p.iter(w("r")):
        fc = r.find(w("fldChar"))
        if fc is not None:
            in_result = fc.get(w("fldCharType")) == "separate"
        if in_result and r.find(w("t")) is not None:
            r.find(w("t")).text = num
        rpr = r.find(w("rPr"))
        if rpr is not None and rpr.find(w("webHidden")) is not None:
            rpr.remove(rpr.find(w("webHidden")))
    done.append((label, num))
tree.write(path, xml_declaration=True, encoding="UTF-8", standalone=True)
for d in done:
    print(d)
