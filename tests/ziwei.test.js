"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const Z = require("../js/ziwei.js"), H = require("../js/heluo.js");
const BR = "子丑寅卯辰巳午未申酉戌亥", at = (c) => BR.indexOf(c);
const mk = (gz, m, d, h, extra) => Z.build(Object.assign({ stem: gz[0], branch: gz[1], month: m, day: d, hour: at(h), male: true }, extra));

// 書頁 79–83 五行局定紫微表：地支 → 生日
const TABLES = {
  4: { 子: [5], 丑: [3, 9], 寅: [4, 7, 13], 卯: [8, 11, 17], 辰: [2, 12, 15, 21], 巳: [6, 16, 19, 25], 午: [10, 20, 23, 29], 未: [14, 24, 27], 申: [18, 28], 酉: [22], 戌: [26], 亥: [1, 30] },
  3: { 子: [25], 丑: [2, 28], 寅: [3, 5], 卯: [6, 8], 辰: [1, 9, 11], 巳: [4, 12, 14], 午: [7, 15, 17], 未: [10, 18, 20], 申: [13, 21, 23], 酉: [16, 24, 26], 戌: [19, 27, 29], 亥: [22, 30] },
  2: { 子: [22, 23], 丑: [1, 24, 25], 寅: [2, 3, 26, 27], 卯: [4, 5, 28, 29], 辰: [6, 7, 30], 巳: [8, 9], 午: [10, 11], 未: [12, 13], 申: [14, 15], 酉: [16, 17], 戌: [18, 19], 亥: [20, 21] },
  6: { 子: [9, 19], 丑: [5, 15, 25], 寅: [6, 11, 21], 卯: [12, 17, 27], 辰: [4, 18, 23], 巳: [10, 24, 29], 午: [2, 16, 30], 未: [8, 22], 申: [14, 28], 酉: [1, 20], 戌: [7, 26], 亥: [3, 13] },
  5: { 子: [7], 丑: [4, 12], 寅: [5, 9, 17], 卯: [10, 14, 22], 辰: [3, 15, 19, 27], 巳: [8, 20, 24], 午: [1, 13, 25, 29], 未: [6, 18, 30], 申: [11, 23], 酉: [16, 28], 戌: [21], 亥: [2, 26] }
};
test("紫微所在：與書中五局定位表 150 格完全相同", () => {
  for (const ju of Object.keys(TABLES)) {
    let n = 0;
    for (const b of Object.keys(TABLES[ju])) TABLES[ju][b].forEach((d) => { n++; assert.strictEqual(BR[Z.ziweiPos(+ju, d)], b, ju + "局" + d + "日"); });
    assert.strictEqual(n, 30, ju + "局應有三十日");
  }
});

