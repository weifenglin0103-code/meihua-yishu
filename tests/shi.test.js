"use strict";
const test = require("node:test"), assert = require("node:assert");
const D = require("../js/data-shi.js"), S = require("../js/shi.js");

test("每日一詩：資料完整，366 天各有一首且不重複", () => {
  assert.strictEqual(D.DAYS.length, 366);
  assert.strictEqual(new Set(D.DAYS).size, 366);
  D.DAYS.forEach((i) => assert.ok(D.P[i]));
  const ids = new Set();
  D.P.concat(D.S).forEach((p) => {
    assert.ok(!ids.has(p[0]), "編號重複 " + p[0]); ids.add(p[0]);
    assert.ok(p[2].length > 0 && p[2].length <= 16 && !/又|首$/.test(p[2].slice(0, 1)), "題名 " + p[2]);
    assert.ok(p[3] >= 1 && p[3] <= 20 && p[4] >= 1 && p[4] <= 260, "卷頁 " + p.slice(0, 5));
    assert.match(p[5], /^[\u4e00-\u9fff，。；？！、]+[。？！]$/, "原文 " + p[0]);
    assert.match(p[6], /[。？！）]$/, "白話 " + p[0]);
    assert.ok(p[5].length <= 90);
  });
});
test("每日一詩：不夾雜簡體字與已知誤字", () => {
  const all = D.P.concat(D.S);
  all.forEach((p) => {
    assert.doesNotMatch(p[2] + p[5] + p[6], /[们这为国说时会来对发问见间门风飞鸟头无与从长东车书学乐华叶听万亿岁远过还进静阳阴]/, "簡體 " + p[0]);
    assert.doesNotMatch(p[5], /[裹屍悮□]/, "誤字 " + p[0]);
  });
});
test("每日一詩：五言七言句長一致（四言、雜言除外）", () => {
  let odd = 0;
  D.P.concat(D.S).forEach((p) => {
    const n = p[5].split(/[，。；？！、]/).filter(Boolean).map((x) => x.length);
    if (new Set(n).size > 1) odd++;
  });
  assert.ok(odd <= 12, "句長不一的有 " + odd + " 首");
});
test("每日一詩：節日與節氣", () => {
  const k = (y, m, d) => S.specialKey(y, m, d);
  assert.strictEqual(k(2026, 2, 16), "除夕"); assert.strictEqual(k(2026, 2, 17), "正月初一");
  assert.strictEqual(k(2025, 1, 28), "除夕"); assert.strictEqual(k(2025, 10, 6), "中秋");
  assert.strictEqual(k(2026, 12, 22), "冬至"); assert.strictEqual(k(2026, 12, 21), "冬至前一日");
  assert.strictEqual(k(2026, 4, 5), "清明"); assert.strictEqual(k(2026, 8, 7), "立秋"); assert.strictEqual(k(2026, 3, 20), "春分");
  assert.strictEqual(k(2026, 2, 12), "十二月廿五（邵雍生日）");
  assert.strictEqual(k(2026, 7, 1), "");
  assert.strictEqual(S.forDate(2026, 9, 25).title, "中秋吟"); assert.strictEqual(S.forDate(2026, 12, 22).title, "冬至吟");
});
test("每日一詩：1901–2099 年每天都有詩，每種應景詩每年各一次", () => {
  for (const y of [1901, 1950, 2000, 2024, 2033, 2050, 2099]) {
    const c = {};
    for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) {
      const d = new Date(t), p = S.forDate(y, d.getUTCMonth() + 1, d.getUTCDate());
      assert.ok(p && p.lines.length && p.bai);
      const k = S.specialKey(y, d.getUTCMonth() + 1, d.getUTCDate()); if (k) c[k] = (c[k] || 0) + 1;
    }
    ["冬至", "春分", "立秋", "中秋", "重陽", "除夕", "正月初一"].forEach((k) => assert.strictEqual(c[k], 1, y + k));
    ["清明", "大寒", "三月初三"].forEach((k) => assert.ok((c[k] || 0) <= 1, y + k));   // 可能與較優先的農曆節日同一天
  }
});
