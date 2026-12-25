"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const C = require("../js/core.js"), T = require("../js/topics.js"), B = require("../js/backup.js");
const WHEN = new Date("2026-12-25T14:50:00Z");
const each = f => { for (let u = 1; u <= 8; u++) for (let l = 1; l <= 8; l++) for (let d = 1; d <= 6; d++) f(C.cast(C.fromManual(u, l, d), WHEN, "solar", {})); };

test("每一類對每一卦（384 種）都有完整的回答", () => {
  each(res => T.LIST.forEach(t => {
    const a = T.answer(res, t.id, "");
    assert.equal(a.topic, t.id); assert.ok(t.id === "健康" || (t.hold && t.push && t.go.length === 5 && Object.keys(t.r).length === 5)); assert.ok(a.title && a.why && a.act);
    assert.ok(!/undefined|NaN|null/.test(Object.values(a).join("")), t.id);
    if (t.id === "健康") { assert.ok(a.health && !a.quote && !a.path); return; }
    assert.ok(a.quote.length > 4 && /書頁 \d/.test(a.src) && a.path);
    assert.equal(!!a.where, t.id === "找東西");
  }));
});
test("標題、原因、建議方向一致（12 個月 × 384 卦）", () => {
  let n = 0;
  for (let mo = 0; mo < 12; mo++) for (let u = 1; u <= 8; u++) for (let l = 1; l <= 8; l++) for (let d = 1; d <= 6; d++) {
    const res = C.cast(C.fromManual(u, l, d), new Date(Date.UTC(2026, mo, 20, 4)), "solar", {}), a = T.answer(res, "工作", ""), t = T.get("工作");
    const i = C.LADDER.indexOf(res.overall.level), g = i >= 5 ? 0 : i <= 1 ? 4 : 5 - i, now = res.analysis.items[0].rel, good = now.tone === "good"; n++;
    assert.equal(a.title, t.go[g]); assert.equal(a.quote, t.r[now.key][0]);
    if (g <= 1) { assert.equal(a.act, good ? t.r[now.key][2] : t.push); if (!good) assert.match(a.why, /合起來仍可以/); }
    else { assert.equal(a.act, good ? t.hold : t.r[now.key][2]); if (good) { assert.match(a.why, /，但.+合起來就(弱|普通)了/); assert.ok(!a.why.includes(t.r[now.key][1])); assert.notEqual(a.path, "前後都順"); } }
    assert.equal(a.onlyNow, good !== (g <= 1));
  }
  assert.equal(n, 4608);
});
test("類別：由問題自動判斷、舊名稱對應", () => {
  const Q = { "這個月適合換工作嗎": "工作", "明天面試會過嗎": "工作", "他喜歡我嗎": "感情", "要不要買這支股票": "錢財", "學測考得好嗎": "考試", "鑰匙不見了在哪裡": "找東西", "找不到工作怎麼辦": "工作",
    "手術會順利嗎": "健康", "可以簽約嗎": "買賣", "下週出國玩順利嗎": "出行", "要不要去拜訪客戶": "買賣", "媽媽會答應嗎": "家庭", "今天如何": "", "": "" };
  Object.entries(Q).forEach(([q, c]) => assert.equal(T.guess(q), c, q));
  assert.equal(T.get("事業").id, "工作"); assert.equal(T.get("財運").id, "錢財"); assert.equal(T.get("學業").id, "考試"); assert.equal(T.get("不存在"), null);
  const r = C.cast(C.fromManual(1, 2, 1), WHEN, "solar", {}); assert.equal(T.answer(r, "", "今天如何").topic, "其他"); assert.equal(T.answer(r, "", "他愛我嗎").topic, "感情");
});
test("求助訊號不起卦；一般句子不誤判", () => {
  ["我想自殺", "不想活了", "活不下去怎麼辦"].forEach(q => assert.ok(T.crisis(q)));
  ["想死心了嗎", "想死你了", "", "工作做不下去", "這株花活得成嗎"].forEach(q => assert.ok(!T.crisis(q)));
});
const rec = o => Object.assign({ id: "Labc123", ts: "2026-12-01T00:00:00.000Z", whenISO: "2026-12-01T00:00:00.000Z", question: "換工作？", category: "工作", method: "random",
  divination: { method: "random", upper: 1, lower: 2, dong: 1, input: { n1: 1 }, steps: ["a"] }, monthMode: "solar", ying: {}, summary: { ben: "天澤履", bian: "天水訟", level: "小吉", answer: "可以試" } }, o);
test("備份再還原，內容不變；舊版匯出的陣列也能讀", () => {
  const a = [rec(), rec({ id: "L2", outcome: { r: "part", note: "過了", ts: "2026-12-09T00:00:00.000Z" } }), rec({ id: "L3", method: "lingqi", divination: { method: "lingqi", code: "210", counts: [2, 1, 0] } })];
  const u = B.unpack(B.pack(a)); assert.equal(u.bad, 0); assert.deepEqual(u.list, a);
  assert.equal(B.unpack(JSON.stringify(a)).list.length, 3);
});
test("還原：壞掉或惡意的內容會被擋下", () => {
  const bad = [null, 5, {}, rec({ id: '"><img>' }), rec({ ts: "x", whenISO: "" }), rec({ method: "evil" }), rec({ divination: { upper: 9, lower: 1, dong: 1 } }), rec({ divination: { upper: 1, lower: 1, dong: "1" } }), rec({ method: "lingqi", divination: { code: "9<b" } })];
  const u = B.unpack(JSON.stringify(bad)); assert.equal(u.list.length, 0); assert.equal(u.bad, bad.length);
  assert.throws(() => B.unpack("{}")); assert.throws(() => B.unpack("hello"));
  const r = B.clean(rec({ question: "x".repeat(999), extra: 1, ying: { a: { b: 1 }, c: "d" }, outcome: { r: "hack" } })); assert.equal(r.question.length, 100); assert.ok(!("extra" in r) && !("outcome" in r)); assert.deepEqual(r.ying, { c: "d" });
});
test("合併：不重複、保留現有、補上回顧", () => {
  const o = { r: "same", note: "", ts: "" }, m = B.merge([rec()], [rec({ question: "被改", outcome: o }), rec({ id: "L9", ts: "2026-12-20T00:00:00.000Z" })]);
  assert.equal(m.added, 1); assert.deepEqual(m.list.map(r => r.id), ["L9", "Labc123"]); assert.equal(m.list[1].question, "換工作？"); assert.deepEqual(m.list[1].outcome, o);
  assert.deepEqual(B.stats([rec({ outcome: o }), rec({ outcome: { r: "skip" } }), rec()]), { same: 1, part: 0, diff: 0, n: 1 });
  assert.match(B.text(m.list, d => d.toISOString().slice(0, 10)), /2026-12-20[\s\S]*問：換工作？[\s\S]*後來：和卦說的差不多/);
});
test("畫面會用到的檔案都在離線快取清單", () => {
  const root = path.join(__dirname, ".."), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8"), h = fs.readFileSync(path.join(root, "index.html"), "utf8");
  [...h.matchAll(/<script src="([^"]+)"/g)].forEach(m => assert.ok(sw.includes('"' + m[1] + '"'), m[1]));
});
