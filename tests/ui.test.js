"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const css = rd("css/style.css"), html = rd("index.html"), app = rd("js/app.js");

test("字級六種、圓角三種：一律用設計系統的變數", () => {
  const fsz = [...css.matchAll(/font-size: ([^;}]+)/g)].map(m => m[1].trim());
  assert.deepEqual([...new Set(fsz)].filter(v => !/^var\(--fs-(cap|sm|base|lg|h2|display)\)$/.test(v)), []);
  assert.equal([...css.matchAll(/--fs-\w+:/g)].length, 6);
  assert.equal(+/--fs-cap: ([\d.]+)rem/.exec(css)[1] * 16, 13);
  const rad = [...css.matchAll(/border-radius: ([^;}]+)/g)].flatMap(m => m[1].trim().split(" "));
  assert.deepEqual([...new Set(rad)].filter(v => !/^(var\(--r-[sml]\)|0|50%)$/.test(v)), []);
});
test("文字對比：淺色、深色都至少 4.5:1，控制項邊線至少 3:1", () => {
  const lum = h => { const a = [1, 3, 5].map(i => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pick = block => Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
  const light = pick(css.slice(css.indexOf(":root {"), css.indexOf("/* 間距 */"))), dark = pick(css.slice(css.indexOf(':root[data-theme="dark"] {')).split("}")[0]);
  for (const [n, t] of [["淺色", light], ["深色", dark]]) {
    for (const f of ["ink", "muted", "accent", "good", "warn", "bad"]) for (const b of ["bg", "card", "soft"]) assert.ok(ratio(t[f], t[b]) >= 4.5, `${n} ${f}/${b} ${ratio(t[f], t[b]).toFixed(2)}`);
    for (const b of ["card", "soft"]) assert.ok(ratio(t["line-strong"], t[b]) >= 3, `${n} line/${b} ${ratio(t["line-strong"], t[b]).toFixed(2)}`);
    assert.ok(ratio(t["accent-ink"], t.accent) >= 4.5, n + " 按鈕");
  }
});
test("明體字型沒有漏字（文字增減後要重跑 tools/build-fonts.py）", () => {
  const set = f => new Set(rd("tools/" + f)), a = set("font-chars-a.txt"), b = set("font-chars-b.txt"), no = set("font-missing.txt");
  const han = f => [...new Set(rd(f))].filter(c => c.codePointAt(0) > 0x2e7f);
  const py = rd("tools/build-fonts.py"), names = k => new RegExp("^" + k + " = .*?\"([a-z -]+)\"\\.split", "m").exec(py)[1].split(" ").map(n => "js/" + n + ".js");
  ["index.html"].concat(names("A")).forEach(f => assert.equal(han(f).filter(c => !a.has(c)).join(""), "", f));
  names("B").forEach(f => assert.equal(han(f).filter(c => !a.has(c) && !b.has(c) && !no.has(c)).join(""), "", f));
  ["a", "b"].forEach(n => assert.ok(fs.statSync(path.join(ROOT, "fonts/serif-" + n + ".woff2")).size < 7e5));
  assert.match(rd("fonts/OFL.txt"), /SIL Open Font License/);
});
test("介面不用表情符號；頁面用到的元件都在", () => {
  assert.ok(!/\p{Extended_Pictographic}/u.test((html + app).replace(/[⚠↔▶◀©]/g, "")));
  [...app.matchAll(/\$\("#([\w-]+)"\)/g)].map(m => m[1]).forEach(id => assert.ok(html.includes('id="' + id + '"') || app.includes('id="' + id + '"') || app.includes("id='" + id), "#" + id));
  const sw = rd("sw.js"); ["fonts/serif-a.woff2", "fonts/serif-b.woff2"].forEach(f => assert.ok(sw.includes('"' + f + '"')));
});
