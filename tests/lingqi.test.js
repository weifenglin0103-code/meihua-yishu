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
