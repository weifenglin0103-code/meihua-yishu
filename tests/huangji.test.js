"use strict";
const test = require("node:test"), assert = require("node:assert");
const H = require("../js/huangji.js"), D = require("../js/data-huangji.js");

test("書中年表的定位點", () => {
  const c = (y) => { const p = H.locate(y); return [p.ganzhi, p.huiBr, p.yun, p.yunSt, p.shi, p.shiBr, p.nian].join(" "); };
  assert.equal(c(-2357), "甲辰 巳 180 癸 2156 未 11");   // 唐堯即位
  assert.equal(c(-2217), "甲子 午 181 甲 2161 子 1");    // 書標（-2217）
  assert.equal(c(-777), "甲子 午 185 戊 2209 子 1");
  assert.equal(c(-770), "辛未 午 185 戊 2209 子 8");     // 平王東遷
  assert.equal(c(-237), "甲子 午 186 己 2227 午 1");     // 書標（-237）
  assert.equal(c(959), "己未 午 189 壬 2266 酉 26");     // 顯德六年
  assert.equal(c(2026), "丙午 午 192 乙 2302 酉 13");
});
test("一元的邊界、沒有公元 0 年", () => {
  assert.equal(H.locate(-67017).shi, 1); assert.equal(H.locate(62583).shi, 4320);
  assert.equal(H.locate(-67018), null); assert.equal(H.locate(62584), null); assert.equal(H.locate(0), null); assert.equal(H.locate(1.5), null);
  assert.equal(H.shift(-1, 1), 1); assert.equal(H.shift(1, -1), -1); assert.equal(H.shift(-2217, 60), -2157);
});
test("元會運世逐年連續", () => {
  let y = -67017, prev = null, n = 0;
  while (y !== 62583) {
    const p = H.locate(y);
    if (prev) assert.ok(p.shi === prev.shi ? p.nian === prev.nian + 1 : p.shi === prev.shi + 1 && p.nian === 1 && prev.nian === 30);
    assert.equal(p.yun, Math.ceil(p.shi / 12)); assert.equal(p.hui, Math.ceil(p.yun / 30));
    prev = p; y = H.shift(y, 1); n++;
  }
  assert.equal(n, 129599);
});
test("年表與大意資料", () => {
  const ys = Object.keys(D.Y).map(Number);
  assert.ok(ys.length > 1550);
  ys.forEach((y) => { const p = H.locate(y); assert.ok(y >= -2357 && y <= 959, y); assert.ok(D.S[p.shi], "世 " + p.shi); assert.ok(/[。？！]$/.test(D.Y[y]), y + D.Y[y]); assert.ok(!/[a-zA-Z{}\[\]|<>]/.test(D.Y[y]), y + D.Y[y]); });
  assert.match(D.Y[-770], /雒|洛|平王/); assert.match(D.Y[-1122], /孟津/); assert.match(D.Y[-221], /始皇帝/);
  D.YU.forEach((u) => { assert.equal(u.length, 3); assert.ok(["外上", "外下", "內"].includes(u[0]), u[0]); });
});
