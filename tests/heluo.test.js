const test = require("node:test");
const assert = require("node:assert");
const H = require("../js/heluo.js");
const Z = require("../js/data-zhouyi.js");

const P = (y, m, d, h) => ({ year: y, month: m, day: d, hour: h });
const hex = (name) => {
  for (let u = 1; u <= 8; u++) for (let l = 1; l <= 8; l++) {
    const x = H.hexOf(H.linesOf(u, l));
    if (x.name === name) return x;
  }
  throw new Error("no hex " + name);
};
const POS = { 初: 1, 二: 2, 三: 3, 四: 4, 五: 5, 上: 6 };
// 書內例：甲子 丁卯 庚申 庚辰 等四例（卷之一 pp.7–9）
const EX = [
  { p: P("甲子", "丁卯", "庚申", "庚辰"), male: true, tian: 31, di: 34, xt: "姤" },
  { p: P("丁巳", "丙午", "壬寅", "辛丑"), male: true, tian: 29, di: 40, xt: "井" },
  { p: P("庚午", "戊戌", "己酉", "乙亥"), male: false, tian: 35, di: 24, xt: "渙" },
  { p: P("癸卯", "壬戌", "甲申", "辛未"), male: false, tian: 22, di: 50, xt: "坤" }
];
test("取數與先天卦：書內四例", () => {
  for (const e of EX) {
    const c = H.fromPillars(e.p, e.male, 1504, 330);
    assert.deepStrictEqual([c.tian, c.di, c.xiantian.name], [e.tian, e.di, e.xt], JSON.stringify(e.p));
  }
});
test("遇十不用例", () => {
  assert.strictEqual(H.remain(35, 25), 1);
  assert.strictEqual(H.remain(25, 25), 5);
  assert.strictEqual(H.remain(22, 25), 2);
  assert.strictEqual(H.remain(30, 30), 3);
  assert.strictEqual(H.remain(40, 30), 1);
  assert.strictEqual(H.remain(60, 30), 3);
});
test("三元：弘治甲子上元、嘉靖四十三年中元、天啟四年下元", () => {
  assert.deepStrictEqual([1504, 1563, 1564, 1623, 1624, 1683, 1684].map(H.yuanOfYear), [1, 1, 2, 2, 3, 3, 1]);
  assert.deepStrictEqual([1900, 1923, 1924, 1983, 1984, 2026].map(H.yuanOfYear), [1, 1, 2, 2, 3, 3]);
});
test("寄宮詩", () => {
  assert.strictEqual(H.jigong(1, true, true), 7); assert.strictEqual(H.jigong(1, false, true), 8);
  assert.strictEqual(H.jigong(3, true, false), 3); assert.strictEqual(H.jigong(3, false, true), 2);
  assert.strictEqual(H.jigong(2, true, true), 7); assert.strictEqual(H.jigong(2, false, false), 7);
  assert.strictEqual(H.jigong(2, false, true), 8); assert.strictEqual(H.jigong(2, true, false), 8);
});
test("元堂爻位式：一至五爻各例", () => {
  const seq = (name, half) => [0, 1, 2, 3, 4, 5].map((i) => H.yuantang(hex(name).lines, half + i, true, true));
  assert.deepStrictEqual(seq("師", 0), [2, 2, 1, 3, 4, 5]);
  assert.deepStrictEqual(seq("小畜", 6), [4, 4, 1, 2, 3, 5]);
  assert.deepStrictEqual(seq("萃", 0), [4, 5, 4, 5, 1, 2]);
  assert.deepStrictEqual(seq("无妄", 6), [2, 3, 2, 3, 1, 4]);
  assert.deepStrictEqual(seq("旅", 0), [3, 4, 6, 6, 4, 3]);
  assert.deepStrictEqual(seq("節", 6), [3, 4, 6, 6, 4, 3]);
  assert.deepStrictEqual(seq("巽", 0), [2, 3, 5, 6, 1, 4]);
  assert.deepStrictEqual(seq("震", 6), [2, 3, 5, 6, 1, 4]);
  assert.deepStrictEqual(seq("同人", 0), [1, 3, 4, 5, 6, 2]);
  assert.deepStrictEqual(seq("豫", 6), [1, 2, 3, 5, 6, 4]);
});
test("元堂：純陽、純陰男女季節不同", () => {
  const q = hex("乾").lines, k = hex("坤").lines;
  assert.strictEqual(H.yuantang(q, 0, true, true), 1);
  assert.strictEqual(H.yuantang(q, 6, true, false), 4);
  assert.strictEqual(H.yuantang(q, 0, false, true), 6);
  assert.strictEqual(H.yuantang(q, 6, false, true), 3);
  assert.strictEqual(H.yuantang(q, 0, false, false), 1);
  assert.strictEqual(H.yuantang(k, 0, false, false), 1);
  assert.strictEqual(H.yuantang(k, 0, true, false), 6);
  assert.strictEqual(H.yuantang(k, 6, true, true), 4);
});
test("換後天卦與大限：姤上九 → 中孚三爻，九十九歲止（演八字圖式）", () => {
  const c = H.fromPillars(EX[0].p, true, 1504, 330);
  assert.strictEqual(c.yuantang, 6);
  assert.strictEqual(c.houtian.name, "中孚");
  assert.strictEqual(c.houtianYuantang, 3);
  assert.deepStrictEqual(c.segments.map((s) => s.from + "-" + s.to), [
    "1-9", "10-15", "16-24", "25-33", "34-42", "43-51", "52-57", "58-63", "64-72", "73-81", "82-90", "91-99"]);
});
const seg = (name, pos) => { const h = hex(name); const yang = h.lines[pos - 1] === 1; return { hex: h, pos, yang, from: 1, to: yang ? 9 : 6 }; };
const run = (name, pos, startYear) => {
  const s = seg(name, pos), out = [];
  for (let a = 1; a <= s.to; a++) { const r = H.liunianAt([s], a, startYear); out.push(r.hex.name + "初二三四五上"[r.pos - 1]); }
  return out.join(" ");
};
const YANG = 1984 /* 甲子 */, YIN = 1985 /* 乙丑 */;
test("流年：小象九年、六年例（同人）", () => {
  assert.strictEqual(run("同人", 3, YANG), "同人三 革上 隨三 屯四 復五 頤上 剝初 蒙二 蠱三");
  assert.strictEqual(run("同人", 4, YIN), "家人四 漸初 遯四 旅五 小過上 豐初 大壯二 歸妹三 臨四");
  assert.strictEqual(run("同人", 2, YANG), "乾二 履三 中孚四 損五 臨上 師初");
});
test("流年：與卷四流年卦表相符（屯、蒙）", () => {
  assert.strictEqual(run("屯", 2, YANG), "節二 需三 夬四 大壯五 大有上 鼎初");
  assert.strictEqual(run("屯", 3, YANG), "既濟三 革四 豐五 離上 旅初 鼎二");
  assert.strictEqual(run("屯", 4, YANG), "隨四 震五 噬嗑上 晉初 未濟二 鼎三");
  assert.strictEqual(run("屯", 6, YANG), "益上 觀初 渙二 巽三 姤四 鼎五");
  assert.strictEqual(run("屯", 5, YANG), "屯五 節二 臨五 損上 蒙初 剝二 艮三 旅四 遯五");
  assert.strictEqual(run("屯", 5, YIN), "復五 臨二 節五 中孚上 渙初 觀二 漸三 遯四 旅五");
  assert.strictEqual(run("蒙", 1, YANG), "損初 頤二 賁三 離四 同人五 革上");
  assert.strictEqual(run("蒙", 2, YANG).split(" ").slice(0, 6).join(" "), "蒙二 渙五 觀二 漸三 遯四 旅五");
  assert.strictEqual(run("蒙", 2, YIN).split(" ").slice(0, 7).join(" "), "剝二 觀五 渙二 巽三 姤四 鼎五 恆上");
});
const mon = (name, pos) => H.liuyue(hex(name).lines, pos).map((m) => m.hex.name + "初二三四五上"[m.pos - 1]);
test("流月：起月卦定式（觀卦上爻）與卷五月卦表（屯六二、蒙初六）", () => {
  assert.deepStrictEqual(mon("觀", 6), ["益初", "无妄四", "中孚二", "損五", "小畜三", "需上", "乾四", "姤初", "大有五", "離二", "大壯上", "歸妹三"]);
  const odd = (n, p) => mon(n, p).filter((_, i) => i % 2 === 0).map((s) => s.slice(0, -1));
  const even = (n, p) => mon(n, p).filter((_, i) => i % 2 === 1).map((s) => s.slice(0, -1));
  assert.deepStrictEqual(odd("屯", 2), ["既濟", "革", "豐", "離", "旅", "鼎"]);
  assert.deepStrictEqual(even("屯", 2), ["家人", "咸", "大壯", "噬嗑", "艮", "姤"]);
  assert.deepStrictEqual(odd("蒙", 1), ["剝", "艮", "旅", "遯", "咸", "革"]);
  assert.deepStrictEqual(even("蒙", 1), ["觀", "謙", "離", "姤", "萃", "既濟"]);
});
test("流日：起日卦定式（既濟二爻）", () => {
  const f = (d) => { const r = H.liuri(hex("既濟").lines, 2, d); return r.hex.name + r.line; };
  assert.deepStrictEqual([0, 5, 6, 11, 12, 17].map(f), ["屯1", "屯6", "革1", "革6", "明夷1", "明夷6"]);
});
test("由西曆排八字：已知日期", () => {
  // 2000-01-01 12:00 臺北：己卯年 丙子月 戊午日 戊午時
  const a = H.pillarsFromDate(new Date("2000-01-01T12:00:00+08:00"));
  assert.deepStrictEqual(a.pillars, { year: "己卯", month: "丙子", day: "戊午", hour: "戊午" });
  // 1984-02-04 立春 23:19 前後換年；1984-02-10 甲子年 丙寅月
  assert.strictEqual(H.pillarsFromDate(new Date("1984-02-04T12:00:00+08:00")).pillars.year, "癸亥");
  const b = H.pillarsFromDate(new Date("1984-02-10T12:00:00+08:00"));
  assert.deepStrictEqual([b.pillars.year, b.pillars.month], ["甲子", "丙寅"]);
});
test("12000 組隨機生辰：卦限完整、流年連續、at() 不出錯", () => {
  for (let i = 0; i < 12000; i++) {
    const t = new Date(Date.UTC(1930, 0, 1) + Math.floor(i * 86400000 * 3.01 + i * 3700000));
    const c = H.fromDate(t, i % 2 === 0);
    const last = c.segments[c.segments.length - 1];
    assert.ok(last.to >= 72 && last.to <= 108, "" + last.to);
    if (i % 200 === 0) {
      assert.strictEqual(H.liunianTable(c.segments, c.birthYear).length, last.to);
      const now = H.at(c, new Date(Date.UTC(2026, 11, 25)));
      assert.ok(now.outOfRange || (now.liuyue && now.liuri));
    }
  }
});

