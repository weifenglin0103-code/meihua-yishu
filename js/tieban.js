/* 鐵板神數（純計算）。
 * 依《康節說易全書·鐵板神數》：
 *  - 密碼：甲1 丙2 戊3 庚4 壬5 乙6 丁7 己8 辛9，癸、月、支都是 0（導讀「坤集淺釋」）。
 *  - 條文 12,000 條，編號 1001–13000，依子到亥分十二集，每集一千條。
 *  - 以卦取數：每爻納甲的天干數＋地支數（河洛配數例），上卦三爻和在前、下卦三爻和在後，
 *    合成四位數。書中例：雷地豫，上 13+15+17=45，下 14+12+16=42，得 4542。
 *  - 考刻：初刻不合，往後加 10、20、30 分再看（導讀「坤集淺釋」末段）。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.Tieban = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var CODE = { "甲": 1, "丙": 2, "戊": 3, "庚": 4, "壬": 5, "乙": 6, "丁": 7, "己": 8, "辛": 9, "癸": 0, "月": 0, "支": 0 };
  var DIGIT = "月甲丙戊庚壬乙丁己辛", BR = "子丑寅卯辰巳午未申酉戌亥";
  var HL = { "甲": 9, "己": 9, "子": 9, "午": 9, "乙": 8, "庚": 8, "丑": 8, "未": 8, "丙": 7, "辛": 7, "寅": 7, "申": 7, "丁": 6, "壬": 6, "卯": 6, "酉": 6, "戊": 5, "癸": 5, "辰": 5, "戌": 5, "巳": 4, "亥": 4 };
  // 納甲：[下卦天干, 下卦三支（初二三）, 上卦天干, 上卦三支（四五上）]
  var NAJIA = {
    "乾": ["甲", "子寅辰", "壬", "午申戌"], "坤": ["乙", "未巳卯", "癸", "丑亥酉"], "震": ["庚", "子寅辰", "庚", "午申戌"], "巽": ["辛", "丑亥酉", "辛", "未巳卯"],
    "坎": ["戊", "寅辰午", "戊", "申戌子"], "離": ["己", "卯丑亥", "己", "酉未巳"], "艮": ["丙", "辰午申", "丙", "戌子寅"], "兌": ["丁", "巳卯丑", "丁", "亥酉未"]
  };
  var MIN = 1001, MAX = 13000;
  function valid(n) { return n === Math.floor(n) && n >= MIN && n <= MAX; }
  function toCode(n) { return String(n).split("").map(function (d) { return DIGIT[+d]; }).join(""); }
  // 代碼 → 編號；夾有其他字或超出範圍傳回 null
  function fromCode(s) {
    s = String(s).replace(/\s/g, "").replace(/已|巳/g, "己");
    if (!/^[甲乙丙丁戊己庚辛壬癸月支]{4,5}$/.test(s)) return null;
    var n = +s.split("").map(function (c) { return CODE[c]; }).join("");
    return valid(n) ? n : null;
  }
  function ji(n) { return BR[Math.floor((n - MIN) / 1000)]; }
  // 書頁：每集 34 頁，首頁 20 條、其後每頁 30 條；子集起於 138 頁
  function page(n) { var k = Math.floor((n - MIN) / 1000), i = (n - MIN) % 1000; return 138 + 34 * k + (i < 20 ? 0 : 1 + Math.floor((i - 20) / 30)); }
  function guaNum(upper, lower) {
    var u = NAJIA[upper], l = NAJIA[lower]; if (!u || !l) return null;
    function sum(st, brs) { return brs.split("").map(function (b) { return { gz: st + b, n: HL[st] + HL[b] }; }); }
    var lo = sum(l[0], l[1]), up = sum(u[2], u[3]), t = function (a) { return a.reduce(function (s, x) { return s + x.n; }, 0); };
    return { lines: lo.concat(up), upper: t(up), lower: t(lo), num: t(up) * 100 + t(lo) };
  }
  // 考刻：初刻與加 10、20、30
  function steps(n) { return [0, 10, 20, 30].map(function (d) { return n + d; }).filter(valid); }
  return { MIN: MIN, MAX: MAX, CODE: CODE, HL: HL, NAJIA: NAJIA, valid: valid, toCode: toCode, fromCode: fromCode, ji: ji, page: page, guaNum: guaNum, steps: steps };
});
