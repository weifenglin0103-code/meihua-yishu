/* 邵子神數（純計算）。
 * 依《康節說易全書·邵子神數》坤集「邵氏易學神數鑰匙」：
 *  - 條文 6,144 條，分子到亥十二集，每集 512 條，編號百、十、個位各 1 到 8（111–888）。
 *  - 坤集分六十四數：第 N 數＝（個位−1）×8＋百位；十位是「列」；十二集就是十二格（多半對應子到亥）。
 *  - 書中子到未八集印作 1–8 開頭，申到亥四集另作「B 項」1–4 開頭。
 *  - 哪一列用什麼查（時辰、生月、日干配時、大運干支……），由六十四數的題目與條文自身的字句逐列核對而得。
 * 大運、起運用子平通行法（陽男陰女順排，三天折一歲），書中沒有另寫。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js")); else root.Shaozi = factory(root.MeihuaCore);
})(typeof self !== "undefined" ? self : this, function (C) {
  "use strict";
  var S = "甲乙丙丁戊己庚辛壬癸", B = "子丑寅卯辰巳午未申酉戌亥", ANIMAL = "鼠牛虎兔龍蛇馬羊猴雞狗豬", TOTAL = 6144;
  var KE = "初一二三四五六七八";
  function make(ji, code) {
    var a = Math.floor(code / 100), b = Math.floor(code / 10) % 10, c = code % 10;
    if (ji < 0 || ji > 11 || code !== Math.floor(code) || a < 1 || a > 8 || b < 1 || b > 8 || c < 1 || c > 8) return -1;
    return ji * 512 + (a - 1) * 64 + (b - 1) * 8 + c - 1;
  }
  function info(i) {
    var ji = Math.floor(i / 512), k = i % 512, a = Math.floor(k / 64) + 1, b = Math.floor(k / 8) % 8 + 1, c = k % 8 + 1, code = a * 100 + b * 10 + c;
    return { i: i, ji: ji, code: code, name: B[ji] + "集 " + code, book: (ji > 7 ? "B " + (ji - 7) : ji + 1) + "" + code, shu: (c - 1) * 8 + a, row: b, page: page(ji, k) };
  }
  // 書頁：每集 52 頁，子集起於 20 頁；首頁 8 條、其後每頁 10 條（子集前十二頁排法略異）
  function page(ji, k) {
    if (ji === 0) { var cut = [7, 16, 26, 36, 46, 56, 64, 74, 84, 94, 104], p = 0; while (p < cut.length && k >= cut[p]) p++; return 20 + (p < cut.length ? p : 11 + (k >= 112 ? 1 + Math.floor((k - 112) / 10) : 0)); }
    return 20 + 52 * ji + (k < 8 ? 0 : 1 + Math.floor((k - 8) / 10));
  }
  // 第 n 數第 row 列第 col 格 → 條文序號
  function at(n, row, col) { return make(col, ((n - 1) % 8 + 1) * 100 + row * 10 + Math.floor((n - 1) / 8) + 1); }
  // 「子111」「1111」「B1111」→ 序號；看不懂傳回 -1
  function parse(s) {
    s = String(s).replace(/[\s集第條]/g, "").toUpperCase();
    var m = /^([子丑寅卯辰巳午未申酉戌亥])([1-8]{3})$/.exec(s); if (m) return make(B.indexOf(m[1]), +m[2]);
    m = /^(B?)([1-8])([1-8]{3})$/.exec(s); if (!m || (m[1] && +m[2] > 4)) return -1;
    return make(+m[2] - 1 + (m[1] ? 8 : 0), +m[3]);
  }
  // ---- 各種鑰匙：傳回這一題中對得上的 [列, 格] ----
  function gzCell(gz) { var s = S.indexOf(gz[0]), b = B.indexOf(gz[1]); return (s < 0 || b < 0 || s % 2 !== b % 2) ? null : [Math.floor(s / 2) + 1, b]; }   // 甲乙一列、丙丁二列……
  // 大運干支在第 n 數的條文；第 48、56 數的庚寅與辛丑、壬寅與癸丑，書中兩格對調
  function gzAt(n, gz) {
    var c = gzCell(gz); if (!c) return -1;
    if ((n === 48 || n === 56) && c[0] > 3 && (c[1] === 1 || c[1] === 2)) c = [c[0], 3 - c[1]];
    return at(n, c[0], c[1]);
  }
  function animalPair(fa, mo) { var r = mo % 6 + 1; return { group: mo < 6 ? "p0" : "p6", cell: [r, fa] }; }
  // 生日：month 1–12、day 1–30。單月在前六格、雙月在後六格，每格五天
  function dayCell(month, day, leap) {
    if (month < 1 || month > 12 || day < 1 || day > 30) return null;
    if (month === 11) day = { 9: 14, 10: 15, 14: 9, 15: 10 }[day] || day;   // 書中十一月（含閏）初九、初十與十四、十五的位置對調
    var odd = month % 2 ? month : month - 1;
    return { n: (leap ? 59 : 27) + (odd - 1) / 2, row: (day - 1) % 5 + 1, col: Math.floor((day - 1) / 5) + (month % 2 ? 0 : 6) };
  }
  // 時刻：男命第 1 數六列（三刻一組，共六刻）；女命第 33 數三列
  function keCells(hb, male) {
    var r = Math.floor(hb / 4) + 1, c = hb % 4 * 3, out = [];
    (male ? [r, r + 3] : [r]).forEach(function (row) { for (var j = 0; j < 3; j++) out.push([male ? 1 : 33, row, c + j]); });
    return out;
  }
  // 日干配時辰：甲到戊在第 53 數，己到癸在第 54 數
  function dayHour(ds, hb) { var s = S.indexOf(ds); return [s < 5 ? 53 : 54, s % 5 + 1, hb]; }
  // 流年歲數：第 17、18 數六到八列，十三歲起兩歲一格，到八十四歲
  function ageCell(age) { if (age < 13 || age > 84) return null; var k = Math.floor((age - 13) / 2); return [6 + Math.floor(k / 12), k % 12]; }
  // 一刻十五分鐘，一時辰八刻
  function keOf(hour, minute) { return Math.floor((((hour + 1) % 2) * 60 + minute) / 15) + 1; }

  // 起運與大運：由出生時刻找前後「節」，三天折一歲
  function jie(date, dir) {
    var t = date.getTime(), DAY = 86400000, lon = C.sunLongitude(date), k = dir > 0 ? Math.floor((lon - 15) / 30) + 1 : Math.floor((lon - 15) / 30), target = ((15 + 30 * k) % 360 + 360) % 360;
    var d = ((target - lon) * dir % 360 + 360) % 360, x = t + dir * d / 0.98565 * DAY;
    for (var i = 0; i < 8; i++) { var e = ((target - C.sunLongitude(new Date(x)) + 540) % 360) - 180; x += e / 0.98565 * DAY; }
    return new Date(x);
  }
  function luck(date, male, pillars) {
    var yang = S.indexOf(pillars.year[0]) % 2 === 0, dir = yang === !!male ? 1 : -1, days = Math.abs(jie(date, dir) - date) / 86400000, start = days / 3, list = [];
    var i = 0; while (S[i % 10] + B[i % 12] !== pillars.month) i++;
    for (var n = 1; n <= 8; n++) { var g = ((i + dir * n) % 60 + 60) % 60; list.push({ gz: S[g % 10] + B[g % 12], from: start + (n - 1) * 10 }); }
    return { forward: dir > 0, days: days, start: start, list: list };
  }
  // 條文自己寫到的刻（初、一…八；沒寫傳回 0；初刻算 1）
  function keIn(text) { var m = /([初一二三四五六七八])刻/.exec(text); return m ? Math.max(1, KE.indexOf(m[1])) : 0; }
  return { S: S, B: B, ANIMAL: ANIMAL, TOTAL: TOTAL, make: make, info: info, at: at, parse: parse, gzCell: gzCell, gzAt: gzAt, animalPair: animalPair, dayCell: dayCell, keCells: keCells, dayHour: dayHour, ageCell: ageCell, keOf: keOf, jie: jie, luck: luck, keIn: keIn };
});
