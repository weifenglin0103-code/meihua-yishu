"use strict";
const test = require("node:test"), assert = require("node:assert");
const Z = require("../js/shaozi.js"), D = require("../js/data-shaozi.js"), H = require("../js/heluo.js");
const L = D.V.split("\n").map(s => { const m = /^([^!~]*)(!?)(?:~(.*))?$/.exec(s); return { t: m[1], x: !!m[2], d: m[3] || "" }; });
const T = (n, r, c) => L[Z.at(n, r, c)].t;

test("條文 6,144 條，每條四句", () => {
  assert.equal(L.length, Z.TOTAL);
  L.forEach((v, i) => assert.match(v.t, /^[㐀-鿿〔〕]+，[㐀-鿿〔〕]+。[㐀-鿿〔〕]+，[㐀-鿿〔〕]+。$/, Z.info(i).name));
  assert.ok(!/[国发为时会来对说还这们过书车长东门问间见贝页风飞马鱼鸟龙岁妇丧亲寿]/.test(D.V));
  L.filter(v => v.d && v.d[0] !== "=").forEach(v => v.d.replace(/(\d+)(\D)/g, (_, p, c) => { assert.ok(+p < v.t.length); assert.notEqual(v.t[+p], c); }));
});
test("編號、書中編號與書頁", () => {
  assert.equal(Z.parse("子111"), 0); assert.equal(Z.parse("1111"), 0); assert.equal(Z.parse("亥 888"), 6143); assert.equal(Z.parse("B4888"), 6143);
  assert.equal(Z.parse("子119"), -1); assert.equal(Z.parse("丹桂"), -1); assert.equal(Z.parse("B5111"), -1);
  for (let i = 0; i < 6144; i++) { const f = Z.info(i); assert.equal(Z.parse(f.name), i); assert.equal(Z.parse(f.book), i); assert.equal(Z.at(f.shu, f.row, f.ji), i); }
  assert.deepEqual([0, 7, 511, 512, 520, 6143].map(i => Z.info(i).page), [20, 21, 71, 72, 73, 643]);
});
test("六十四數題目涵蓋每一格一次", () => {
  const s = new Set();
  D.K.forEach(k => { assert.equal(k.length, 7); for (let r = k[1]; r <= k[2]; r++) for (let c = 0; c < 12; c++) { const i = Z.at(k[0], r, c); assert.ok(i >= 0 && !s.has(i)); s.add(i); } });
  assert.equal(s.size, 6144);
});
test("生日表：條文自己寫的日期與位置相合", () => {
  const N = " 一二三四五六七八九十", M = ["", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "(十一|十交|仲冬)", "(臘|十二)"];
  const dn = d => d <= 10 ? "初" + N[d] : d < 20 ? "十" + N[d - 10] : d === 20 ? "二十" : d < 30 ? "(二十|廿)" + N[d - 20] : "(三十|月盡)";
  let bad = [];
  for (const lp of [false, true]) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 30; d++) {
    const c = Z.dayCell(m, d, lp), t = T(c.n, c.row, c.col).replace(/[，。]/g, "");
    if (!new RegExp(dn(d)).test(t)) bad.push([lp, m, d, t]);
  }
  assert.ok(bad.length <= 4 && bad.every(x => /端陽|三日|十三/.test(x[3])), JSON.stringify(bad));
  assert.equal(Z.dayCell(13, 1), null); assert.equal(Z.dayCell(1, 31), null);
});
test("時辰、日干配時、大運、父母生肖對到的條文含有該字", () => {
  const S = Z.S, B = Z.B, A = Z.ANIMAL; let n = 0, ok = 0;
  const chk = (t, re) => { n++; if (re.test(t)) ok++; };
  for (let h = 0; h < 12; h++) for (const male of [true, false]) Z.keCells(h, male).forEach(c => chk(T(...c), new RegExp(B[h])));
  for (let d = 0; d < 10; d++) for (let h = 0; h < 12; h++) { const c = Z.dayHour(S[d], h); chk(T(...c), new RegExp(S[d] + "日.*" + S[(d % 5 * 2 + h) % 10] + B[h])); }
  for (let i = 0; i < 60; i++) for (const k of [17, 18, 19, 44, 45, 46, 47, 48, 49, 50, 56, 57]) chk(L[Z.gzAt(k, S[i % 10] + B[i % 12])].t, new RegExp(S[i % 10] + ".?" + B[i % 12] + "|" + S[i % 10] + "|" + B[i % 12]));
  for (let f = 0; f < 12; f++) for (let m = 0; m < 12; m++) { const p = Z.animalPair(f, m), t = T(p.group === "p0" ? 3 : 4, p.cell[0], f); chk(t, new RegExp("[" + A[m] + B[m] + "犬龍單金大同俱]")); }
  assert.ok(ok / n > 0.98, ok + "/" + n);
  assert.equal(Z.gzCell("甲丑"), null); assert.equal(Z.gzAt(17, "甲丑"), -1);
});
test("起運與大運：陽男順、陰男逆；節令位置", () => {
  const d = H.wallToDate(1990, 5, 20, 10, 30), p = H.fromDate(d, true).pillars;
  assert.equal(p.year, "庚午"); assert.equal(p.month, "辛巳");
  const m = Z.luck(d, true, p), f = Z.luck(d, false, p);
  assert.ok(m.forward && !f.forward); assert.equal(m.list[0].gz, "壬午"); assert.equal(f.list[0].gz, "庚辰");
  assert.ok(Math.abs(m.days - 17.15) < 0.6, m.days); assert.ok(Math.abs(f.days - 13.9) < 0.6, f.days);   // 1990 年立夏 5/6、芒種 6/6
  for (let i = 0; i < 400; i++) { const x = new Date(Date.UTC(1950, 0, 1) + i * 5e9), a = Z.jie(x, 1) - x, b = x - Z.jie(x, -1); assert.ok(a >= -1e3 && b >= -1e3 && a + b > 28 * 864e5 && a + b < 33 * 864e5, x.toISOString()); }
});
test("歲數與刻", () => {
  assert.deepEqual(Z.ageCell(13), [6, 0]); assert.deepEqual(Z.ageCell(84), [8, 11]); assert.equal(Z.ageCell(12), null); assert.equal(Z.ageCell(85), null);
  assert.match(T(17, 6, 0), /十三十四/); assert.match(T(18, 8, 7), /七十五六/);
  assert.equal(Z.keOf(23, 0), 1); assert.equal(Z.keOf(0, 59), 8); assert.equal(Z.keOf(1, 15), 2); assert.equal(Z.keOf(12, 0), 5);
});
test("談死亡、剋親的條文有標記", () => { L.forEach((v, i) => { if (/死|黃泉|剋父|剋母|剋妻|剋子|先亡|喪/.test(v.t)) assert.ok(v.x, Z.info(i).name + v.t); }); });
