"""產生 fonts/*.woff2：思源宋體（Noto Serif TC，SIL OFL 1.1）只留本程式用到的字。

用法：python tools/build-fonts.py <NotoSerifTC[wght].ttf>
需要：pip install fonttools brotli
a：介面與《周易》用字（一開始就載入）；b：其他古籍用字（畫面上出現時才載入）。
文字資料有增減時重新執行；tests/ui.test.js 會檢查有沒有漏字。
"""
import os, sys, tempfile
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
A = ["index.html"] + ["js/%s.js" % n for n in "app core topics lingqi heluo ziwei data-zhouyi data-meihua data-ziwei".split()]
B = ["js/%s.js" % n for n in "data-shi data-tieban data-shaozi data-lingqi data-heluo data-huangji data-ziwei-lun ziwei-ge data-guaying data-baihua".split()]


def chars(files):
    text = "".join(open(os.path.join(ROOT, f), encoding="utf8").read() for f in files)
    return {c for c in text if ord(c) > 0x2E7F or "\u2010" <= c <= "\u2027"}


font = TTFont(sys.argv[1])
have = font.getBestCmap()
a = chars(A) | {chr(i) for i in range(0x20, 0x7F)} | set("·←→")
b = chars(B) - a
missing = sorted(c for c in a | b if ord(c) not in have)
instancer.instantiateVariableFont(font, {"wght": 600}, inplace=True)
with tempfile.TemporaryDirectory() as tmp:
    base = os.path.join(tmp, "600.ttf")
    font.save(base)
    for name, want in (("a", a), ("b", b)):
        got = sorted(c for c in want if ord(c) in have)
        o = subset.Options()
        o.flavor, o.layout_features, o.hinting = "woff2", ["kern"], False
        f = subset.load_font(base, o)
        s = subset.Subsetter(o)
        s.populate(unicodes=[ord(c) for c in got])
        s.subset(f)
        out = os.path.join(ROOT, "fonts", "serif-%s.woff2" % name)
        subset.save_font(f, out, o)
        with open(os.path.join(ROOT, "tools", "font-chars-%s.txt" % name), "w", encoding="utf8") as fh:
            fh.write("".join(got))
        print(name, len(got), os.path.getsize(out))
with open(os.path.join(ROOT, "tools", "font-missing.txt"), "w", encoding="utf8") as fh:
    fh.write("".join(missing))
print("missing", "".join(missing))