test("鐘面時間換算：平時、日光節約時間", () => {
  assert.strictEqual(H.wallToDate(1990, 7, 1, 10, 30).toISOString(), "1990-07-01T02:30:00.000Z");
  assert.strictEqual(H.wallToDate(1975, 7, 1, 10, 30).toISOString(), "1975-07-01T01:30:00.000Z"); // 1975 夏令時間
});
test("晚子時（23 時）換日可選", () => {
  const d = new Date("2000-01-01T23:30:00+08:00");
  assert.strictEqual(H.pillarsFromDate(d).pillars.day, "己未");
  assert.strictEqual(H.pillarsFromDate(d, { lateZiNextDay: false }).pillars.day, "戊午");
});

/* ---------- 斷語資料 ---------- */
const HD = require("../js/data-heluo.js");
test("斷語資料：64 卦、384 爻齊全，原文與白話皆非空，書頁遞增", () => {
  let prev = 0;
  for (let n = 1; n <= 64; n++) {
    const e = HD[n];
    assert.ok(e && e.g.length > 15, "卦 " + n);
    assert.ok(e.p >= prev && e.p >= 73 && e.p <= 170, "書頁 " + n); prev = e.p;
    assert.strictEqual(e.y.length, 6); assert.strictEqual(e.b.length, 6);
    e.y.forEach((s, i) => assert.ok(/^此/.test(s) && s.length > 60 && /[。？]$/.test(s), n + "-" + (i + 1)));
    e.b.forEach((s, i) => assert.ok(s.length >= 8 && s.length <= 60 && /。$|）$/.test(s), "白話 " + n + "-" + (i + 1)));
  }
  assert.strictEqual(Object.keys(HD).length, 64);
});
test("斷語資料：無殘留簡體字（抽查常見字）", () => {
  const bad = JSON.stringify(HD).match(/[这为贵财门见时进运岁凶?险谋书则护东车钱难无长马鸟鱼龙]/g) || [];
  const real = bad.filter((c) => c !== "凶" && c !== "?" && c !== "无");
  assert.deepStrictEqual(real, []);
});
test("斷語資料：卦總論的納甲符合八宮納甲規則（抓轉錄錯字）", () => {
  const NJ = { "111": ["甲子甲寅甲辰", "壬午壬申壬戌"], "000": ["乙未乙巳乙卯", "癸丑癸亥癸酉"], "100": ["庚子庚寅庚辰", "庚午庚申庚戌"], "011": ["辛丑辛亥辛酉", "辛未辛巳辛卯"], "010": ["戊寅戊辰戊午", "戊申戊戌戊子"], "101": ["己卯己丑己亥", "己酉己未己巳"], "001": ["丙辰丙午丙申", "丙戌丙子丙寅"], "110": ["丁巳丁卯丁丑", "丁亥丁酉丁未"] };
  const seen = new Set();
  for (const lo in NJ) for (const up in NJ) {
    const h = H.hexOf((lo + up).split("").map(Number)), n = h.num || h;
    seen.add(n);
    const text = HD[n].g; // 底本所漏者已於（按）中註明
    (NJ[lo][0] + NJ[up][1]).match(/../g).forEach((k) => assert.ok(text.includes(k), n + " 缺 " + k));
  }
  assert.strictEqual(seen.size, 64);
});
test("斷語分段：叶與不叶不混淆，各段接回等於原文", () => {
  const none = [];
  for (let n = 1; n <= 64; n++) HD[n].y.forEach((s, i) => {
    const p = H.splitText(s), id = n + "-" + (i + 1);
    assert.strictEqual(p.map((x) => x.t).join(""), s, id);
    p.forEach((x) => {
      if (x.k === "叶") assert.ok(!/不叶(其數)?者(?!也)|不吉者/.test(x.t), id);
      if (x.k === "不叶") assert.ok(/^不/.test(x.t), id);
      assert.ok(x.t.length > 3, id + x.t);
    });
    assert.strictEqual(p.filter((x) => x.k === "叶").length, 1, id);
    if (p.filter((x) => x.k === "不叶").length !== 1) none.push(id);
  });
  assert.deepStrictEqual(none, ["9-3"]); // 底本這一爻沒有「不叶」一段
});
