/* 紫微斗數排盤。依《康節說易全書‧紫微斗數》所收《紫微斗數全書》卷之二安星諸訣（書頁 65–87）。
 * 純函式，瀏覽器與 Node 皆可使用。十二宮以地支編號：子=0、丑=1 … 亥=11。
 *
 * mode "book"（預設，照書）與 "common"（通行排法）只差四處：
 *   1. 大限：書中「陽男陰女從命前一宮起，陰男陽女從命後一宮起」；通行從命宮本身起。
 *      抽查卷四命例圖有標大限的 19 張，16 張同書中口訣，3 張（子產、蕭何、張子房）合於從命宮起。
 *   2. 火星、鈴星：書中只論生年支，卷四命例圖也如此；通行再由該宮起子時順數至生時。
 *   3. 壬年化科：書中「壬梁紫府武」作天府，卷四子羔命例圖同；通行作左輔。
 *   4. 閏月：書中一律作下個月；通行以十五日為界，前半月作本月、後半月作下月。
 * 書中自相出入、本程式擇一者：
 *   - 長生十二神：口訣作「男命順數，女命逆數」，但卷四命例圖的陰男都逆數，與通行的「陽男陰女順、陰男陽女逆」相同，故從圖。
 *   - 庚年化忌：口訣作太陰（庚日武同陰），卷四命例圖有作天相者，故從口訣。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"), require("./heluo.js"));
  else root.Ziwei = factory(root.MeihuaCore, root.Heluo);
})(this, function (C, H) {
  var STEMS = "甲乙丙丁戊己庚辛壬癸", BR = "子丑寅卯辰巳午未申酉戌亥";
  var PALACES = ["命宮", "兄弟", "夫妻", "子女", "財帛", "疾厄", "遷移", "奴僕", "官祿", "田宅", "福德", "父母"];
  // 六十花甲子納音歌，每兩個干支一句
  var NAYIN = ("海中金 爐中火 大林木 路傍土 劍鋒金 山頭火 澗下水 城頭土 白臘金 楊柳木 泉中水 屋上土 霹靂火 松柏木 長流水 " +
    "沙中金 山下火 平地木 壁上土 金箔金 覆燈火 天河水 大驛土 釵釧金 桑柘木 大溪水 沙中土 天上火 石榴木 大海水").split(" ");
  var JU = { 水: 2, 木: 3, 金: 4, 土: 5, 火: 6 }, CN = ["", "", "二", "三", "四", "五", "六"];
  var MAIN = ["紫微", "天機", "太陽", "武曲", "天同", "廉貞", "天府", "太陰", "貪狼", "巨門", "天相", "天梁", "七殺", "破軍"];
  // 祿、權、科、忌
  var SIHUA = {
    甲: "廉貞 破軍 武曲 太陽", 乙: "天機 天梁 紫微 太陰", 丙: "天同 天機 文昌 廉貞", 丁: "太陰 天同 天機 巨門", 戊: "貪狼 太陰 右弼 天機",
    己: "武曲 貪狼 天梁 文曲", 庚: "太陽 武曲 天同 太陰", 辛: "巨門 太陽 文曲 文昌", 壬: "天梁 紫微 天府 武曲", 癸: "破軍 巨門 太陰 貪狼"
  };
  var HUA = ["祿", "權", "科", "忌"];
  var KUIYUE = { 甲: "丑未", 乙: "子申", 丙: "亥酉", 丁: "亥酉", 戊: "丑未", 己: "子申", 庚: "丑未", 辛: "午寅", 壬: "卯巳", 癸: "卯巳" };
  var LUCUN = { 甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子" };
  var BOSHI = ["博士", "力士", "青龍", "小耗", "將軍", "奏書", "飛廉", "喜神", "病符", "大耗", "伏兵", "官府"];
  var CHANGSHENG = ["長生", "沐浴", "冠帶", "臨官", "帝旺", "衰", "病", "死", "墓", "絕", "胎", "養"];
  var MINGZHU = ["貪狼", "巨門", "祿存", "文曲", "廉貞", "武曲", "破軍", "武曲", "廉貞", "文曲", "祿存", "巨門"];
  var SHENZHU = ["火鈴", "天相", "天梁", "天同", "文昌", "天機"];
  var JIEKONG = ["申酉", "午未", "辰巳", "寅卯", "子丑"]; // 甲己、乙庚、丙辛、丁壬、戊癸
  // 十二宮廟旺落陷圖（書頁 87），照錄；書中沒有列的不補。未宮破軍在「廟」「旺」兩格都有，一併列出。
  var LEVELS = ["廟", "旺", "得地", "利益", "平和", "不得地", "落陷"];
  var ABBR = { 紫: "紫微", 機: "天機", 日: "太陽", 武: "武曲", 同: "天同", 貞: "廉貞", 府: "天府", 月: "太陰", 貪: "貪狼", 巨: "巨門", 相: "天相", 梁: "天梁", 殺: "七殺", 破: "破軍",
    昌: "文昌", 曲: "文曲", 存: "祿存", 羊: "擎羊", 陀: "陀羅", 火: "火星", 鈴: "鈴星", 馬: "天馬" };
  var MIAO = [
    "破曲梁存月相府機|同武巨貪羊|昌||紫貞||日火鈴", "紫相殺昌府月曲武羊|梁破|火|貞貪||同日巨|機", "紫相巨府梁殺馬|日|機武破存|同|曲貪貞|陀|昌月",
    "日梁同巨存鈴|紫機昌殺|府貪|曲武火|貞||相月破羊", "府梁貪武羊|日破|紫昌曲殺|機貞|相同巨||月", "同昌曲|紫|府相存||機武殺破梁||月貞貪陀",
    "紫機破梁存|府日武貪巨殺|相||貞|月|同昌曲羊", "紫武破府貪羊陀|梁曲破|相日月|貞昌|巨|同|", "相貞巨殺|紫同|府昌曲武日機|月|貪陀||梁",
    "巨昌機曲|紫羊月府殺|梁|武貪|日同貞||破相", "府梁貪殺武鈴羊陀|月破|紫相|機貞|巨同|日|昌曲", "月同|紫曲巨|府存相|昌|機殺武破||日貪貞梁"
  ];
  var BRIGHT = {};
  MIAO.forEach(function (row, b) {
    row.split("|").forEach(function (s, lv) {
      s.split("").forEach(function (ch) { var k = ABBR[ch] + b; BRIGHT[k] = (BRIGHT[k] ? BRIGHT[k] + "、" : "") + LEVELS[lv]; });
    });
  });

  function m12(n) { return ((n % 12) + 12) % 12; }
  function bi(ch) { return BR.indexOf(ch); }
  function idx60(s, b) { for (var i = s; i < 60; i += 10) if (i % 12 === b) return i; throw new Error("干支不合"); }
  function group(b) { return b % 4; } // 0 申子辰、1 巳酉丑、2 寅午戌、3 亥卯未
  function sihuaOf(stem, common) { var a = SIHUA[stem].split(" "); if (common && stem === "壬") a[2] = "左輔"; return a; }

  // 紫微所在：以局數除生日，商數由寅宮起數，不足之數單退雙進
  function ziweiPos(ju, day) { var q = Math.ceil(day / ju), r = q * ju - day; return m12(2 + q - 1 + (r % 2 ? -r : r)); }
  function brightness(star, b) { return BRIGHT[star + b] || ""; }

  /* o = { stem:"庚", branch:"戌", month:1–12, day:1–30, leap:false, hour:0–11（子=0）, male:true, mode:"book"|"common" } */
  function build(o) {
    var common = o.mode === "common", ys = STEMS.indexOf(o.stem), yb = bi(o.branch), h = o.hour, d = o.day;
    if (ys < 0 || yb < 0 || ys % 2 !== yb % 2) throw new Error("生年干支不合");
    if (!(o.month >= 1 && o.month <= 12 && d >= 1 && d <= 30 && h >= 0 && h <= 11)) throw new Error("月、日、時超出範圍");
    var nextMonth = !!o.leap && (common ? d > 15 : true), m = (o.month - 1 + (nextMonth ? 1 : 0)) % 12; // m：正月=0
    var yang = ys % 2 === 0, fwd = yang === !!o.male, dir = fwd ? 1 : -1;
    var ming = m12(2 + m - h), shen = m12(2 + m + h);
    var stemAt = function (b) { return ((ys % 5) * 2 + 2 + m12(b - 2)) % 10; }; // 五虎遁：寅宮起
    var nayin = NAYIN[idx60(stemAt(ming), ming) >> 1], elem = nayin.slice(-1), ju = JU[elem];

    var pos = {}, zw = ziweiPos(ju, d), tf = m12(4 - zw), g = group(yb);
    [["紫微", 0], ["天機", -1], ["太陽", -3], ["武曲", -4], ["天同", -5], ["廉貞", -8]].forEach(function (x) { pos[x[0]] = m12(zw + x[1]); });
    [["天府", 0], ["太陰", 1], ["貪狼", 2], ["巨門", 3], ["天相", 4], ["天梁", 5], ["七殺", 6], ["破軍", 10]].forEach(function (x) { pos[x[0]] = m12(tf + x[1]); });
    pos["文昌"] = m12(10 - h); pos["文曲"] = m12(4 + h);
    pos["左輔"] = m12(4 + m); pos["右弼"] = m12(10 - m);
    pos["天魁"] = bi(KUIYUE[o.stem][0]); pos["天鉞"] = bi(KUIYUE[o.stem][1]);
    var lu = bi(LUCUN[o.stem]);
    pos["祿存"] = lu; pos["擎羊"] = m12(lu + 1); pos["陀羅"] = m12(lu - 1);
    pos["天馬"] = [2, 11, 8, 5][g];
    pos["火星"] = m12([2, 3, 1, 9][g] + (common ? h : 0)); pos["鈴星"] = m12([10, 10, 3, 10][g] + (common ? h : 0));
    pos["地劫"] = m12(11 + h); pos["天空"] = m12(11 - h);
    var minor = {
      天刑: m12(9 + m), 天姚: m12(1 + m), 三台: m12(pos["左輔"] + d - 1), 八座: m12(pos["右弼"] - d + 1),
      天哭: m12(6 - yb), 天虛: m12(6 + yb), 龍池: m12(4 + yb), 鳳閣: m12(10 - yb), 台輔: m12(6 + h), 封誥: m12(2 + h),
      紅鸞: m12(3 - yb), 天喜: m12(9 - yb), 解神: m12(10 - yb), 天傷: m12(ming - 7), 天使: m12(ming - 5)
    };
    var xun = m12(yb - ys + 10), voids = { 旬空: [xun, m12(xun + 1)], 截空: JIEKONG[ys % 5].split("").map(bi) };

    var hua = {}; sihuaOf(o.stem, common).forEach(function (s, i) { hua[s] = HUA[i]; });
    var cs0 = { 火: 2, 木: 11, 土: 8, 金: 5, 水: 8 }[elem];
    var dx0 = common ? ming : m12(ming + dir);

    var palaces = [];
    for (var b = 0; b < 12; b++) {
      var k = m12(ming - b), step = m12((b - dx0) * dir);
      var P = { branch: BR[b], idx: b, stem: STEMS[stemAt(b)], name: PALACES[k], isMing: b === ming, isShen: b === shen, main: [], aux: [], minor: [], voids: [],
        boshi: BOSHI[m12((b - lu) * dir)], changsheng: CHANGSHENG[m12((b - cs0) * dir)], daxian: { from: ju + step * 10, to: ju + step * 10 + 9 } };
      palaces.push(P);
    }
    Object.keys(pos).forEach(function (s) {
      var p = palaces[pos[s]], it = { name: s, bright: brightness(s, pos[s]), hua: hua[s] || "" };
      (MAIN.indexOf(s) >= 0 ? p.main : p.aux).push(it);
    });
    Object.keys(minor).forEach(function (s) { palaces[minor[s]].minor.push(s); });
    Object.keys(voids).forEach(function (s) { voids[s].forEach(function (x) { palaces[x].voids.push(s); }); });

    return { input: o, mode: common ? "common" : "book", yang: yang, male: !!o.male, forward: fwd, monthUsed: m + 1, leapShift: nextMonth,
      ming: ming, shen: shen, nayin: nayin, elem: elem, ju: ju, juName: elem + CN[ju] + "局", mingZhu: MINGZHU[ming], shenZhu: SHENZHU[yb % 6],
      pos: pos, minor: minor, sihua: sihuaOf(o.stem, common), palaces: palaces };
  }

  // 小限：寅午戌人起辰、申子辰人起戌、巳酉丑人起未、亥卯未人起丑；男順女逆
  function xiaoxian(ch, age) { return m12([10, 7, 4, 1][group(bi(ch.input.branch))] + (ch.male ? 1 : -1) * (age - 1)); }
  var TONG = ["命宮", "財帛", "疾厄", "夫妻", "福德", "官祿"]; // 童限：未入大限之前，一歲一宮
  function daxianAt(ch, age) {
    if (age < 1) return null;
    if (age < ch.ju) return { child: true, palace: ch.palaces.filter(function (p) { return p.name === TONG[age - 1]; })[0] };
    var hit = ch.palaces.filter(function (p) { return age >= p.daxian.from && age <= p.daxian.to; })[0];
    return hit ? { child: false, palace: hit } : null;
  }
  // 流年：year 為農曆年（以正月初一換年）
  function liunian(ch, year, birthYear) {
    var s = ((year - 4) % 10 + 10) % 10, b = m12(year - 4), age = year - birthYear + 1, lu = bi(LUCUN[STEMS[s]]);
    return { year: year, age: age, ganzhi: STEMS[s] + BR[b], taisui: b, xiaoxian: xiaoxian(ch, age), daxian: daxianAt(ch, age),
      doujun: m12(b - (ch.monthUsed - 1) + ch.input.hour),
      stars: { 流祿: lu, 流羊: m12(lu + 1), 流陀: m12(lu - 1), 喪門: m12(b + 2), 白虎: m12(b + 8), 吊客: m12(b - 2), 官府: m12(b + 4), 天德: m12(9 + b), 月德: m12(b) } };
  }

  // 由西曆時刻換成農曆生辰。以東經 120 度標準時計（臺灣日光節約時間已扣除）；23 點後預設算次日子時
  function lunarOf(date, lateZiNextDay) {
    var p = H.parts8(date), add = p.hour === 23 && lateZiNextDay !== false ? 1 : 0;
    var l = C.lunarInfo(new Date(Date.UTC(p.year, p.month - 1, p.day + add, 4)));
    return { year: l.year, stem: l.ganzhi[0], branch: l.ganzhi[1], month: l.month, day: l.day, leap: l.isLeap, hour: Math.floor((p.hour + 1) / 2) % 12 };
  }
  function fromDate(date, male, opt) {
    opt = opt || {};
    var l = lunarOf(date, opt.lateZiNextDay);
    var ch = build({ stem: l.stem, branch: l.branch, month: l.month, day: l.day, leap: l.leap, hour: l.hour, male: male, mode: opt.mode });
    ch.lunar = l;
    return ch;
  }

  // ---------- 書中論斷（資料在 data-ziwei-lun.js）----------
  var SHA = ["擎羊", "陀羅", "火星", "鈴星", "天空", "地劫"];
  function fixed(t) { return t.replace(/([^〔〕，。；、]{1,2})〔([^〕]{1,2})〕/g, function (m, a, b) { return a.slice(0, Math.max(0, a.length - b.length)) + b; }); }
  // 從「天府同，諧老；天相同，宜年少」這類條文中，取出同宮的星 names 所在的各句
  function together(text, names) {
    var out = [];
    text.split(/[。；]/).forEach(function (seg) {
      var ps = seg.split("，");
      ps.forEach(function (x, k) {
        var f = fixed(x); if (!/同$/.test(f)) return;
        var who = f.slice(0, -1).split("、"); if (!names.some(function (n) { return who.indexOf(n) >= 0; })) return;
        var e = k + 1; while (e < ps.length && !/同$/.test(ps[e])) e++;
        if (e > k + 1) out.push(ps.slice(k, e).join("，"));
      });
    });
    return out;
  }
  // 這一宮要論的星：沒有主星時借對宮主星
  function starsOf(ch, i) {
    var p = ch.palaces[i], main = p.main, borrow = !main.length;
    if (borrow) main = ch.palaces[m12(i + 6)].main;
    return { borrow: borrow, main: main, all: main.map(function (x) { return x.name; }).concat(p.aux.map(function (x) { return x.name; })),
      hua: main.concat(p.aux).filter(function (x) { return x.hua; }) };
  }
  function shaOf(ch, i) {
    var o = [];
    [0, 4, 6, 8].forEach(function (k) { ch.palaces[m12(i + k)].aux.forEach(function (x) { if (SHA.indexOf(x.name) >= 0) o.push(x.name); }); });
    return o;
  }
  function mingKey(n) { return n === "天魁" || n === "天鉞" ? "魁鉞" : n; }
  // 某宮的書中論斷：items = [{name, page, plain:[白話], quote:[同宮各句], src:[[標題, 原文]], note}]，missing = 書中此宮沒有列的星
  function judge(ch, i, data) {
    var p = ch.palaces[i], S = starsOf(ch, i), sx = ch.male ? "男" : "女", items = [], missing = [], seen = {};
    if (p.name === "命宮") {
      var add = function (key, name, bright) {
        var d = data.ming[key]; if (!d || seen[key]) { if (!d) missing.push(name); return; } seen[key] = 1;
        var w = d.白話, it = { name: name, page: d.p, plain: w.白 ? [w.白] : [], quote: [], src: [], note: d.n || "" };
        ["命", sx].forEach(function (k) { if (w[k]) it.plain.push((k === "命" ? "" : k + "命：") + w[k]); });
        (d.文 || []).forEach(function (t) { it.src.push(["", t]); });
        if (d.位 && !bright) {
          var hit = d.位.filter(function (x) { return x[0].indexOf(p.branch) >= 0; });
          hit.forEach(function (x) { it.src.push([p.branch + "宮", x[1]]); it.quote.push(x[1]); });
          it.quoteLab = "在" + p.branch + "宮的句子";
        }
        ["命", sx].forEach(function (k) { (d[k] || []).forEach(function (t) { it.src.push([k === "命" ? "入命歌" : sx + "命歌", t]); }); });
        items.push(it);
      };
      S.main.forEach(function (x) { add(x.name, x.name, S.borrow); });
      p.aux.forEach(function (x) { add(mingKey(x.name), mingKey(x.name) === "魁鉞" ? "天魁、天鉞" : x.name); });
      if (S.all.indexOf("火星") >= 0 || S.all.indexOf("鈴星") >= 0) add("火鈴", "火星、鈴星合論");
      S.hua.forEach(function (x) { add("化" + x.hua, x.name + "化" + x.hua); });
      if (S.hua.length) add("四化", "四化總論");
    } else {
      var g = data.gong[p.name], one = function (n, label) {
        var k = g.s[n]; if (k === undefined) { missing.push(n); return; } if (seen[k]) return; seen[k] = 1;
        var t = g.t[k], names = Object.keys(g.s).filter(function (x) { return g.s[x] === k; });
        items.push({ name: label || names.join("、"), page: g.p, plain: [t[1]], quote: n === "總論" ? [] : together(t[0], S.all.filter(function (x) { return x !== n; })), src: t[0] ? [["", t[0]]] : [], note: "" });
      };
      if (g.s.總論 !== undefined) one("總論");
      S.all.forEach(function (n) { one(n); });
      Object.keys(g.s).forEach(function (n) { if (/^定|^歲限$/.test(n)) one(n); });
    }
    return { items: items, missing: missing, borrow: S.borrow, sha: shaOf(ch, i) };
  }
  // 大限、小限走到某宮時的「入限」論斷
  function limitOf(ch, i, data) {
    var S = starsOf(ch, i), keys = [], out = [];
    S.all.forEach(function (n) { n = mingKey(n); if (keys.indexOf(n) < 0) keys.push(n); });
    if (S.all.indexOf("火星") >= 0 && S.all.indexOf("鈴星") >= 0) keys.push("火鈴");
    if (S.all.indexOf("地劫") >= 0 && S.all.indexOf("天空") >= 0) keys.push("劫空");
    ch.palaces[i].minor.forEach(function (n) { if (n === "天傷" || n === "天使") keys.push(n); });
    S.hua.forEach(function (x) { keys.push("化" + x.hua); });
    keys.forEach(function (k) {
      var d = data.ming[k]; if (!d || !d.限) return;
      var h = S.hua.filter(function (x) { return "化" + x.hua === k; })[0];
      out.push({ name: h ? h.name + k : k === "魁鉞" ? "天魁、天鉞" : k === "劫空" ? "地劫、天空" : k === "火鈴" ? "火星、鈴星" : k, page: d.p, plain: d.白話.限, src: (k === "天傷" || k === "天使" ? d.文 : []).concat(d.限) });
    });
    return { items: out, borrow: S.borrow };
  }

  return { PALACES: PALACES, MAIN: MAIN, LEVELS: LEVELS, BR: BR, STEMS: STEMS, HUA: HUA, ziweiPos: ziweiPos, brightness: brightness, build: build,
    xiaoxian: xiaoxian, daxianAt: daxianAt, liunian: liunian, lunarOf: lunarOf, fromDate: fromDate,
    together: together, judge: judge, limitOf: limitOf };
});
