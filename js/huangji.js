/* 皇極經世：元會運世換算（純計算）。
 * 依《皇極經世書》：一元十二會，一會三十運，一運十二世，一世三十年，共 129600 年。
 * 定位點取自書中年表：經世之子二千一百六十一（午會第一運、第 181 運第一世）的甲子年為公元前 2217 年。
 * 年份：正數為公元後，負數為公元前（沒有 0 年）；以農曆年計。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.Huangji = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var ST = "甲乙丙丁戊己庚辛壬癸", BR = "子丑寅卯辰巳午未申酉戌亥";
  var START = -2216 - 180 * 360;                    // 本元第一年（天文紀年：公元前 1 年 = 0）
  var HUI = [                                       // 十二會所配的十二消息卦
    { gua: "復", sym: "䷗", yang: 1, note: "天開於子" }, { gua: "臨", sym: "䷒", yang: 2, note: "地闢於丑" }, { gua: "泰", sym: "䷊", yang: 3, note: "人生於寅；開物在這一會之中" },
    { gua: "大壯", sym: "䷡", yang: 4, note: "" }, { gua: "夬", sym: "䷪", yang: 5, note: "" }, { gua: "乾", sym: "䷀", yang: 6, note: "陽氣最盛；唐堯在這一會之末" },
    { gua: "姤", sym: "䷫", yang: 5, note: "一陰初生；有史以來大多在這一會" }, { gua: "遯", sym: "䷠", yang: 4, note: "" }, { gua: "否", sym: "䷋", yang: 3, note: "" },
    { gua: "觀", sym: "䷓", yang: 2, note: "" }, { gua: "剝", sym: "䷖", yang: 1, note: "閉物在這一會之中" }, { gua: "坤", sym: "䷁", yang: 0, note: "純陰；一元將盡" }];
  function astro(y) { return y < 0 ? y + 1 : y; }
  function civil(a) { return a <= 0 ? a - 1 : a; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function gz(a) { return ST[mod(a - 4, 10)] + BR[mod(a - 4, 12)]; }
  function yearName(y) { return y < 0 ? "公元前 " + -y + " 年" : "公元 " + y + " 年"; }
  // 年 → 元會運世；超出本元（前 67017–62583）傳回 null
  function locate(y) {
    if (!y || y !== Math.floor(y)) return null;
    var a = astro(y), n = a - START;
    if (n < 0 || n >= 129600) return null;
    var hui = Math.floor(n / 10800), yun = Math.floor(n / 360), shi = Math.floor(n / 30), nian = n % 30;
    return {
      year: y, ganzhi: gz(a), n: n,
      hui: hui + 1, huiBr: BR[hui], gua: HUI[hui],
      yun: yun + 1, yunSt: ST[yun % 10], yunInHui: yun % 30 + 1, yunFrom: civil(START + yun * 360), yunTo: civil(START + yun * 360 + 359),
      shi: shi + 1, shiBr: BR[shi % 12], shiInYun: shi % 12 + 1, shiFrom: civil(START + shi * 30), shiTo: civil(START + shi * 30 + 29),
      nian: nian + 1, huiFrom: civil(START + hui * 10800), huiTo: civil(START + hui * 10800 + 10799)
    };
  }
  // 把一元縮成一年（一會＝一月、一運＝一日、一世＝一時辰、一年＝四分鐘）
  function asYear(p) {
    var mon = ["十一", "十二", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十"][p.hui - 1];
    return { month: mon + "月", monthBr: p.huiBr, day: p.yunInHui, hourBr: p.shiBr, minute: (p.nian - 1) * 4 };
  }
  // 把一元縮成一天（從子時起，一會＝一個時辰）；以夜裡 11 點為子時之始
  function asDay(p) {
    var m = Math.floor(p.n / 129600 * 1440), t = (m + 23 * 60) % 1440;
    return { h: Math.floor(t / 60), m: t % 60 };
  }
  // 世的第一年到第三十年
  function shiYears(p) { var a = astro(p.shiFrom), r = []; for (var i = 0; i < 30; i++) r.push(civil(a + i)); return r; }
  function shift(y, n) { return civil(astro(y) + n); }
  return { START: START, HUI: HUI, locate: locate, asYear: asYear, asDay: asDay, shiYears: shiYears, shift: shift, ganzhi: function (y) { return gz(astro(y)); }, yearName: yearName };
});