// 卷四命例圖（書頁 185–196）：[人, 年干支, 月, 日, 時, 歲, 命宮, 局數, 紫微, 大限, 小限]；null = 圖上沒標或底本有疑
const CASES = [
  ["孔子", "庚戌", 11, 1, "子", 73, "子", 6, "酉", "未", "辰"],      // 圖題「土五局」，紫微卻在火六局之位
  ["子路", "癸丑", 9, 9, "寅", 32, "申", 3, "辰", null, null],      // 圖題誤作「木二局」
  ["顏回", "辛酉", 4, 20, "卯", 32, "寅", 3, null, "亥", null],     // 圖中紫微在亥，與二十日不合
  ["孟子", "庚申", 3, 1, "子", 55, "辰", 4, "亥", "戌", "辰"],
  ["端木賜", "乙卯", 3, 12, "丑", 41, "卯", 5, null, "亥", "巳"],   // 圖中紫微在申，與十二日不合
  ["子羔", "壬子", 12, 22, "戌", 45, "卯", 4, "酉", "申", "午"],
  ["冉求", "乙卯", 2, 6, "子", 65, "卯", 5, "未", "申", "巳"],
  ["子產", "癸丑", 9, 28, "戌", 64, "子", 4, "申", null, "戌"],     // 圖中大限在午（合於從命宮起）
  ["蘇秦", "辛未", 2, 21, "寅", 34, "丑", 5, "戌", "戌", "戌"],
  ["晏平仲", "庚申", 9, 24, "午", 43, "辰", 4, "未", null, "辰"],
  ["孫臏", "甲辰", 9, 5, "寅", 75, "申", 4, "子", "辰", "子"],
  ["龐涓", "甲辰", 9, 16, "酉", 37, "丑", 2, "酉", null, "戌"],
  ["明輔", "己酉", 3, 18, "辰", 71, "子", 2, "戌", "巳", "巳"],
  ["蕭何", "己酉", 3, 22, "辰", 60, "子", 2, "子", null, null],     // 圖中大限在未（合於從命宮起）
  ["陳平", "庚戌", 3, 18, "辰", 73, "子", 6, "辰", null, null],     // 圖題誤作「木三局」，大限也照三局排
  ["耿弇", "癸丑", 3, 4, "辰", 66, "子", 4, "寅", "巳", "子"],
  ["蒯文通", "辛巳", 4, 27, "寅", 25, "卯", 3, "戌", "子", null],
  ["項羽", "丁卯", 8, 12, "卯", 32, "午", 2, "未", "寅", "申"],
  ["張子房", "甲午", 5, 5, "辰", 76, "寅", 6, null, null, "未"],    // 日數漫漶；圖中大限在酉（合於從命宮起）
  ["韓信", "甲戌", 11, 5, "午", 32, "午", 5, "寅", "酉", "亥"],
  ["趙高", "癸卯", 1, 21, "戌", 52, "辰", 5, "戌", "亥", null],
  ["李斯", "丙申", 10, 11, "戌", 58, "丑", 5, "申", "未", "未"]
];
test("卷四命例圖：命宮、五行局、紫微、大限、小限", () => {
  for (const [who, gz, m, d, h, age, ming, ju, zw, dx, xx] of CASES) {
    const c = mk(gz, m, d, h);
    assert.strictEqual(BR[c.ming], ming, who + " 命宮");
    assert.strictEqual(c.ju, ju, who + " 局");
    if (zw) assert.strictEqual(BR[c.pos["紫微"]], zw, who + " 紫微");
    if (dx) assert.strictEqual(Z.daxianAt(c, age).palace.branch, dx, who + " 大限");
    if (xx) assert.strictEqual(BR[Z.xiaoxian(c, age)], xx, who + " 小限");
  }
});
test("卷四命例圖：諸星、四化、斗君", () => {
  const has = (c, who, o) => Object.keys(o).forEach((s) => assert.strictEqual(BR[s in c.pos ? c.pos[s] : c.minor[s]], o[s], who + " " + s));
  const ran = mk("乙卯", 2, 6, "子");
  has(ran, "冉求", { 祿存: "卯", 擎羊: "辰", 陀羅: "寅", 火星: "酉", 鈴星: "戌", 天馬: "巳", 天鉞: "申", 天魁: "子", 左輔: "巳", 右弼: "酉", 天虛: "酉", 天哭: "卯", 三台: "戌", 天傷: "申", 天使: "戌" });
  assert.strictEqual(ran.palaces[at("寅")].boshi, "力士"); // 陰男逆行
  assert.strictEqual(ran.palaces[at("未")].changsheng, "沐浴");
  has(mk("乙卯", 3, 12, "丑"), "端木賜", { 火星: "酉", 鈴星: "戌", 天空: "戌", 文昌: "酉", 文曲: "巳" });
  has(mk("癸丑", 9, 28, "戌"), "子產", { 火星: "卯", 鈴星: "戌", 左輔: "子", 右弼: "寅" });
  has(mk("甲辰", 9, 5, "寅"), "孫臏", { 火星: "寅", 鈴星: "戌", 天刑: "巳", 天姚: "酉", 龍池: "申", 鳳閣: "午", 八座: "戌", 文昌: "申" });
  const gao = mk("壬子", 12, 22, "戌");
  assert.deepStrictEqual(gao.sihua, ["天梁", "紫微", "天府", "武曲"]);
  [["庚戌", 11, 1, "子", 1682, "子"], ["癸丑", 9, 9, "寅", 1704, "寅"], ["辛酉", 4, 20, "卯", 1712, "辰"], ["己酉", 3, 18, "辰", 1739, "酉"], ["己酉", 3, 22, "辰", 1728, "戌"]]
    .forEach(([gz, m, d, h, y, b]) => assert.strictEqual(BR[Z.liunian(mk(gz, m, d, h), y, 1600).doujun], b, gz + " 斗君"));
});
test("書中安身命例：正月子、丑、寅時；閏正月作二月；甲年寅宮為火局，初一紫微在酉", () => {
  const f = (h) => { const c = mk("甲子", 1, 1, h); return BR[c.ming] + BR[c.shen]; };
  assert.deepStrictEqual([f("子"), f("丑"), f("寅")], ["寅寅", "丑卯", "子辰"]);
  assert.strictEqual(BR[mk("甲子", 1, 3, "子", { leap: true }).ming], "卯");
  assert.strictEqual(BR[mk("甲子", 1, 3, "子", { leap: true, mode: "common" }).ming], "寅");
  assert.strictEqual(BR[mk("甲子", 1, 16, "子", { leap: true, mode: "common" }).ming], "卯");
  const c = mk("甲子", 1, 1, "子");
  assert.strictEqual(c.juName + BR[c.pos["紫微"]], "火六局酉");
});
test("通行排法：大限從命宮起、火鈴論時、壬科左輔", () => {
  const c = mk("壬子", 12, 22, "戌", { mode: "common" });
  assert.strictEqual(c.palaces[c.ming].daxian.from, 4);
  assert.strictEqual(BR[c.pos["火星"]] + BR[c.pos["鈴星"]], "子申");
  assert.strictEqual(c.sihua[2], "左輔");
});
test("每盤：十四主星各一、十二宮不重複、大限連續、廟旺只用書中等級", () => {
  for (let i = 0; i < 1500; i++) {
    const s = i % 60, c = Z.build({ stem: Z.STEMS[s % 10], branch: BR[s % 12], month: 1 + i * 7 % 12, day: 1 + i * 11 % 30, hour: i * 5 % 12, male: i % 7 < 3, mode: i % 2 ? "common" : "book" });
    const all = c.palaces.flatMap((p) => p.main.map((x) => x.name));
    assert.strictEqual(new Set(all).size, 14); assert.strictEqual(all.length, 14);
    assert.strictEqual(new Set(c.palaces.map((p) => p.name)).size, 12);
    assert.deepStrictEqual(c.palaces.map((p) => p.daxian.from).sort((a, b) => a - b), [...Array(12)].map((_, k) => c.ju + 10 * k));
    assert.strictEqual(c.palaces.flatMap((p) => p.main.concat(p.aux)).filter((x) => x.hua).length, 4);
    c.palaces.forEach((p) => p.main.concat(p.aux).forEach((x) => x.bright && x.bright.split("、").forEach((l) => assert.ok(Z.LEVELS.includes(l)))));
    for (let a = 1; a < c.ju; a++) assert.ok(Z.daxianAt(c, a).child);
  }
  assert.strictEqual(Z.brightness("紫微", at("午")), "廟"); assert.strictEqual(Z.brightness("太陽", at("子")), "落陷");
});
test("西曆換農曆：年界在正月初一；23 點後可選算次日", () => {
  const w = H.wallToDate;
  assert.deepStrictEqual(Z.lunarOf(w(2024, 2, 9, 12, 0)), { year: 2023, stem: "癸", branch: "卯", month: 12, day: 30, leap: false, hour: 6 });
  assert.deepStrictEqual(Z.lunarOf(w(2024, 2, 9, 23, 30)), { year: 2024, stem: "甲", branch: "辰", month: 1, day: 1, leap: false, hour: 0 });
  assert.strictEqual(Z.lunarOf(w(2024, 2, 9, 23, 30), false).day, 30);
  const l = Z.lunarOf(w(2023, 4, 5, 9, 0)); assert.ok(l.leap && l.month === 2 && l.day === 15);
  assert.strictEqual(Z.lunarOf(w(1979, 8, 1, 7, 30)).hour, 3); // 日光節約時間 7:30 = 標準時 6:30 卯時
});
test("農曆表：內建農曆算錯的年份、閏月、年界", () => {
  const C = require("../js/core.js"), f = (y, m, d) => { const l = C.lunarInfo(new Date(Date.UTC(y, m - 1, d, 4))); return [l.year, l.isLeap ? -l.month : l.month, l.day].join("/"); };
  assert.strictEqual(f(1917, 3, 23), "1917/-2/1");
  assert.strictEqual(f(1922, 7, 6), "1922/-5/12");
  assert.strictEqual(f(1954, 2, 3), "1954/1/1");
  assert.strictEqual(f(1987, 7, 26), "1987/-6/1");
  assert.strictEqual(f(2018, 11, 8), "2018/10/1");
  assert.strictEqual(f(2027, 2, 6), "2027/1/1");
  assert.strictEqual(f(2030, 2, 3), "2030/1/1");
  assert.strictEqual(f(2033, 12, 22), "2033/-11/1");
  assert.strictEqual(f(2000, 2, 5), "2000/1/1");
});

