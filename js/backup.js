/* 占卜紀錄的備份、還原與文字匯出（純函式，不碰畫面）
 * 還原的檔案可能來自別處，所以逐欄檢查型別與範圍，不合的紀錄直接略過。 */
(function (root, f) {
  if (typeof module === "object" && module.exports) module.exports = f();
  else root.MeihuaBackup = f();
})(this, function () {
  var METHODS = ["number", "char", "time", "random", "object", "manual", "lingqi"], RES = ["same", "part", "diff", "skip"];
  function str(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  function int(v, a, b) { return typeof v === "number" && v % 1 === 0 && v >= a && v <= b; }
  function date(v) { var d = new Date(v); return typeof v === "string" && !isNaN(d) ? d.toISOString() : ""; }
  function flat(o, n) {   // 只留一層的字串與數字
    var r = {}; if (!o || typeof o !== "object") return r;
    Object.keys(o).slice(0, 30).forEach(function (k) { if (k === "__proto__") return; var v = o[k]; if (typeof v === "string") r[k] = v.slice(0, n); else if (typeof v === "number" && isFinite(v)) r[k] = v; });
    return r;
  }
  function cleanOutcome(o) {
    if (!o || RES.indexOf(o.r) < 0) return null;
    return { r: o.r, note: str(o.note, 200), ts: date(o.ts) };
  }
  function clean(r) {
    if (!r || typeof r !== "object" || METHODS.indexOf(r.method) < 0) return null;
    var ts = date(r.ts) || date(r.whenISO), d = r.divination || {}, dv;
    if (!ts || !/^[\w-]{1,60}$/.test(str(r.id, 80))) return null;
    if (r.method === "lingqi") {
      if (!/^[0-4]{3}$/.test(str(d.code, 9))) return null;
      dv = { method: "lingqi", code: d.code, counts: d.code.split("").map(Number) };
      if (Array.isArray(d.faces) && d.faces.length === 12) dv.faces = d.faces.map(function (f, i) { return { kind: "上中下".charAt(Math.floor(i / 4)), up: !!(f && f.up) }; });
    } else {
      if (!int(d.upper, 1, 8) || !int(d.lower, 1, 8) || !int(d.dong, 1, 6)) return null;
      dv = { method: r.method, upper: d.upper, lower: d.lower, dong: d.dong, input: flat(d.input, 700), steps: (Array.isArray(d.steps) ? d.steps : []).slice(0, 20).map(function (s) { return str(s, 700); }) };
    }
    var out = { id: r.id, ts: ts, whenISO: date(r.whenISO) || ts, question: str(r.question, 100), category: str(r.category, 10), method: r.method, divination: dv,
      monthMode: r.monthMode === "lunar" ? "lunar" : "solar", ying: flat(r.ying, 60), summary: flat(r.summary, 60) }, oc = cleanOutcome(r.outcome);
    if (oc) out.outcome = oc;
    return out;
  }
  function pack(list) { return JSON.stringify({ app: "meihua-yishu", v: 1, exported: new Date().toISOString(), records: list }, null, 1); }
  // 讀備份檔的文字；格式不對時丟出錯誤。回傳 { list, bad }
  function unpack(text) {
    var o = JSON.parse(text), a = Array.isArray(o) ? o : o && Array.isArray(o.records) ? o.records : null;
    if (!a) throw new Error("not a backup");
    var ok = a.map(clean).filter(Boolean);
    return { list: ok, bad: a.length - ok.length };
  }
  // 合併：同一筆（id 相同）保留現有的，但會補上缺少的「後來怎麼了」。新到舊排序
  function merge(now, add) {
    var by = {}, n = 0, out = now.map(function (r) { var c = Object.assign({}, r); by["#" + c.id] = c; return c; });
    add.forEach(function (r) {
      var o = by["#" + r.id];
      if (!o) { by["#" + r.id] = r; out.push(r); n++; } else if (!o.outcome && r.outcome) o.outcome = r.outcome;
    });
    out.sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); });
    return { list: out, added: n };
  }
  var LAB = { same: "和卦說的差不多", part: "有一部分像", diff: "不一樣" };
  function text(list, fmt) {
    return "占卜紀錄（共 " + list.length + " 筆）\r\n\r\n" + list.map(function (r) {
      var s = r.summary || {};
      return [fmt(new Date(r.ts)), "問：" + (r.question || "（沒有寫問題）"), "得：" + (s.ben || "") + (s.bian ? " → " + s.bian : "") + (s.level && r.category !== "健康" ? "（" + s.level + "）" : "") + (s.answer ? "　" + s.answer : ""),
        r.outcome && LAB[r.outcome.r] ? "後來：" + LAB[r.outcome.r] + (r.outcome.note ? "。" + r.outcome.note : "") : ""].filter(Boolean).join("\r\n");
    }).join("\r\n\r\n") + "\r\n";
  }
  function stats(list) { var c = { same: 0, part: 0, diff: 0 }; list.forEach(function (r) { if (r.outcome && c[r.outcome.r] !== undefined) c[r.outcome.r]++; }); c.n = c.same + c.part + c.diff; return c; }
  return { LAB: LAB, clean: clean, cleanOutcome: cleanOutcome, pack: pack, unpack: unpack, merge: merge, text: text, stats: stats };
});
