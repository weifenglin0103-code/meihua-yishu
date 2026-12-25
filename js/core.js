/* 梅花易數核心演算法（純函式，瀏覽器與 Node 通用） */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./data-meihua.js"), require("./data-zhouyi.js"), require("./data-baihua.js"));
  } else {
    root.MeihuaCore = factory(root.MeihuaData, root.ZhouyiData, root.BaihuaData);
  }
})(this, function (D, Z, B) {
  var T = D.TRIGRAMS;
  var TZ = "Asia/Taipei"; // 時間起卦一律以臺北時間（UTC+8）計算

  // ---------- 基本取數（p.13）----------
  function mod8(n) { var r = n % 8; return r === 0 ? 8 : r; }   // 卦以八除，除盡取坤(8)
  function mod6(n) { var r = n % 6; return r === 0 ? 6 : r; }   // 爻以六除，除盡取上爻(6)

  function findTrigram(bin) {
    for (var id = 1; id <= 8; id++) {
      var b = T[id].bin;
      if (b[0] === bin[0] && b[1] === bin[1] && b[2] === bin[2]) return id;
    }
    throw new Error("找不到對應的八卦");
  }

  // ---------- 五行關係 ----------
  function relation(tiElem, otherElem) {
    var R = D.RELATIONS;
    if (tiElem === otherElem) return R.bihe;
    if (D.SHENG[otherElem] === tiElem) return R.yongSheng;
    if (D.KE[tiElem] === otherElem) return R.tiKe;
    if (D.SHENG[tiElem] === otherElem) return R.tiSheng;
    return R.yongKe; // D.KE[otherElem] === tiElem
  }

  // ---------- 建卦：由 上卦、下卦、動爻 求本卦、互卦、變卦、體用 ----------
  function buildHexagram(upper, lower, dong) {
    var lines = T[lower].bin.concat(T[upper].bin); // 由下而上
    var huLower = findTrigram([lines[1], lines[2], lines[3]]); // 下互：2、3、4 爻（p.14）
    var huUpper = findTrigram([lines[2], lines[3], lines[4]]); // 上互：3、4、5 爻
    var bianLines = lines.slice();
    bianLines[dong - 1] = bianLines[dong - 1] === 1 ? 0 : 1;   // 動爻陰陽互變（p.13）
    var bianLower = findTrigram(bianLines.slice(0, 3));
    var bianUpper = findTrigram(bianLines.slice(3, 6));
    var dongInLower = dong <= 3;                               // 動爻所在之卦為用，另一卦為體
    var num = function (u, l) { return Z.HEX_NUM[u - 1][l - 1]; };
    var hexInfo = function (n) { return Z.HEXAGRAMS[n - 1]; };
    var h = {
      upper: upper, lower: lower, dong: dong, lines: lines,
      hu: { upper: huUpper, lower: huLower, lines: T[huLower].bin.concat(T[huUpper].bin) },
      bian: { upper: bianUpper, lower: bianLower, lines: bianLines },
      dongInLower: dongInLower,
      tiId: dongInLower ? upper : lower,
      yongId: dongInLower ? lower : upper,
      // 體互：與體同一側的互卦；用互：另一側（p.145）
      huTiId: dongInLower ? huUpper : huLower,
      huYongId: dongInLower ? huLower : huUpper,
      bianYongId: dongInLower ? bianLower : bianUpper, // 動爻一側之卦，變後即「變卦之用」
      num: { ben: num(upper, lower), hu: num(huUpper, huLower), bian: num(bianUpper, bianLower) }
    };
    h.name = { ben: hexInfo(h.num.ben).full, hu: hexInfo(h.num.hu).full, bian: hexInfo(h.num.bian).full };
    h.pureQianKun = (upper === lower && (upper === 1 || upper === 8)); // 乾為天、坤為地（p.14 另有「乾坤無互」之說）
    return h;
  }

  // ---------- 時辰、農曆 ----------
  function branchOfHour(hour) { return Math.floor((hour + 1) / 2) % 12 + 1; } // 23-0 時為子(1)…21-22 時為亥(12)

  function zonedParts(date) {
    var f = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric"
    });
    var o = {};
    f.formatToParts(date).forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
    return o;
  }

  // 農曆表：1899–2100 年，每年四碼（36 進位）。低 13 位元為各月大小（1＝三十日，正月在最低位，閏月依序插入），其上為閏月月份。
  // 不直接用瀏覽器內建農曆：它在 1917、1922、1954、1955、1987、1998、2012、2018、2027、2030、2070 年有月首差一日或閏月錯置。
  // 本表已用天文朔日計算核對。
  var LUNAR_START = Date.UTC(1899, 1, 10) / 86400000, LUNAR_FIRST = 1899, LUNAR_TABLE =
    "02511j2q01g202w5100a018r023f0thy012i028p0h8y01g217ad027902170zor00j1012j0ew902p51e3602vm02lh10st021i00ja0tkl01ck02w90ioi" +
    "02vm14iu010r021j0zau028q01ck0lvt01ft1cpf0237010r13yz023x012i0uol02as02890hw302391cfh0112023x0zvu014i02p10oqy02mi1gnp023b" +
    "011y141h025101ci0s6d02w5018q0lg7023f1cgq012i0295107m028i02790tor02171inf00j1012l146h02p502oi0v1h02lh1wel021i00ja131x01cl" +
    "02w911n602vm02li0l06021j1iom00nu01cl103t01ft01ar0tgr010r021n0guy012i1dn902as028910ur0239010t0re502451p62015e02p117pm02mi" +
    "02hh0tgu011y02450gxe01ci14th01et018r0y3b02i301220l3q0295224y028i0279174b021700x70wnv014d02960i1e02oi1e0502lh021h0zot00xi" +
    "014l0lnu02x51klu02vm02li13yu021j00ye0qmt01g501ft0lub01ar1cff010r021n0ztm012i02910tvu028a1jth0239010t14190245014a0rl102p1" +
    "02mi0olx02hi1d8u011y02450zw201ci02w50s3u01aj1h1z00x70123142e029601g20tut0285022z0gpn00x7";
  function lunarFromTable(y, m, d) {
    var n = Date.UTC(y, m - 1, d) / 86400000 - LUNAR_START;
    if (n < 0) return null;
    for (var i = 0; i < LUNAR_TABLE.length / 4; i++) {
      var v = parseInt(LUNAR_TABLE.substr(i * 4, 4), 36), leap = v >> 13, count = leap ? 13 : 12;
      for (var k = 0; k < count; k++) {
        var len = 29 + (v >> k & 1);
        if (n < len) return { year: LUNAR_FIRST + i, month: leap && k >= leap ? k : k + 1, day: n + 1, isLeap: !!leap && k === leap };
        n -= len;
      }
    }
    return null;
  }

  function lunarInfo(date) {
    var z = zonedParts(date), l = lunarFromTable(z.year, z.month, z.day);
    if (!l) {                                                  // 超出表的範圍才用內建農曆
      var raw = {};
      new Intl.DateTimeFormat("en-u-ca-chinese", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric" })
        .formatToParts(date).forEach(function (p) { raw[p.type] = p.value; });
      l = { year: parseInt(raw.relatedYear, 10), month: parseInt(raw.month, 10), day: parseInt(raw.day, 10), isLeap: /bis|閏|leap/i.test(raw.month) };
    }
    var ry = l.year;
    return {
      year: ry, month: l.month, day: l.day, isLeap: l.isLeap,
      yearBranchNum: ((ry - 4) % 12 + 12) % 12 + 1, // 子=1…亥=12（p.14）
      ganzhi: D.STEMS[((ry - 4) % 10 + 10) % 10] + D.BRANCHES[((ry - 4) % 12 + 12) % 12]
    };
  }

  // ---------- 節氣月令（太陽視黃經，低精度公式，誤差約 0.01° ≈ 15 分鐘）----------
  function sunLongitude(date) {
    var jd = date.getTime() / 86400000 + 2440587.5;
    var n = jd - 2451545.0;
    var L = (280.460 + 0.9856474 * n) % 360;
    var g = ((357.528 + 0.9856003 * n) % 360) * Math.PI / 180;
    var lam = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
    return ((lam % 360) + 360) % 360;
  }

  function solarMonth(date) {
    var lam = sunLongitude(date);
    var rel = (((lam - 315) % 360) + 360) % 360;
    var idx = Math.floor(rel / 30);
    var into = rel - 30 * idx;
    var perDay = 0.9856;
    return {
      mode: "solar", branchIdx: D.MONTH_BRANCH_IDX[idx], termName: D.TERMS[idx], longitude: lam,
      daysSince: into / perDay, daysUntil: (30 - into) / perDay,
      nearBoundary: into / perDay < 1.5 || (30 - into) / perDay < 1.5
    };
  }

  function lunarMonthBranch(lunar) { // 正月建寅：農曆 m 月 → 地支索引
    return { mode: "lunar", branchIdx: (lunar.month + 1) % 12, termName: "農曆" + lunar.month + "月", nearBoundary: false };
  }

  function seasonOfBranchIdx(i) {
    var b = D.BRANCHES[i];
    if (b === "寅" || b === "卯") return "spring";
    if (b === "巳" || b === "午") return "summer";
    if (b === "申" || b === "酉") return "autumn";
    if (b === "亥" || b === "子") return "winter";
    return "earth"; // 辰未戌丑
  }

  // 月令資訊：mode = "solar"（節氣）或 "lunar"（農曆月）
  function monthContext(date, mode) {
    var lunar = lunarInfo(date);
    var m = mode === "lunar" ? lunarMonthBranch(lunar) : solarMonth(date);
    m.branch = D.BRANCHES[m.branchIdx];
    m.season = seasonOfBranchIdx(m.branchIdx);
    m.seasonName = D.SEASON_NAMES[m.season];
    return m;
  }

  function stateOf(elem, season) { return D.WANGXIANG[season][elem]; }

  // ---------- 起卦方法：都回傳 { upper, lower, dong, steps[], method, input } ----------
  function fromNumbers(n1, n2, n3, dongMode) {
    var upper = mod8(n1), lower = mod8(n2);
    var total = dongMode === "third" ? n3 : n1 + n2 + n3;
    var dong = mod6(total);
    return {
      method: "number", upper: upper, lower: lower, dong: dong, input: { n1: n1, n2: n2, n3: n3, dongMode: dongMode },
      steps: [
        "第一數 " + n1 + " ÷ 8 餘 " + (n1 % 8) + " → 上卦 " + T[upper].name + "（" + upper + "）",
        "第二數 " + n2 + " ÷ 8 餘 " + (n2 % 8) + " → 下卦 " + T[lower].name + "（" + lower + "）",
        dongMode === "third"
          ? "第三數 " + n3 + " ÷ 6 餘 " + (n3 % 6) + " → 動爻 第 " + dong + " 爻"
          : "總數 " + n1 + "+" + n2 + "+" + n3 + " = " + total + " ÷ 6 餘 " + (total % 6) + " → 動爻 第 " + dong + " 爻（書：以重卦總數除六，p.13）"
      ]
    };
  }

  // 年月日時起例（p.14）：年月日數為上卦；加時數為下卦；年月日時總數除六取動爻
  function fromYMDH(y, m, d, h, extra) {
    var s3 = y + m + d, s4 = s3 + h;
    var upper = mod8(s3), lower = mod8(s4), dong = mod6(s4);
    return {
      method: "time", upper: upper, lower: lower, dong: dong, input: Object.assign({ y: y, m: m, d: d, h: h }, extra || {}),
      steps: [
        "年數 " + y + "（地支序）＋ 月數 " + m + " ＋ 日數 " + d + " ＝ " + s3 + " ÷ 8 餘 " + (s3 % 8) + " → 上卦 " + T[upper].name,
        "加時辰數 " + h + " ＝ " + s4 + " ÷ 8 餘 " + (s4 % 8) + " → 下卦 " + T[lower].name,
        "總數 " + s4 + " ÷ 6 餘 " + (s4 % 6) + " → 動爻 第 " + dong + " 爻"
      ]
    };
  }

  function fromDate(date) {
    var lunar = lunarInfo(date);
    var hp = zonedParts(date);
    var hb = branchOfHour(hp.hour);
    var r = fromYMDH(lunar.yearBranchNum, lunar.month, lunar.day, hb, { whenISO: date.toISOString() });
    r.lunar = lunar; r.hourBranchNum = hb; r.hourBranch = D.BRANCHES[hb - 1];
    r.steps.unshift("臺北時間 " + hp.year + "-" + pad(hp.month) + "-" + pad(hp.day) + " " + pad(hp.hour) + ":" + pad(hp.minute) +
      " ＝ 農曆" + lunar.ganzhi + "年" + (lunar.isLeap ? "閏" : "") + lunar.month + "月" + lunar.day + "日 " + r.hourBranch + "時" +
      "（年支序 " + lunar.yearBranchNum + "、時辰數 " + hb + "）");
    return r;
  }

  // 物數占／聲音占（p.15）：物數（或聲數）為上卦，時辰數為下卦；總數除六取動爻
  function fromObject(n, date) {
    var hp = zonedParts(date), hb = branchOfHour(hp.hour);
    var upper = mod8(n), lower = mod8(hb), dong = mod6(n + hb);
    return {
      method: "object", upper: upper, lower: lower, dong: dong, input: { n: n, hourBranchNum: hb, whenISO: date.toISOString() },
      hourBranchNum: hb, hourBranch: D.BRANCHES[hb - 1],
      steps: [
        "物數／聲數 " + n + " ÷ 8 餘 " + (n % 8) + " → 上卦 " + T[upper].name,
        "時辰 " + D.BRANCHES[hb - 1] + "（數 " + hb + "）÷ 8 餘 " + (hb % 8) + " → 下卦 " + T[lower].name,
        "總數 " + n + "+" + hb + " ＝ " + (n + hb) + " ÷ 6 餘 " + ((n + hb) % 6) + " → 動爻 第 " + dong + " 爻"
      ]
    };
  }

  function fromManual(upper, lower, dong) {
    return {
      method: "manual", upper: upper, lower: lower, dong: dong, input: { upper: upper, lower: lower, dong: dong },
      steps: ["手動指定：上卦 " + T[upper].name + "、下卦 " + T[lower].name + "、動爻第 " + dong + " 爻"]
    };
  }

  function randomInt(maxInclusive) {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      var a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % maxInclusive) + 1;
    }
    return Math.floor(Math.random() * maxInclusive) + 1;
  }

  // ---------- 體用斷語（本程式的簡化評分；規則依據 p.74-78, 127, 145, 148）----------
  var LEVELS = [
    [4, "大吉"], [2, "吉"], [0.5, "小吉"], [-0.5, "平"], [-2, "小凶"], [-4, "凶"], [-Infinity, "大凶"]
  ];
  function levelOf(score) {
    for (var i = 0; i < LEVELS.length; i++) if (score >= LEVELS[i][0]) return LEVELS[i][1];
    return "大凶";
  }

  function analyze(h, month) {
    var ti = T[h.tiId], yong = T[h.yongId];
    var season = month.season;
    var items = [];
    function add(role, tid, weight) {
      var t = T[tid], rel = relation(ti.elem, t.elem), st = stateOf(t.elem, season);
      items.push({ role: role, trigram: t, rel: rel, weight: weight, score: rel.score * weight, state: st });
    }
    add("用卦", h.yongId, 1);
    add("體互", h.huTiId, 1);       // 體互最緊（p.145）
    add("用互", h.huYongId, 0.5);   // 用互次之
    add("變卦", h.bianYongId, 1);   // 變為事之終（p.145）

    var tiState = stateOf(ti.elem, season);
    var parts = [{ label: "體卦 " + ti.name + "（" + ti.elem + "）在" + month.seasonName + "月令為「" + tiState + "」（體宜乘旺，p.148）",
                   score: D.STATE_SCORE[tiState] }];
    items.forEach(function (it) {
      parts.push({ label: it.role + " " + it.trigram.name + "（" + it.trigram.elem + "）：" + it.rel.label + (it.weight !== 1 ? "（權重 " + it.weight + "）" : ""),
                   score: it.score });
      if (it.rel.key === "yongKe" && it.state === "旺")
        parts.push({ label: it.role + " 剋體且氣旺（克體之卦宜衰，p.148）", score: -1 });
      if (it.rel.key === "yongSheng" && it.state === "旺")
        parts.push({ label: it.role + " 生體且氣旺", score: 0.5 });
    });
    var total = parts.reduce(function (a, p) { return a + p.score; }, 0);

    // 先後之應（p.75）：用吉變凶先吉後凶；用凶變吉先凶後吉
    var yongGood = items[0].rel.score > 0, bianGood = items[3].rel.score > 0;
    var process = null;
    if (items[0].rel.score !== items[3].rel.score || yongGood !== bianGood) {
      if (yongGood && !bianGood) process = "用卦吉而變卦不利：先吉後凶，收尾宜謹慎。";
      else if (!yongGood && bianGood) process = "用卦不利而變卦轉吉：先凶後吉，先難後易。";
    }

    // 象意提示：列出生體／剋體之卦所主（p.75-76）
    var hints = [];
    items.forEach(function (it) {
      if (it.rel.key === "yongSheng") hints.push({ role: it.role, trigram: it.trigram, kind: "生體", text: D.SHENG_TI[it.trigram.id] });
      if (it.rel.key === "yongKe") hints.push({ role: it.role, trigram: it.trigram, kind: "剋體", text: D.KE_TI[it.trigram.id] });
    });

    // 應期參考（p.148）：生體、比和之五行當令月為吉期；剋體之五行當令月為凶期
    var helpElems = [ti.elem], hurtElems = [];
    Object.keys(D.SHENG).forEach(function (e) { if (D.SHENG[e] === ti.elem) helpElems.push(e); });
    Object.keys(D.KE).forEach(function (e) { if (D.KE[e] === ti.elem) hurtElems.push(e); });
    var months = function (els) { return els.map(function (e) { return e + "旺（" + D.ELEM_MONTHS[e].join("、") + "月）"; }); };

    return {
      ti: ti, yong: yong, tiState: tiState, items: items, parts: parts,
      total: total, level: levelOf(total), process: process, hints: hints,
      timing: { good: months(helpElems), bad: months(hurtElems) },
      note: h.pureQianKun ? "乾、坤純卦的互卦與本卦相同；原書另有「乾坤無互，互其變卦」之說（p.14），此處保留計算結果。" : null
    };
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }


  // ---------- 字占（p.15-22）----------
  // 只取漢字（忽略標點、空白、數字、英文）
  function hanChars(text) {
    var out = [];
    for (var ch of String(text || "")) {
      var c = ch.codePointAt(0);
      if ((c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF) || (c >= 0xF900 && c <= 0xFAFF) || (c >= 0x20000 && c <= 0x2FFFF)) out.push(ch);
    }
    return out;
  }
  // 依字數決定算法：1 字拆左右畫；2、3 字數筆畫；4–10 字用古四聲；11 字以上只數字數
  function charMethodFor(n) {
    if (n <= 0) return "none";
    if (n === 1) return "single";
    if (n <= 3) return "stroke";
    if (n <= 10) return "tone";
    return "count";
  }
  var TONE_NAME = { 1: "平", 2: "上", 3: "去", 4: "入" };
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  function charResult(kind, upper, lower, dong, input, steps) {
    return { method: "char", upper: upper, lower: lower, dong: dong, input: Object.assign({ kind: kind, text: input.chars.join("") }, input), steps: steps };
  }

  // 一字：左半筆畫為陽畫取上卦，右半為陰畫取下卦，全畫除六取動爻（p.17）
  function fromOneChar(ch, left, right) {
    if (left + right < 1) throw new Error("筆畫不能都是 0");
    var upper = mod8(left), lower = mod8(right), dong = mod6(left + right);
    return charResult("single", upper, lower, dong, { chars: [ch], left: left, right: right }, [
      "「" + ch + "」左半 " + left + " 畫 ÷ 8 餘 " + (left % 8) + " → 上卦 " + T[upper].name,
      "右半 " + right + " 畫 ÷ 8 餘 " + (right % 8) + " → 下卦 " + T[lower].name,
      "全畫 " + (left + right) + " ÷ 6 餘 " + ((left + right) % 6) + " → 動爻 第 " + dong + " 爻"]);
  }

  // 二字：前字畫為上卦，後字畫為下卦（p.17）；三字：前一字為上卦，後二字畫和為下卦（p.18）；總畫數除六取動爻
  function fromCharStrokes(chars, strokes) {
    var n = chars.length, up = strokes.slice(0, 1), lo = strokes.slice(1);
    var u = sum(up), l = sum(lo), total = u + l;
    var upper = mod8(u), lower = mod8(l), dong = mod6(total);
    return charResult("stroke", upper, lower, dong, { chars: chars, strokes: strokes }, [
      "上卦取「" + chars.slice(0, 1).join("") + "」" + up.join("+") + " ＝ " + u + " 畫 ÷ 8 餘 " + (u % 8) + " → " + T[upper].name,
      "下卦取「" + chars.slice(1).join("") + "」" + lo.join("+") + " ＝ " + l + " 畫 ÷ 8 餘 " + (l % 8) + " → " + T[lower].name,
      "總畫數 " + total + " ÷ 6 餘 " + (total % 6) + " → 動爻 第 " + dong + " 爻"]);
  }

  // 四字至十字：不數筆畫，改用平上去入（1-4）之數；前後分半（奇數字數則上卦少一字）（p.18-20）
  function fromCharTones(chars, tones) {
    var n = chars.length, upLen = Math.floor(n / 2);
    var u = sum(tones.slice(0, upLen)), l = sum(tones.slice(upLen)), total = u + l;
    var upper = mod8(u), lower = mod8(l), dong = mod6(total);
    var show = function (a, b) { return chars.slice(a, b).map(function (c, i) { return c + TONE_NAME[tones[a + i]] + tones[a + i]; }).join(" "); };
    return charResult("tone", upper, lower, dong, { chars: chars, tones: tones }, [
      "上卦（前 " + upLen + " 字）：" + show(0, upLen) + " ＝ " + u + " ÷ 8 餘 " + (u % 8) + " → " + T[upper].name,
      "下卦（後 " + (n - upLen) + " 字）：" + show(upLen, n) + " ＝ " + l + " ÷ 8 餘 " + (l % 8) + " → " + T[lower].name,
      "聲調總數 " + total + " ÷ 6 餘 " + (total % 6) + " → 動爻 第 " + dong + " 爻"]);
  }

  // 書中各字數的取象（p.17–21）；n > 10 用最後一條
  var CHAR_BOOK = [["一字為太極未判，以左為陽畫，右為陰畫", 17], ["二字為兩儀平分，以一字為上卦，以一字為下卦", 17], ["三字為三才，以一字為上卦，二字為下卦", 18], ["四字為四象，平分上下為卦", 18],
    ["五字為五行，以二字為上卦，三字為下卦", 19], ["六字為六爻之象，平分上下為卦", 19], ["七字為數齊七政，以三字為上卦，四字為下卦", 19], ["八字為八卦定位，平分上下為卦", 20],
    ["九字為九疇之義，以四字為上卦，五字為下卦", 20], ["十字為成數，平分上下為卦", 20], ["十一字以上，不用平仄聲音調之，止用字數", 21]];
  function charBook(n) { return CHAR_BOOK[Math.min(n, 11) - 1]; }
  // 查字表，帶入每個字的數。ZD＝data-zi.js、ZX＝data-zi-extra.js（都可以沒有）。查不到的填 0，由使用者自己填
  function charLookup(chars, ZD, ZX) {
    ZD = ZD || { strokes: {}, tones: {} }; ZX = ZX || { fix: {}, total: {}, left: {}, tone: {} };
    function find(o, c) { for (var k in o) if (o[k].indexOf(c) >= 0) return +k; return -1; }
    return chars.map(function (c) {
      var st = ZX.fix[c] || ZD.strokes[c] || ZX.total[c] || 0, L = find(ZX.left, c), cand = ZD.tones[c] || "", t = find(ZX.tone, c);
      return { ch: c, strokes: st, left: st && L >= 0 ? L : null, right: st && L >= 0 ? st - L : null, cand: cand, tone: t > 0 ? t : cand ? +cand[0] : 0, guess: !cand && t > 0 };
    });
  }

  // 十一字以上：只數字數；偶數對半，奇數則上卦少一字；字數除六取動爻（p.21，範例 77 字 → 坎上艮下、五爻動）
  function fromCharCount(chars) {
    var n = chars.length, upLen = Math.floor(n / 2), loLen = n - upLen;
    var upper = mod8(upLen), lower = mod8(loLen), dong = mod6(n);
    return charResult("count", upper, lower, dong, { chars: chars.slice(0, 200), count: n }, [
      "共 " + n + " 字，上卦取 " + upLen + " 字、下卦取 " + loLen + " 字",
      upLen + " ÷ 8 餘 " + (upLen % 8) + " → 上卦 " + T[upper].name + "；" + loLen + " ÷ 8 餘 " + (loLen % 8) + " → 下卦 " + T[lower].name,
      "總字數 " + n + " ÷ 6 餘 " + (n % 6) + " → 動爻 第 " + dong + " 爻"]);
  }

  // ---------- 十應（p.176-181、p.112）----------
  // 日干支：以臺北時間當日 00:00 換日；JDN + 49 對 60 取餘，0 = 甲子（2000-01-01 為戊午日）
  function dayGanzhi(date) {
    var p = zonedParts(date);
    var jdn = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000) + 2440588;
    var idx = (((jdn + 49) % 60) + 60) % 60;
    var stem = D.STEMS[idx % 10], branch = D.BRANCHES[idx % 12];
    return { idx: idx, stem: stem, branch: branch, ganzhi: stem + branch, elem: D.BRANCH_ELEM[branch] };
  }

  function pickOption(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i];
    return null;
  }

  // inputs: { dir, weather, place, people, object, omen }；都是選填（字串），omen 為 "good" / "bad" / ""
  function analyzeYing(h, when, inputs) {
    inputs = inputs || {};
    var ti = T[h.tiId], yong = T[h.yongId], O = D.YING_OPTIONS;
    var items = [];
    function judge(rel) {
      return rel.tone === "good" ? "吉" : (rel.tone === "bad" ? "凶" : "不吉（耗洩）");
    }
    function addByTrigram(key, title, opt) {
      if (!opt) return;
      var t = T[opt.id], rel = relation(ti.elem, t.elem);
      items.push({ key: key, title: title, detail: opt.v + " → " + t.name + "（" + t.elem + "）", rel: rel, score: rel.score, verdict: judge(rel) });
    }
    addByTrigram("dir", "方應", pickOption(O.dir, inputs.dir));
    addByTrigram("weather", "天時應", pickOption(O.weather, inputs.weather));
    addByTrigram("place", "地理應", pickOption(O.place, inputs.place));
    addByTrigram("people", "人事應", pickOption(O.people, inputs.people));
    addByTrigram("object", "外應", pickOption(O.object, inputs.object));

    // 日應：日辰（日支）五行與體卦；並看日辰對用卦的扶抑（p.179）
    var dg = dayGanzhi(when);
    var relDay = relation(ti.elem, dg.elem);
    var dayNote = "";
    var relDayYong = relation(yong.elem, dg.elem);
    var yongBoosted = relDayYong.key === "bihe" || relDayYong.key === "yongSheng"; // 日辰比和或生助用卦
    var yongRel = relation(ti.elem, yong.elem);
    if (yongBoosted && yongRel.key === "yongKe") dayNote = "日辰扶助剋體之用卦，凶勢更重。";
    else if (yongBoosted && (yongRel.key === "yongSheng" || yongRel.key === "bihe")) dayNote = "日辰扶助生體之用卦，吉勢更大。";
    items.push({ key: "day", title: "日應", detail: dg.ganzhi + "日（日辰屬" + dg.elem + "）", rel: relDay, score: relDay.score, verdict: judge(relDay), note: dayNote });

    // 刻應（三要）：起卦當下所見所聞之吉凶徵兆
    if (inputs.omen === "good") items.push({ key: "omen", title: "刻應", detail: "當下見聞為吉兆", rel: D.RELATIONS.bihe, score: 1, verdict: "吉" });
    if (inputs.omen === "bad") items.push({ key: "omen", title: "刻應", detail: "當下見聞為凶兆", rel: D.RELATIONS.yongKe, score: -1, verdict: "凶" });

    var outer = items.reduce(function (a, it) { return a + it.score; }, 0);
    var outerLevel = outer >= 1 ? "吉" : (outer <= -1 ? "凶" : "平");
    return { items: items, dayGanzhi: dg, outerScore: outer, outerLevel: outerLevel, answered: items.filter(function (i) { return i.key !== "day"; }).length };
  }

  // 內外合斷（p.112〈十應目論〉）：內卦 = 體用互變；外卦 = 十應
  function combineInnerOuter(inner, outer) {
    var iG = inner.total >= 0.5, iB = inner.total <= -0.5;
    var oG = outer.outerLevel === "吉", oB = outer.outerLevel === "凶";
    var text, tone;
    if (iG && oG) { text = "內外皆吉，斷然吉。"; tone = "good"; }
    else if (iB && oB) { text = "內外皆凶，斷然凶。"; tone = "bad"; }
    else if (iG && oB) { text = "內卦吉而外應凶：吉事反被破壞，進行中須防阻礙。"; tone = "warn"; }
    else if (iB && oG) { text = "內卦凶而外應吉：凶中有解，尚有轉機。"; tone = "warn"; }
    else { text = "內外吉凶不明確，須詳察事理，不可膠柱鼓瑟。"; tone = "warn"; }
    return { text: text, tone: tone };
  }

  // ---------- 綜合吉凶（單一結論）----------
  // 內卦（體用互變）給出基本等級；外應（十應）依〈十應目論〉（p.112）調整一級：
  // 內外皆吉再進一級、皆凶再退一級；內吉外凶、內凶外吉則互相抵銷一級。
  // 只有使用者真的填了外應（不含自動算出的日應）才會調整，避免僅憑日應改動結論。
  var LADDER = ["大凶", "凶", "小凶", "平", "小吉", "吉", "大吉"];
  function levelTone(level) { var i = LADDER.indexOf(level); return i >= 4 ? "good" : (i === 3 ? "warn" : "bad"); }
  function levelSymbol(level) { var i = LADDER.indexOf(level); return i >= 4 ? "▲" : (i === 3 ? "●" : "▼"); } // 不只靠顏色：附符號
  function combineOverall(a, ying) {
    var i = LADDER.indexOf(a.level), applied = ying.answered > 0, shift = 0;
    if (applied) { if (ying.outerLevel === "吉") shift = 1; else if (ying.outerLevel === "凶") shift = -1; }
    var j = Math.max(0, Math.min(LADDER.length - 1, i + shift));
    var level = LADDER[j];
    return {
      level: level, tone: levelTone(level), symbol: levelSymbol(level), inner: a.level, outer: ying.outerLevel,
      shift: j - i, applied: applied,
      text: applied ? ying.combined.text : "未填外應，綜合以體用互變為準（可在起卦區「進階」補填）。"
    };
  }

  // 結論卡用的白話摘要：一句話 + 最多四條理由
  var REL_PHRASE = { bihe: "比和，彼此相合，百事順遂", yongSheng: "用生體，有進益之喜", tiKe: "體剋用，諸事偏吉",
                     tiSheng: "體生用，氣被洩耗", yongKe: "用剋體，諸事不利" };
  function summarize(h, a, month, ying, overall) {
    var ti = T[h.tiId], yong = T[h.yongId], yi = a.items[0], bi = a.items[3];
    var reasons = [];
    reasons.push({ label: "體用", tone: yi.rel.tone, text: "體" + ti.name + "（" + ti.elem + "）、用" + yong.name + "（" + yong.elem + "）：" + REL_PHRASE[yi.rel.key] + "。" });
    var endText = a.process ? a.process
      : (bi.rel.key === "bihe" || bi.rel.key === "yongSheng") ? "變卦（終局）" + bi.rel.label + "體卦，終局有利。"
      : bi.rel.key === "yongKe" ? "變卦（終局）剋體，終局不利。"
      : bi.rel.key === "tiSheng" ? "變卦（終局）耗洩體卦，後勢偏弱。" : "變卦（終局）受體卦剋制，局面可掌控。";
    reasons.push({ label: "變化", tone: a.process ? "warn" : bi.rel.tone, text: endText });
    var st = a.tiState;
    reasons.push({ label: "月令", tone: (st === "旺" || st === "相") ? "good" : (st === "休" ? "warn" : "bad"),
                   text: month.branch + "月（" + month.seasonName + "）：體卦" + ti.name + "（" + ti.elem + "）為「" + st + "」。" });
    reasons.push({ label: "外應", tone: overall.applied ? ying.combined.tone : "warn", text: overall.text });
    var headline = "綜合「" + overall.level + "」：" + REL_PHRASE[yi.rel.key] + (a.process ? "；" + a.process.replace(/。$/, "") : "") + "。";
    if (overall.applied && overall.shift !== 0) headline += "（外應" + overall.outer + "，由「" + overall.inner + "」調整）";
    // 評分與月令旺衰方向相反時，在一句話中明講，避免結論卡與理由列互相矛盾
    var li = LADDER.indexOf(overall.level);
    if (li >= 4 && (st === "囚" || st === "死")) headline += "　但體卦" + ti.name + "於" + month.branch + "月為「" + st + "」，氣勢失位，宜謹慎、勿躁進。";
    else if (li <= 2 && (st === "旺" || st === "相")) headline += "　不過體卦" + ti.name + "於" + month.branch + "月為「" + st + "」，得時令之助，凶勢可緩。";
    return { headline: headline, reasons: reasons };
  }

  // ---------- 白話解讀（給看不懂文言的人）----------
  // 把體用互變、月令、外應、動爻階段，改寫成日常說法；所有字句來自 data-baihua.js，這裡只負責組合。
  function plainReading(h, a, month, ying, overall) {
    var ti = T[h.tiId], yong = T[h.yongId], P = B.TRI;
    var yi = a.items[0], hu = [a.items[1], a.items[2]], bi = a.items[3];
    var st = a.tiState;

    // 過程：互卦（體互、用互）
    var hg = hu.filter(function (x) { return x.rel.tone === "good"; }).length, hb = hu.filter(function (x) { return x.rel.tone === "bad"; }).length;
    var process = hb === 2 ? "過程比較辛苦，阻力多。" : hg === 2 ? "過程中有助力，推進順利。" : hb === 1 && hg === 0 ? "過程中會遇到一些阻礙或消耗。" : hg === 1 && hb === 0 ? "過程中大致順利，有一點助力。" : "過程有起有落，要有心理準備。";
    var ending = B.ENDING[bi.rel.key];
    var turn = a.process ? (a.process.indexOf("先吉後凶") >= 0 ? "一開始順利，但後面會變差，要注意收尾。" : "一開始不順，但後面會好轉，先難後易。") : "";

    // 一句話：等級 + 你與事情的關係 + 反向提醒
    var li = LADDER.indexOf(overall.level);
    // 「現在」（用卦與體的關係）與「最後」（變卦）：方向相反用「但」，相同用「而且」，其餘用「，」
    var cur = yi.rel.tone, fin = bi.rel.tone;
    var conj = (cur === "good" && fin === "bad") || (cur === "bad" && fin === "good") ? "，但" : (cur === fin && cur !== "warn" ? "，而且" : "，");
    var headline = "整體「" + overall.level + "」——" + B.LEVEL[overall.level] + "。現在" + B.REL[yi.rel.key].head + conj + B.ENDING_SHORT[bi.rel.key] + "。";
    if (overall.applied && overall.shift > 0) headline += "外在情況也在幫你，整體更好。";
    if (overall.applied && overall.shift < 0) headline += "外在情況不太配合，要打點折扣。";
    if (li >= 4 && (st === "囚" || st === "死")) headline += "不過以現在的月份看，你這一方力量偏弱，可以做，但步子放小一點。";
    else if (li <= 2 && (st === "旺" || st === "相")) headline += "不過以現在的月份看，你這一方力量不弱，壞的程度可以緩一些。";

    var outer = overall.applied
      ? (overall.shift > 0 ? "你填的外在情況對你有幫助，把整體往好的方向推了一級。" : overall.shift < 0 ? "你填的外在情況不太配合，把整體往壞的方向拉了一級。" : "你填的外在情況沒有明顯影響。")
      : "你沒有填外在情況（方位、天氣、遇到的人等），所以這裡沒有加分或扣分。";
    var reasons = [
      { label: "你與事情", tone: yi.rel.tone, text: "你是「" + ti.name + "」（" + P[h.tiId].trait + "），事情是「" + yong.name + "」（" + P[h.yongId].trait + "）。" + B.REL[yi.rel.key].text },
      { label: "發展", tone: bi.rel.tone === "bad" || hb === 2 ? "bad" : (bi.rel.tone === "good" && hb === 0 ? "good" : "warn"), text: process + ending + turn },
      { label: "時機", tone: (st === "旺" || st === "相") ? "good" : (st === "休" ? "warn" : "bad"), text: B.MONTH[st] + "（以" + month.branch + "月來看）" + (li >= 4 && (st === "囚" || st === "死") ? "不過整體仍可以，步子放小一點就好。" : "") },
      { label: "外在", tone: overall.applied ? (overall.shift > 0 ? "good" : overall.shift < 0 ? "bad" : "warn") : "warn", text: outer }
    ];

    // 建議：等級 + 階段 + 發展 + 外在
    var advice = [B.ADVICE_LEVEL[overall.level], B.ADVICE_STAGE[h.dong - 1][li >= 4 ? 0 : li === 3 ? 1 : 2]];
    if (turn) advice.push(a.process.indexOf("先吉後凶") >= 0 ? "前半段順利時不要放鬆，把收尾做穩。" : "前面不順時先撐住，後面會慢慢好轉。");
    if (st === "死" || st === "囚") advice.push(li >= 4 ? "這個月你的力量偏弱，可以做，但步子放小一點。" : "目前時機偏弱，重要的事可以等月份轉換、或先做準備。");
    if (!overall.applied) advice.push("若想判斷更準，可以在起卦時補填當下的方位、天氣、遇到的人事物。");

    return {
      headline: headline, reasons: reasons, advice: advice, stage: B.STAGE[h.dong - 1],
      you: ti.name + "（" + P[h.tiId].img + "）：" + P[h.tiId].trait, thing: yong.name + "（" + P[h.yongId].img + "）：" + P[h.yongId].trait,
      path: { ben: B.HEX[h.num.ben - 1][0], hu: B.HEX[h.num.hu - 1][0], bian: B.HEX[h.num.bian - 1][0] },
      terms: B.TERMS, process: process, ending: ending
    };
  }

  // 某一卦的白話（供畫面取用）：{ theme, guaci, yao: [..] }
  function plainHex(n) {
    var x = B.HEX[n - 1], alt = B.ALT || {};
    // altYao[i] = 第 i+1 爻的「另有一說」（沒有則為 ""）；altGuaci = 卦辭的另有一說
    return { theme: x[0], guaci: x[1], yao: x[2], altGuaci: alt[n + "-0"] || "",
             altYao: x[2].map(function (_, i) { return alt[n + "-" + (i + 1)] || ""; }) };
  }

  // ---------- 一次完成：起卦結果 + 建卦 + 月令 + 分析 + 十應 + 綜合 ----------
  function cast(divination, whenDate, monthMode, yingInputs) {
    var h = buildHexagram(divination.upper, divination.lower, divination.dong);
    var month = monthContext(whenDate, monthMode || "solar");
    var a = analyze(h, month);
    var ying = analyzeYing(h, whenDate, yingInputs);
    ying.combined = combineInnerOuter(a, ying);
    var overall = combineOverall(a, ying);
    var summary = summarize(h, a, month, ying, overall);
    var plain = plainReading(h, a, month, ying, overall);
    return { divination: divination, hexagram: h, month: month, analysis: a, ying: ying, overall: overall, summary: summary, plain: plain, when: whenDate, yingInputs: yingInputs || {} };
  }

  return {
    mod8: mod8, mod6: mod6, findTrigram: findTrigram, relation: relation, buildHexagram: buildHexagram,
    branchOfHour: branchOfHour, zonedParts: zonedParts, lunarInfo: lunarInfo, sunLongitude: sunLongitude,
    solarMonth: solarMonth, monthContext: monthContext, seasonOfBranchIdx: seasonOfBranchIdx, stateOf: stateOf,
    fromNumbers: fromNumbers, fromYMDH: fromYMDH, fromDate: fromDate, fromObject: fromObject, fromManual: fromManual,
    randomInt: randomInt, analyze: analyze, levelOf: levelOf, cast: cast, TZ: TZ,
    dayGanzhi: dayGanzhi, analyzeYing: analyzeYing, combineInnerOuter: combineInnerOuter,
    plainHex: plainHex, plainReading: plainReading,
    LADDER: LADDER, levelTone: levelTone, levelSymbol: levelSymbol, combineOverall: combineOverall, summarize: summarize,
    hanChars: hanChars, charMethodFor: charMethodFor, fromOneChar: fromOneChar, charBook: charBook, charLookup: charLookup, fromCharStrokes: fromCharStrokes,
    fromCharTones: fromCharTones, fromCharCount: fromCharCount
  };
});