// ---------- 書中各宮論斷 ----------
const L = require("../js/data-ziwei-lun.js");
const GONG = Z.PALACES.filter((n) => n !== "命宮");
test("論斷資料：十四主星在十二宮都有條文或說明，命宮各星的十二宮位不缺不重", () => {
  assert.deepStrictEqual(Object.keys(L.gong), GONG);
  for (const m of Z.MAIN) {
    const d = L.ming[m];
    assert.ok(d.文.length && d.男.length && d.女.length && d.限.length && d.白話.白 && d.白話.男 && d.白話.女 && d.白話.限, m);
    const b = d.位.map((x) => x[0]).join("");
    assert.strictEqual(new Set(b).size, b.length, m); assert.strictEqual(b.length, m === "天梁" ? 10 : 12, m);   // 書中天梁沒有巳亥
    for (const g of GONG) assert.ok(L.gong[g].s[m] !== undefined, g + m);
  }
  const blank = GONG.flatMap((g) => L.gong[g].t.map((t, k) => t[0] ? "" : g + Object.keys(L.gong[g].s).find((n) => L.gong[g].s[n] === k)).filter(Boolean));
  assert.deepStrictEqual(blank, ["財帛七殺", "疾厄貪狼", "疾厄天梁", "奴僕天府", "田宅七殺", "福德天梁"]);              // 書中原缺
  GONG.forEach((g) => { assert.ok(L.gong[g].s.斗君 !== undefined); L.gong[g].t.forEach((t) => assert.ok(t[1])); });
});
test("論斷資料：〔〕成對、歌訣每首二十八字、沒有殘留簡體字", () => {
  const all = JSON.stringify(L);
  assert.strictEqual(all.split("〔").length, all.split("〕").length);
  assert.ok(!/[权禄寿陈门军贞机关杀阴阳华会宫财疾厄迁仆业亲强难发聪岁对这说书与为无从来东见长张义变尽]/.test(all.replace(/[疾厄來]/g, "")));
  for (const k in L.ming) for (const s of "男女命限") for (const t of L.ming[k][s] || [])
    assert.strictEqual(t.replace(/〔[^〕]*〕/g, "").replace(/[，。]/g, "").length, 28, k + s + t);
});
test("同宮句：只取真正同宮的星，並認得底本更正", () => {
  const t = L.gong.夫妻.t[L.gong.夫妻.s.紫微][0];
  assert.deepStrictEqual(Z.together(t, ["天府"]), ["天府同，諧老"]);
  assert.deepStrictEqual(Z.together(t, ["天機"]), []);
  const n = L.gong.奴僕.t[L.gong.奴僕.s.天同][0];
  assert.deepStrictEqual(Z.together(n, ["太陰"]), ["太陽〔太陰〕同，得力"]);
  assert.deepStrictEqual(Z.together(L.gong.兄弟.t[L.gong.兄弟.s.天梁][0], ["天同"]), ["天同同，三人"]);
});
test("每盤每宮都有論斷，男女歌訣不混用，入限論斷不缺", () => {
  for (let i = 0; i < 600; i++) {
    const s = i % 60, male = i % 7 < 3, c = Z.build({ stem: Z.STEMS[s % 10], branch: BR[s % 12], month: 1 + i * 7 % 12, day: 1 + i * 11 % 30, hour: i * 5 % 12, male, mode: i % 2 ? "common" : "book" });
    c.palaces.forEach((p, k) => {
      const r = Z.judge(c, k, L), names = r.items.map((x) => x.name).join();
      (p.main.length ? p.main : c.palaces[(k + 6) % 12].main).forEach((x) => assert.ok(names.includes(x.name), p.name + x.name));
      assert.strictEqual(r.borrow, !p.main.length);
      r.items.forEach((x) => { assert.ok(x.plain[0]); x.src.forEach((y) => assert.ok(y[1] && y[0] !== (male ? "女命歌" : "男命歌"))); });
      r.missing.forEach((n) => assert.ok(!Z.MAIN.includes(n)));
      const m = Z.limitOf(c, k, L); assert.ok(m.items.length); m.items.forEach((x) => assert.ok(x.plain && x.src.length));
    });
  }
});
