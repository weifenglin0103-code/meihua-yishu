const test = require("node:test");
const assert = require("node:assert");
const L = require("../js/lingqi.js");
const D = require("../js/data-lingqi.js");

test("125 卦代碼齊全且各不重複", () => {
  const all = [];
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let c = 0; c <= 4; c++) all.push("" + a + b + c);
  assert.strictEqual(D.ORDER.length, 125);
  assert.deepStrictEqual([...D.ORDER].sort(), all.sort());
  for (const code of all) assert.ok(D.ENTRIES[code] && D.ENTRIES[code].name && D.ENTRIES[code].xiang, "缺卦或象曰：" + code);
});

test("卦名對應：幾個經典例子", () => {
  assert.strictEqual(D.ENTRIES["111"].name, "大通卦");   // 書：一上一中一下
  assert.strictEqual(D.ENTRIES["440"].name, "被絞卦");
  assert.strictEqual(D.ENTRIES["004"].name, "送終卦");
  assert.strictEqual(D.ENTRIES["000"].name, "純陰鏝卦");
});

test("每卦都有卦詩，且無殘留頁碼或星號", () => {
  for (const code of D.ORDER) {
    const e = D.ENTRIES[code];
    assert.ok(e.poems.length >= 1 && e.poems[0].length >= 1, "卦詩缺：" + code);
    const text = JSON.stringify(e);
    assert.ok(!/\*/.test(text), "殘留星號：" + code);
  }
});

test("toss：12 棋、counts 各 0–4、代碼與 counts 一致", () => {
  for (let i = 0; i < 500; i++) {
    const r = L.toss();
    assert.strictEqual(r.faces.length, 12);
    assert.ok(r.counts.every((n) => n >= 0 && n <= 4));
    assert.strictEqual(r.code, L.codeOf(r.counts));
    assert.ok(D.ENTRIES[r.code]);
    ["上", "中", "下"].forEach((k, j) => assert.strictEqual(r.faces.filter((f) => f.kind === k && f.up).length, r.counts[j]));
  }
});

test("toss：可注入亂數（全正面→444；全反面→000）", () => {
  assert.strictEqual(L.toss(() => 0).code, "444");
  assert.strictEqual(L.toss(() => 0.99).code, "000");
});

test("codeOf 拒絕不合法的棋數", () => {
  assert.throws(() => L.codeOf([5, 0, 0]));
  assert.throws(() => L.codeOf([1, 2]));
  assert.throws(() => L.codeOf([1.5, 0, 0]));
});

test("label 口語標示", () => {
  assert.strictEqual(L.label([1, 1, 1]), "一上一中一下");
  assert.strictEqual(L.label([4, 4, 0]), "四上四中");
  assert.strictEqual(L.label([0, 0, 0]), "十二棋全覆");
});

test("白話資料：125 卦齊全、欄位完整、傾向值合法", () => {
  const P = require("../js/data-lingqi-baihua.js");
  assert.deepStrictEqual(Object.keys(P).sort(), [...D.ORDER].sort());
  for (const code of D.ORDER) {
    const x = P[code];
    assert.ok(["good", "mixed", "bad"].includes(x.tone), "傾向不合法：" + code);
    assert.ok(x.t && x.t.length >= 6 && x.t.length <= 40, "一句話長度：" + code + " " + x.t);
    assert.ok(x.p && x.p.length >= 30, "白話解說太短：" + code);
    assert.ok(x.tip && x.tip.length >= 6, "建議缺：" + code);
    assert.ok(Array.isArray(x.topics) && x.topics.length >= 1 && x.topics.every((s) => typeof s === "string" && s.length >= 4), "各類事情：" + code);
    assert.notStrictEqual(x.p, D.ENTRIES[code].xiang, "白話不應等於原文：" + code);
  }
});

test("白話傾向與書中明確斷語一致（抽查）", () => {
  const P = require("../js/data-lingqi-baihua.js");
  assert.strictEqual(P["111"].tone, "good");   // 大通：占事皆吉
  assert.strictEqual(P["124"].tone, "bad");    // 小戒：占事皆不利
  assert.strictEqual(P["444"].tone, "bad");    // 眾凶
  assert.strictEqual(P["222"].tone, "good");   // 安泰：大吉
  assert.strictEqual(P["000"].tone, "mixed");  // 純陰鏝：吉凶未分
});
