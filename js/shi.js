/* 每日一詩：由日期挑出當天的詩（純計算，不碰畫面）。
 * 平日依「幾月幾日」對照固定的一首（資料檔的 DAYS，依時令編排）；遇到節日、節氣改用應景的詩。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"), require("./data-shi.js"));
  else root.Shi = factory(root.MeihuaCore, root.ShiData);
})(typeof self !== "undefined" ? self : this, function (C, D) {
  "use strict";
  var ML = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function dayIndex(m, d) { var n = d - 1; for (var i = 0; i < m - 1; i++) n += ML[i]; return n; }
  // 這一天（臺灣時間 0 點到 24 點）太陽是否走到指定黃經
  function hasTerm(y, m, d, lon) {
    var t = Date.UTC(y, m - 1, d) - 8 * 3600000, a = C.sunLongitude(new Date(t)), b = C.sunLongitude(new Date(t + 86400000));
    return (lon - a + 360) % 360 < (b - a + 360) % 360;
  }
  function specialKey(y, m, d) {
    var l = C.lunarInfo(new Date(Date.UTC(y, m - 1, d, 4))), n = C.lunarInfo(new Date(Date.UTC(y, m - 1, d + 1, 4)));
    if (n.month === 1 && n.day === 1 && !n.isLeap) return "除夕";
    if (!l.isLeap) {
      var k = { "1-1": "正月初一", "3-3": "三月初三", "8-15": "中秋", "9-9": "重陽", "12-25": "十二月廿五（邵雍生日）" }[l.month + "-" + l.day];
      if (k) return k;
    }
    if (hasTerm(y, m, d, 270)) return "冬至";
    if (m === 12 && hasTerm(y, m, d + 1, 270)) return "冬至前一日";
    if (hasTerm(y, m, d, 0)) return "春分";
    if (hasTerm(y, m, d, 15)) return "清明";
    if (hasTerm(y, m, d, 135)) return "立秋";
    if (hasTerm(y, m, d, 300)) return "大寒";
    return "";
  }
  var SEASON = { "春1": "早春", "春2": "仲春", "春3": "暮春", "夏": "夏", "秋": "秋", "冬": "冬" };
  function wrap(a, special) {
    return { id: a[0], season: special ? "" : SEASON[a[1]] || "", occasion: special ? a[1] : "", title: a[2], juan: a[3], page: a[4], text: a[5], bai: a[6], lines: a[5].match(/[^。！？；]+[。！？；]?/g) };
  }
  // y、m、d 為西曆年月日
  function forDate(y, m, d) {
    var k = specialKey(y, m, d);
    if (k) for (var i = 0; i < D.S.length; i++) if (D.S[i][1] === k) return wrap(D.S[i], true);
    return wrap(D.P[D.DAYS[dayIndex(m, d)]]);
  }
  function all() { return D.P.map(function (a) { return wrap(a); }).concat(D.S.map(function (a) { return wrap(a, true); })).sort(function (a, b) { return a.juan - b.juan || a.page - b.page || a.id - b.id; }); }
  function byId(id) { var r = all().filter(function (p) { return p.id === +id; }); return r[0] || null; }
  return { forDate: forDate, specialKey: specialKey, dayIndex: dayIndex, all: all, byId: byId };
});
