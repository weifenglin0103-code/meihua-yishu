"use strict";
const test = require("node:test"), assert = require("node:assert");
const T = require("../js/tieban.js"), D = require("../js/data-tieban.js");
const L = D.V.split("\n"), RE = /^([^|!]+)(!?)(?:\|(\d+)(?:,(\d+))?)?$/;

test("書中例：雷地豫得 4542；密碼互換", () => {
  assert.equal(T.guaNum("震", "坤").num, 4542);
  assert.equal(T.toCode(4542), "庚壬庚丙"); assert.equal(T.fromCode("庚壬庚丙"), 4542);
  assert.equal(T.fromCode("辛月月戊"), 9003); assert.equal(T.fromCode("辛癸支戊"), 9003);
  assert.equal(T.fromCode("春風"), null); assert.equal(T.fromCode("甲甲"), null); assert.equal(T.fromCode("丙戊月月月"), null);
  for (let n = T.MIN; n <= T.MAX; n += 7) assert.equal(T.fromCode(T.toCode(n)), n);
});
test("書頁、集名與考刻", () => {
  assert.deepEqual([1001, 1020, 1021, 2001, 13000].map(T.page), [138, 138, 139, 172, 545]);
  assert.equal(T.ji(1001), "子"); assert.equal(T.ji(2000), "子"); assert.equal(T.ji(2001), "丑"); assert.equal(T.ji(13000), "亥");
  assert.deepEqual(T.steps(4542), [4542, 4552, 4562, 4572]); assert.deepEqual(T.steps(12995), [12995]);
});
test("六十四卦所得的數都在條文範圍內", () => {
  const g = "乾兌離震巽坎艮坤".split(""), s = new Set();
  g.forEach(u => g.forEach(l => { const n = T.guaNum(u, l).num; assert.ok(T.valid(n)); s.add(n); }));
  assert.equal(s.size, 25);
});
test("條文 12,000 條，格式正確", () => {
  assert.equal(L.length, 12000);
  L.forEach((s, i) => {
    const m = RE.exec(s); assert.ok(m, i + 1001 + s); assert.ok(/^[\u3400-\u9fff，。；：、？！（）〔〕]+$/.test(m[1]), i + 1001 + s);
    if (m[3]) assert.ok(+m[3] >= 1 && +m[3] <= 110, s);
    if (m[4]) assert.ok(+m[4] > 0 && +m[4] <= 110, s);
  });
  assert.equal(L.filter(s => s.startsWith("（底本缺此條）")).length, 3);
  assert.ok(!/[国发为时会来对说还这们过书车长东门问间见贝页风飞马鱼鸟龙岁妇丧亲寿]/.test(D.V));
});
test("談死亡的條文有標記", () => {
  L.forEach((s, i) => { if (/死|亡|黃泉|鼓盆|喪/.test(s)) assert.ok(s.includes("!"), i + 1001 + s); });
});
test("坤集題目的編號有效、不重複", () => {
  assert.ok(D.K.length >= 100);
  D.K.forEach(k => { assert.equal(k.length, 4); assert.ok(k[0] && k[1] && k[2] && k[3].length); assert.equal(new Set(k[3]).size, k[3].length); assert.ok(k[3].every(T.valid)); });
  const z = D.K.find(k => k[1] === "木宮甲流度")[3].map(n => L[n - 1001]);
  assert.ok(z.filter(s => /妻命/.test(s)).length >= 10);
});
