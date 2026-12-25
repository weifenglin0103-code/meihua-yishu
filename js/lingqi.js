/* 靈棋經占：十二顆棋，四顆寫「上」、四顆寫「中」、四顆寫「下」。
 * 擲出後只看「字面朝上」的棋：各數有幾顆「上」「中」「下」（各 0–4）→ 三位數代碼 → 查卦。
 * 5 × 5 × 5 = 125 卦（000＝十二棋全覆，書中稱純陰鏝卦，不計入一百二十四卦）。
 * 純函式，瀏覽器與 Node 皆可使用。 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Lingqi = factory();
})(this, function () {
  var KINDS = ["上", "中", "下"];

  // 擲十二棋：每顆棋字面朝上的機率各為一半。rand 為 0–1 亂數函式（測試時可注入）。
  function toss(rand) {
    rand = rand || Math.random;
    var faces = [], counts = [0, 0, 0];
    for (var k = 0; k < 3; k++) {
      for (var i = 0; i < 4; i++) {
        var up = rand() < 0.5;
        faces.push({ kind: KINDS[k], up: up });
        if (up) counts[k]++;
      }
    }
    return { counts: counts, faces: faces, code: codeOf(counts) };
  }

  function isCount(n) { return typeof n === "number" && n % 1 === 0 && n >= 0 && n <= 4; }

  // counts = [上, 中, 下]（各 0–4）→ "111"
  function codeOf(counts) {
    if (!counts || counts.length !== 3 || !counts.every(isCount)) throw new Error("上、中、下的棋數必須各為 0 到 4");
    return String(counts[0]) + counts[1] + counts[2];
  }

  // 由代碼還原三個數字
  function countsOf(code) { return String(code).split("").map(Number); }

  // 「一上二中三下」式的口語標示（0 顆略去；全 0 為「十二棋全覆」）
  var CN = ["零", "一", "二", "三", "四"];
  function label(counts) {
    var s = [];
    for (var i = 0; i < 3; i++) if (counts[i] > 0) s.push(CN[counts[i]] + KINDS[i]);
    return s.length ? s.join("") : "十二棋全覆";
  }

  return { KINDS: KINDS, toss: toss, codeOf: codeOf, countsOf: countsOf, label: label };
});
