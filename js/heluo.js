/* 河洛理數（舊題陳摶著、邵雍述，《河洛真數》）：由生辰八字起「先天卦、元堂、後天卦」，
 * 再排「大限（陽爻九年、陰爻六年）、流年卦、流月卦、流日卦」。
 * 算法依據《康節說易全書‧河洛真數》卷之一（取數、洛書取卦、蕩卦、寄宮詩、元堂爻位式、換後天卦例、
 * 小象陽爻九年／陰爻六年運行例、起月卦定式、起日卦定式）。純函式，瀏覽器與 Node 皆可使用。
 *
 * 書中沒有寫死、由本程式「依文意推定」的地方（已在各函式註解標明）：
 *   1. 六陽爻／六陰爻的「自上行下」順序（六、五、四…；三、二、初…）。
 *   2. 一日之內子時（23:00–24:00）算當日或次日（預設算次日，可由參數改）。
 *   3. 月卦以節氣月（寅月＝正月）分月；日卦以「節」當日為第一日，一月取三十日，逾三十日者停在最後一日。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./data-meihua.js"), require("./data-zhouyi.js"), require("./core.js"));
  } else {
    root.Heluo = factory(root.MeihuaData, root.ZhouyiData, root.MeihuaCore);
  }
})(this, function (D, Z, C) {
  var STEMS = D.STEMS, BRANCHES = D.BRANCHES;
  var TNAME = ["", "乾", "兌", "離", "震", "巽", "坎", "艮", "坤"]; // 與梅花同一套編號
  var TID = { 乾: 1, 兌: 2, 離: 3, 震: 4, 巽: 5, 坎: 6, 艮: 7, 坤: 8 };

  // 天干取數定局：戊一，乙癸二，庚三，辛四，壬甲六，丁七，丙八，己九
  var STEM_NUM = { 甲: 6, 乙: 2, 丙: 8, 丁: 7, 戊: 1, 己: 9, 庚: 3, 辛: 4, 壬: 6, 癸: 2 };
  // 地支取數定局：亥子一六，寅卯三八，巳午二七，申酉四九，辰戌丑未五十
  var BRANCH_NUM = {
    子: [1, 6], 丑: [5, 10], 寅: [3, 8], 卯: [3, 8], 辰: [5, 10], 巳: [2, 7],
    午: [2, 7], 未: [5, 10], 申: [4, 9], 酉: [4, 9], 戌: [5, 10], 亥: [1, 6]
  };
  // 洛書取卦：一坎 二坤 三震 四巽 五寄中宮 六乾 七兌 八艮 九離
  var LUO = { 1: 6, 2: 8, 3: 4, 4: 5, 6: 1, 7: 2, 8: 7, 9: 3 };

  var YANG_STEMS = "甲丙戊庚壬";
  var POS_NAME = ["", "初", "二", "三", "四", "五", "上"];

  // ---------- 卦的表示：lines = 由初爻到上爻，1 陽 0 陰 ----------
  function trigramOf(l3) { // [初,二,三] → 八卦編號
    for (var id = 1; id <= 8; id++) {
      var b = D.TRIGRAMS[id].bin;
      if (b[0] === l3[0] && b[1] === l3[1] && b[2] === l3[2]) return id;
    }
    throw new Error("bad trigram");
  }
  function linesOf(upper, lower) { return D.TRIGRAMS[lower].bin.concat(D.TRIGRAMS[upper].bin); }
  function hexOf(lines) {
    var lo = trigramOf(lines.slice(0, 3)), up = trigramOf(lines.slice(3, 6));
    var n = Z.HEX_NUM[up - 1][lo - 1];
    var info = Z.HEXAGRAMS[n - 1];
    return { lines: lines.slice(), upper: up, lower: lo, num: n, name: info.name, full: info.full };
  }
  function flip(lines, pos) { var c = lines.slice(); c[pos - 1] = c[pos - 1] ? 0 : 1; return c; }
  function ying(pos) { return pos <= 3 ? pos + 3 : pos - 3; }          // 應爻：初↔四、二↔五、三↔上
  function wrap(pos) { return ((pos - 1) % 6 + 6) % 6 + 1; }
  function yaoName(lines, pos) { // 例：初九、六二、上六
    var yang = lines[pos - 1] === 1;
    if (pos === 1) return "初" + (yang ? "九" : "六");
    if (pos === 6) return "上" + (yang ? "九" : "六");
    return (yang ? "九" : "六") + POS_NAME[pos];
  }

  // ---------- 取數 ----------
  // 單數（天數）、雙數（地數）：每個數字依奇偶分入天數、地數（書：「單者聚為天數，雙者聚為地數」）
  function collect(pillars) {
    var nums = [], tian = 0, di = 0;
    ["year", "month", "day", "hour"].forEach(function (k) {
      var p = pillars[k], s = p[0], b = p[1];
      var list = [STEM_NUM[s]].concat(BRANCH_NUM[b]);
      list.forEach(function (n) { nums.push(n); if (n % 2) tian += n; else di += n; });
    });
    return { nums: nums, tian: tian, di: di };
  }
  // 天數總 25、地數總 30：多出者減去，餘數遇十不用（餘10→1，餘20→2，餘30→3；恰25→5）
  function remain(total, whole) {
    var r = total;
    while (r > whole) r -= whole;
    return r % 10 === 0 ? r / 10 : r % 10;
  }

  // 寄宮詩：上元男艮女坤；下元女兌男離；中元陰女陽男寄艮，陽女陰男寄坤
  function jigong(yuan, male, yang) {
    if (yuan === 1) return male ? 7 : 8;
    if (yuan === 3) return male ? 3 : 2;
    return (male === yang) ? 7 : 8; // 陽男、陰女 → 艮；陽女、陰男 → 坤
  }
  function yuanOfYear(y) { // 1 上元、2 中元、3 下元（弘治甲子 1504 起上元；每六十年一換）
    var k = ((Math.floor((y - 4) / 60) % 3) + 3) % 3;
    return k === 1 ? 1 : (k === 2 ? 2 : 3);
  }
  var YUAN_NAME = ["", "上元", "中元", "下元"];

  // ---------- 元堂 ----------
  // 規則（卷之一「詳元堂爻位式」「陰陽六爻元堂式」）：
  //   子丑寅卯辰巳為陽時、午未申酉戌亥為陰時。陽時取本卦陽爻、從子時數起；陰時取陰爻、從午時數起。
  //   同類爻數 n：一爻→前兩時同在該爻，之後依序寄另一類爻；二爻→往復兩次後寄另一類；
  //   三爻→往來（1,2,3,3,2,1）；四、五爻→先行完同類爻再寄另一類。
  //   六爻純陽／純陰：男女、季節不同（見下）。
  function yuantang(lines, branchIdx, male, yangHalf) {
    var yangHour = branchIdx <= 5;
    var i = yangHour ? branchIdx : branchIdx - 6;
    var k = lines.reduce(function (a, b) { return a + b; }, 0);
    var P = [1, 2, 3, 4, 5, 6];
    var type = yangHour ? 1 : 0;
    if (k === 6 || k === 0) {
      var allYang = k === 6;
      // 乾：男、或女生於夏至後冬至前 → 自下而上；女生於冬至後夏至前 → 自上行下
      // 坤：女、或男生於冬至後夏至前 → 自下而上；男生於夏至後冬至前 → 自上行下
      var up = allYang ? (male || !yangHalf) : (!male || yangHalf);
      var lowerSet = up ? [1, 2, 3, 1, 2, 3] : [3, 2, 1, 3, 2, 1];
      var upperSet = up ? [4, 5, 6, 4, 5, 6] : [6, 5, 4, 6, 5, 4];
      // 自下而上：陽時重數下卦、陰時重數上卦；自上行下：陽時重數上卦、陰時重數下卦
      var set = yangHour ? (up ? lowerSet : upperSet) : (up ? upperSet : lowerSet);
      return set[i];
    }
    var S = P.filter(function (p) { return lines[p - 1] === type; });
    var O = P.filter(function (p) { return lines[p - 1] !== type; });
    var n = S.length, seq;
    if (n === 1) seq = [S[0], S[0]].concat(O);
    else if (n === 2) seq = [S[0], S[1], S[0], S[1]].concat(O);
    else if (n === 3) seq = [S[0], S[1], S[2], S[2], S[1], S[0]];
    else seq = S.concat(O);
    return seq[i];
  }

  // ---------- 先天、後天 ----------
  function build(pillars, opt) {
    var male = opt.male, yearStem = pillars.year[0];
    var yang = YANG_STEMS.indexOf(yearStem) >= 0;
    var yuan = yuanOfYear(opt.yearNum);
    var c = collect(pillars);
    var tr = remain(c.tian, 25), dr = remain(c.di, 30);
    var tianBase = tr, diBase = dr;
    var tianTri = tr === 5 ? jigong(yuan, male, yang) : LUO[tr];
    var diTri = dr === 5 ? jigong(yuan, male, yang) : LUO[dr];
    var tianOnTop = (yang && male) || (!yang && !male); // 陽命男、陰命女：天數在上
    var upper = tianOnTop ? tianTri : diTri, lower = tianOnTop ? diTri : tianTri;
    var xt = hexOf(linesOf(upper, lower));
    var br = BRANCHES.indexOf(pillars.hour[1]);
    var yt = yuantang(xt.lines, br, male, opt.yangHalf !== false);
    // 換後天卦：元堂爻陰陽互變，再外卦入內、內卦出外
    var fl = flip(xt.lines, yt);
    var ht = hexOf(fl.slice(3, 6).concat(fl.slice(0, 3)));
    var ytHt = yt <= 3 ? yt + 3 : yt - 3;
    return {
      pillars: pillars, male: male, yang: yang, yuan: yuan, yuanName: YUAN_NAME[yuan],
      nums: c.nums, tian: c.tian, di: c.di, tianRemain: tianBase, diRemain: diBase,
      tianTrigram: tianTri, diTrigram: diTri, tianOnTop: tianOnTop,
      xiantian: xt, yuantang: yt, houtian: ht, houtianYuantang: ytHt
    };
  }

  // ---------- 大限（先天一輪＋後天一輪，陽爻九年、陰爻六年；以虛歲計，出生當年為一歲）----------
  function daxian(ch) {
    var segs = [], age = 1;
    function round(hex, start, phase) {
      for (var k = 0; k < 6; k++) {
        var pos = wrap(start + k), yang = hex.lines[pos - 1] === 1, yrs = yang ? 9 : 6;
        segs.push({ phase: phase, hex: hex, pos: pos, yao: yaoName(hex.lines, pos), yang: yang,
                    from: age, to: age + yrs - 1, years: yrs });
        age += yrs;
      }
    }
    round(ch.xiantian, ch.yuantang, "先天");
    round(ch.houtian, ch.houtianYuantang, "後天");
    return segs;
  }

  // ---------- 流年（小象）----------
  // 陽爻九年：陽年（甲丙戊庚壬）逢之，首年不變；陰年首年必變。依序變 [本爻, 應爻, 本爻, 本+1 … 本+5, 本爻]。
  // 陰爻六年：自本爻起依序變 本、本+1 … 本+5，每年一變（不分陰陽年）。皆就大限所在之卦累變，換大限即回本卦。
  function yearFlips(seg, yangYear) {
    var L = seg.pos, flips;
    if (seg.yang) {
      flips = [L, ying(L), L, wrap(L + 1), wrap(L + 2), wrap(L + 3), wrap(L + 4), wrap(L + 5), L];
      if (yangYear) flips[0] = 0; // 0 = 本年不變
    } else {
      flips = [L, wrap(L + 1), wrap(L + 2), wrap(L + 3), wrap(L + 4), wrap(L + 5)];
    }
    return flips;
  }
  function liunianAt(segs, age, birthYear) {
    for (var s = 0; s < segs.length; s++) {
      var seg = segs[s];
      if (age < seg.from || age > seg.to) continue;
      var startYear = birthYear + seg.from - 1;
      var yangYear = YANG_STEMS.indexOf(STEMS[((startYear - 4) % 10 + 10) % 10]) >= 0;
      var flips = yearFlips(seg, yangYear);
      var lines = seg.hex.lines.slice(), pos = seg.pos;
      for (var j = 0; j <= age - seg.from; j++) {
        if (flips[j]) { lines = flip(lines, flips[j]); pos = flips[j]; } else { pos = seg.pos; }
      }
      var hx = hexOf(lines);
      return { age: age, seg: seg, hex: hx, pos: pos, yao: yaoName(lines, pos) };
    }
    return null;
  }
  function liunianTable(segs, birthYear) {
    var out = [], last = segs[segs.length - 1].to;
    for (var a = 1; a <= last; a++) out.push(liunianAt(segs, a, birthYear));
    return out;
  }

  // ---------- 流月（起月卦定式）----------
  // 自流年卦（卦＋爻位）的「下一爻」起，每隔一個陽月累變一爻（正、三、五、七、九、十一月）；
  // 雙月（二、四…十二月）為前一陽月卦只變其「應爻」。
  function liuyue(yearHexLines, pos) {
    var months = [], cur = yearHexLines.slice();
    for (var k = 0; k < 6; k++) {
      var p = wrap(pos + k + 1);
      cur = flip(cur, p);
      months.push({ month: 2 * k + 1, hex: hexOf(cur), pos: p, yao: yaoName(cur, p) });
      var q = ying(p), c2 = flip(cur, q);
      months.push({ month: 2 * k + 2, hex: hexOf(c2), pos: q, yao: yaoName(c2, q) });
    }
    return months;
  }

  // ---------- 流日（起日卦定式）----------
  // 以月卦（卦＋爻位）為主，該爻不變，其餘五爻依序（本爻之後一位起）各變一次得五卦；
  // 每卦自初爻至上爻、一爻一日，共六日，五卦三十日。dayIndex 由「節」當日算起（0 起）。
  function liuri(monthHexLines, pos, dayIndex) {
    var d = Math.max(0, Math.min(29, dayIndex));
    var g = Math.floor(d / 6), line = d % 6 + 1;
    var p = wrap(pos + g + 1);
    var lines = flip(monthHexLines, p);
    return { hex: hexOf(lines), line: line, yao: yaoName(lines, line), changed: p, group: g + 1, dayOfGroup: line, dayIndex: d };
  }

  // ---------- 元氣、化工（卷之一「論元氣」「論化工」）----------
  var YUANQI_STEM = { 甲: 1, 壬: 1, 乙: 8, 癸: 8, 丙: 7, 丁: 2, 戊: 6, 己: 3, 庚: 4, 辛: 5 };
  var YUANQI_BRANCH = { 戌: 1, 亥: 1, 未: 8, 申: 8, 丑: 7, 寅: 7, 酉: 2, 子: 6, 午: 3, 卯: 4, 辰: 5, 巳: 5 };
  var YUANQI_REV = { 1: 8, 8: 1, 7: 2, 2: 7, 6: 3, 3: 6, 5: 4, 4: 5 }; // 元氣相反：乾↔坤、艮↔兌、坎↔離、巽↔震
  function trigramsOf(ch) {
    var s = {};
    [ch.xiantian, ch.houtian].forEach(function (h) { s[h.upper] = 1; s[h.lower] = 1; });
    return s;
  }
  function yuanqi(ch) {
    var have = trigramsOf(ch), ys = ch.pillars.year[0], yb = ch.pillars.year[1];
    var t = YUANQI_STEM[ys], d = YUANQI_BRANCH[yb];
    return {
      tian: { trigram: t, name: TNAME[t], has: !!have[t], reverse: !have[t] && !!have[YUANQI_REV[t]] },
      di: { trigram: d, name: TNAME[d], has: !!have[d], reverse: !have[d] && !!have[YUANQI_REV[d]] }
    };
  }
  // 化工以「生月」定：冬至後春分前坎，春分後夏至前震，夏至後秋分前離，秋分後冬至前兌（以太陽黃經分）
  function huagongTrigram(lon) {
    if (lon >= 270) return 6;
    if (lon < 90) return 4;
    if (lon < 180) return 3;
    return 2;
  }
  function huagong(ch, lon) {
    var t = huagongTrigram(lon), have = trigramsOf(ch);
    return { trigram: t, name: TNAME[t], has: !!have[t], reverse: !have[t] && !!have[YUANQI_REV[t]] };
  }

  // ---------- 由西曆時間求八字（臺北時間；年以立春、月以節氣換）----------
  var MONTH_STEM_START = { 甲: 2, 己: 2, 乙: 4, 庚: 4, 丙: 6, 辛: 6, 丁: 8, 壬: 8, 戊: 0, 癸: 0 }; // 年上起月：寅月之干（丙戊庚壬甲）
  var HOUR_STEM_START = { 甲: 0, 己: 0, 乙: 2, 庚: 2, 丙: 4, 辛: 4, 丁: 6, 壬: 6, 戊: 8, 癸: 8 };  // 日上起時：子時之干（甲丙戊庚壬）

  // 一律換算為標準時（UTC+8）取時辰與日期：日光節約時間、日治末期 UTC+9 等鐘面時間先在畫面層換成正確時刻
  function parts8(date) {
    var u = new Date(date.getTime() + 8 * 3600000);
    return { year: u.getUTCFullYear(), month: u.getUTCMonth() + 1, day: u.getUTCDate(), hour: u.getUTCHours(), minute: u.getUTCMinutes() };
  }
  function dayIndex60(p) { // 0 = 甲子；與 core.js 的 dayGanzhi 同一算式
    var jdn = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000) + 2440588;
    return ((jdn + 49) % 60 + 60) % 60;
  }
  // 臺北當地鐘面時間 → 實際時刻（自動處理歷年日光節約時間與 1937–1945 的 UTC+9）
  function wallToDate(y, m, d, h, mi) {
    var want = Date.UTC(y, m - 1, d, h, mi), t = want - 8 * 3600000;
    for (var i = 0; i < 2; i++) {
      var z = C.zonedParts(new Date(t));
      t += want - Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute);
    }
    return new Date(t);
  }

  function pillarsFromDate(date, opt) {
    opt = opt || {};
    var p = parts8(date);
    var lon = C.sunLongitude(date);
    var yearNum = p.year;
    if (p.month <= 2 && lon < 315 && lon >= 200) yearNum -= 1; // 立春（黃經 315°）之前仍屬前一年
    var yi = ((yearNum - 4) % 60 + 60) % 60;
    var ys = STEMS[yi % 10], yb = BRANCHES[yi % 12];
    var sm = C.solarMonth(date); // branchIdx：寅=2 … 丑=1
    var mi = (sm.branchIdx - 2 + 12) % 12; // 0 = 寅月（正月）
    var ms = STEMS[(MONTH_STEM_START[ys] + mi) % 10];
    var mb = BRANCHES[sm.branchIdx];
    var lateZi = p.hour === 23 && opt.lateZiNextDay !== false;
    var di = dayIndex60(lateZi ? parts8(new Date(date.getTime() + 3600000)) : p);
    var dg = { stem: STEMS[di % 10], branch: BRANCHES[di % 12] };
    var hb = Math.floor((p.hour + 1) / 2) % 12;
    var hs = STEMS[(HOUR_STEM_START[dg.stem] + hb) % 10];
    return {
      pillars: { year: ys + yb, month: ms + mb, day: dg.stem + dg.branch, hour: hs + BRANCHES[hb] },
      yearNum: yearNum, monthIdx: mi, lon: lon, nearBoundary: sm.nearBoundary, term: sm.termName
    };
  }

  function fromDate(date, male, opt) {
    opt = opt || {};
    var pf = pillarsFromDate(date, opt);
    return fromPillars(pf.pillars, male, pf.yearNum, pf.lon, { nearBoundary: pf.nearBoundary, term: pf.term, birth: date });
  }

  // 直接輸入八字：yearNum＝出生年（以立春為界的西曆年），lon＝出生時太陽黃經（定生月季節；不知可省略）
  function fromPillars(pillars, male, yearNum, lon, extra) {
    var yangHalf = lon == null ? true : (lon >= 270 || lon < 90);
    var ch = build(pillars, { male: male, yearNum: yearNum, yangHalf: yangHalf });
    ch.birthYear = yearNum;
    ch.lon = lon;
    ch.yangHalf = yangHalf;
    ch.segments = daxian(ch);
    ch.yuanqi = yuanqi(ch);
    ch.huagong = lon == null ? null : huagong(ch, lon);
    ch.extra = extra || {};
    return ch;
  }

  // 某時刻（通常是「現在」）的運程：大限、流年、流月、流日
  function at(ch, date) {
    var p = parts8(date), lon = C.sunLongitude(date);
    var yn = p.year;
    if (p.month <= 2 && lon < 315 && lon >= 200) yn -= 1;
    var age = yn - ch.birthYear + 1;
    var ln = liunianAt(ch.segments, age, ch.birthYear);
    if (!ln) return { age: age, outOfRange: true };
    var sm = C.solarMonth(date);
    var mi = (sm.branchIdx - 2 + 12) % 12;
    var months = liuyue(ln.hex.lines, ln.pos);
    var mon = months[mi];
    var termStart = new Date(date.getTime() - sm.daysSince * 86400000);
    var a = parts8(termStart), b = p;
    var dayIndex = Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86400000);
    var ri = liuri(mon.hex.lines, mon.pos, dayIndex);
    return { age: age, year: yn, segment: ln.seg, liunian: ln, months: months, monthIdx: mi, liuyue: mon, liuri: ri, term: sm.termName, nearBoundary: sm.nearBoundary };
  }

  // 書中斷語依固定用語分段：叶者（相合）、不叶者（不合；底本偶誤作「不吉者」「不時者」）、歲運逢之、女命。各段相接即為原文。
  function splitText(t) {
    var re = /不叶(?:其數)?者(?!也)|不吉者|不時者|[故夫]?叶者|歲運[逢隆]|(?:若是?|如|在)?女命/g, cuts = [{ i: 0, k: "總說" }], m;
    while ((m = re.exec(t))) {
      var w = m[0], prev = m.index ? t[m.index - 1] : "。", k;
      if (/^不/.test(w)) k = "不叶";
      else if (/叶者$/.test(w)) { if (w === "叶者" && !/[。，]/.test(prev)) continue; k = "叶"; }
      else if (/^歲/.test(w)) k = "歲運";
      else { if (!/[。；]/.test(prev)) continue; k = "女命"; }
      if (m.index === 0) cuts[0].k = k; else cuts.push({ i: m.index, k: k });
    }
    return cuts.map(function (c, n) { return { k: c.k, t: t.slice(c.i, n + 1 < cuts.length ? cuts[n + 1].i : t.length) }; });
  }

  return {
    splitText: splitText,
    STEM_NUM: STEM_NUM, BRANCH_NUM: BRANCH_NUM, LUO: LUO, TNAME: TNAME, TID: TID,
    collect: collect, remain: remain, jigong: jigong, yuanOfYear: yuanOfYear, yuantang: yuantang,
    hexOf: hexOf, linesOf: linesOf, flip: flip, ying: ying, yaoName: yaoName,
    build: build, daxian: daxian, liunianAt: liunianAt, liunianTable: liunianTable, liuyue: liuyue, liuri: liuri,
    yuanqi: yuanqi, huagong: huagong, wallToDate: wallToDate, parts8: parts8, pillarsFromDate: pillarsFromDate, fromDate: fromDate, fromPillars: fromPillars, at: at
  };
});
