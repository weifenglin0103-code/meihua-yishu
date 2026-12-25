/* 產生 js/data-zi-extra.js：一字占的左右筆畫、常用聲調
 * 用法：npm pack hanzi-writer-data@2.0.1 to-jyutping@3.1.1，各自解開後
 *   node tools/build-zi-extra.js <hanzi-writer-data/package> <to-jyutping/package>
 * 左右筆畫：
 *   1. 左右可以分開的字（明、海、郎）：左邊的筆畫、右邊的筆畫；全字以康熙筆畫為準，差額（氵＝4、阝＝7 或 8…）補在部首那一邊。
 *   2. 分不開的字（天、花、國）：逐筆看位置；橫跨中線的，撇歸左、橫捺點歸右（書頁 17：丿為左，一、乀、丶為右）。
 * 聲調：粵語 1、4 聲為平，2、5 為上，3、6 為去，收 p／t／k 為入。《廣韻》有多讀時用它挑常用的一個；《廣韻》沒有的字用它代替。 */
"use strict";
const fs = require("fs"), path = require("path");
const [hw, jy] = process.argv.slice(2), Zi = require("../js/data-zi.js");
const J = require(path.join(path.resolve(jy), "dist/index.cjs"));

// 在臺灣本身就是正字，原字表卻當成別字的簡化字來算（姜→薑、范→範、松→鬆…）；另「服」依月部四畫訂正。人工逐字核對
const FIX = {};
"儿2 几2 卜2 么3 尸3 丑4 丰4 云4 仆4 扎5 伙6 划6 夸6 扑6 朴6 虫6 佣7 听7 坏7 里7 岳8 帘8 服8 松8 杰8 咸9 姜9 冢10 挂10 晒10 症10 范11 苧11 荐12 霉15".split(" ").forEach(x => { FIX[x[0]] = +x.slice(1); });
const strokesOf = (ch, N) => FIX[ch] || Zi.strokes[ch] || N;

function leftOf(ch, d) {
  const M = d.medians, N = M.length, rad = d.radStrokes || [];
  const box = M.map(p => { const x = p.map(q => q[0]), y = p.map(q => q[1]); return { a: Math.min(...x), b: Math.max(...x), cx: x.reduce((s, v) => s + v, 0) / x.length, cy: y.reduce((s, v) => s + v, 0) / y.length, s: p[0], e: p[p.length - 1] }; });
  const T = strokesOf(ch, N), diff = T - N, lo = Math.min(...box.map(b => b.a)), hi = Math.max(...box.map(b => b.b)), C = (lo + hi) / 2;
  let best = null;
  for (let k = 1; k < N; k++) {
    const max = Math.max(...box.slice(0, k).map(b => b.b)), min = Math.min(...box.slice(k).map(b => b.a)), gap = min - max;
    const isRad = rad.length && ((rad.length === k && rad.every(i => i < k)) || (rad.length === N - k && rad.every(i => i >= k)));
    // 切在部首與其餘之間時，容許筆畫稍微交錯；不是部首的切法要分得乾淨，而且兩邊至少兩畫（免得把「心」「國」的第一筆切出來）
    const over = isRad ? (max - min) / Math.max(1, hi - lo) : 0, mid = (max + min) / 2;
    if (isRad ? over > 0.2 || Math.abs(mid - C) > (hi - lo) * 0.36 : gap < -20 || k < 2 || N - k < 2) continue;
    const score = (isRad ? 1000 : 0) + gap - Math.abs((max + min) / 2 - C) / 2;
    if (!best || score > best.score) best = { k, score };
  }
  let L;
  if (best) {
    const k = best.k, inL = rad.filter(i => i < k).length;
    L = k; if (diff && inL * 2 >= rad.length) L += diff;                    // 差額給部首那邊
    return { L: Math.max(0, Math.min(T, L)), T, split: true };
  }
  if (diff >= 3 && rad.length >= 3 && rad.length <= 4 && rad[0] === N - rad.length && rad.reduce((s, i) => s + box[i].cy, 0) / rad.length < 600) return { L: Math.min(T, diff + rad.length), T, split: true };   // 辶、廴 在左
  L = 0;
  box.forEach(b => {
    if (b.a < C - 60 && b.b > C + 60) { if (b.e[0] < b.s[0] - 40 && b.e[1] < b.s[1] - 60) L++; }   // 橫跨中線：撇歸左
    else if (b.cx < C - 25) L++;
  });
  if (diff >= 3 && rad.length >= 3) {
    const cy = rad.reduce((s, i) => s + box[i].cy, 0) / rad.length;
    L += cy > 600 ? Math.ceil(diff / 2) : diff;                             // 艹（6 畫）左右各半；辶（7 畫）在左
  } else if (diff > 0) {
    const cx = rad.length ? rad.reduce((s, i) => s + box[i].cx, 0) / rad.length : C;
    if (cx < C) L += diff;
  }
  return { L: Math.max(0, Math.min(T, L)), T, split: false };
}

const left = {}, info = {};
fs.readdirSync(hw).filter(f => /^.\.json$/u.test(f)).forEach(f => {
  const ch = f.slice(0, -5), r = leftOf(ch, JSON.parse(fs.readFileSync(path.join(hw, f), "utf8")));
  info[ch] = r; (left[r.L] = left[r.L] || []).push(ch);
});
// 筆順資料沒有的常用字（Big5 常用字範圍）：左邊是哪個部件就取那個部件的康熙筆畫；上下或包圍的字逐字拆，寫成「字＋左半筆畫」
const SIDE = { 2: "伋佺倣偺偯偭僇僎僩儔儐儳", 3: "姍姅媼嬝嬤堉堝塭塒墦壎壙崁嶔巉啣啗嘐嚐嚶囁", 4: "汙汍汎沘沬泜洸浬涊浥湲湩溼潠濬澦澴濩瀲懍惇愒憮抆揹搾搆撚撢擭攩晅昤晞暍暘暸梱梡梂枴栘榣檣櫂櫝櫬櫺欐煖焜燐燸犛獰獺玀歿",
  5: "玥珪琍琺琯琿璘璟璿瓖瓚祐秈砠硿磧礪礫穋穠", 6: "絃紲紱絰綑綾綰緇緙緹縑縝縐縲繅繈縿縯繙糝脰脤臏蜆蛺裯褕襬", 7: "訐訏訑証詁詖詻詨誥誧諍誶諼譁譆譟讜跦跼踫踡蹕輜輞輳轔軏觼豭",
  8: "釙釭鈐鈇鈑鈸鉋鉑鉍鈹錡銻鍍鍰鍚鍔鎰鎘鎚鎗鏑鏃鏜鏝鏍鏘鏤鏗鐃鐳鐸鐫鑤阬", 9: "餽韉韹鞦", 10: "騵驃驍髏", 11: "鯈鯀鰍" };
const SPLIT = {};
Object.keys(SIDE).forEach(k => { for (const c of SIDE[k]) SPLIT[c] = +k; });
// 右邊是部首、或左邊部件較大的字
("郃6 甽5 鄗10 酈19 鄘11 觔7 彫8 勣11 劻6 歜13 歟14 毬4 敔7 剴10 鴃4 鶸10 鸛18 雊5 頫6 餅9 鉼8 痠7 瘍7 瘉7 瘺8 疢6 痳9 賡8 賻7 釅14 顴18 齣15 颺9 羶6 " +
 "杗3 沍4 芣5 帟4 玆5 屘5 屝6 勗5 菴6 萇5 喫7 萵7 筧6 徬3 塽6 慇8 榦8 犖7 箇7 箄7 蓆8 蓀8 遝7 迺7 迆7 邐7 墜8 箠7 綞6 蔆9 燄8 簑9 篛8 簍8 篠7 褽9 賸8 鍪8 闋8 闐8 霤9 藷10 鏨10 蘗11 籐9 籣11 籥11 靨12 鷥12 靄12 鱟12 鼇12 黌12 灤4 冢5 凂3 玈5")
  .split(" ").filter(Boolean).forEach(x => { SPLIT[[...x][0]] = +x.slice(1); });
Object.keys(SPLIT).forEach(ch => {
  const T = strokesOf(ch, 0); if (info[ch] || !T || SPLIT[ch] >= T || /[0-9]/.test(ch)) return;
  info[ch] = { L: SPLIT[ch], T, split: true }; (left[SPLIT[ch]] = left[SPLIT[ch]] || []).push(ch);
});
const tone = {}, stat = { fill: 0, pick: 0 };
const toneOf = j => { const m = /^([a-z]+)([1-6])$/.exec(j || ""); return !m ? 0 : /[ptk]$/.test(m[1]) ? 4 : { 1: 1, 4: 1, 2: 2, 5: 2, 3: 3, 6: 3 }[m[2]]; };
new Set(Object.keys(Zi.strokes).concat(Object.keys(Zi.tones), Object.keys(info))).forEach(ch => {
  const cand = Zi.tones[ch] || ""; if (cand.length === 1) return;
  let t = 0; try { t = toneOf((J.getJyutpingList(ch)[0] || [])[1]); } catch (e) { /* 沒有讀音 */ }
  if (!t) return;
  if (!cand) stat.fill++;
  else {
    // 口語變調（錢 cin2）：另有同音的平聲讀法時取平聲
    if (t === 2 && cand.indexOf("1") >= 0) { const c = (J.getJyutpingCandidates(ch)[0] || [])[1] || [], b = c[0].slice(0, -1); if (c[0].endsWith("2") && c.some(x => x.slice(0, -1) === b && /[14]$/.test(x))) t = 1; }
    if (cand.indexOf(t) < 0 && t === 3 && cand.indexOf("2") >= 0) t = 2;     // 濁上變去
    if (cand.indexOf(t) < 0 || String(t) === cand[0]) return;
    stat.pick++;
  }
  (tone[t] = tone[t] || []).push(ch);
});
const pack = o => JSON.stringify(Object.keys(o).sort((a, b) => a - b).reduce((r, k) => { r[k] = o[k].sort().join(""); return r; }, {}));
fs.writeFileSync(path.join(__dirname, "../js/data-zi-extra.js"), `/* 字占補充字表（由 tools/build-zi-extra.js 產生，勿手改）
 * left：一字占的左半筆畫 → 有這個筆畫數的字；右半＝康熙全字筆畫－左半。由筆順資料推算，不是書中所列。
 *       來源 hanzi-writer-data 2.0.1（源自 Make Me a Hanzi 與 Arphic 字型，Arphic Public License）；只取計算後的筆畫數，不含字形。
 * fix：訂正原字表的全字筆畫（人工核對）。
 * total：康熙字表沒有的字，用現代筆畫。
 * tone：常用聲調（1 平、2 上、3 去、4 入）。《廣韻》多讀時挑常用的，《廣韻》未收的字代用。來源 to-jyutping 3.1.1（BSD-2-Clause）的粵語讀音。
 */
(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.ZiExtra=f();})(this,function(){return {"left":${pack(left)},"fix":${JSON.stringify(FIX)},"total":${JSON.stringify(Object.keys(info).filter(c => !Zi.strokes[c]).reduce((r, c) => { r[c] = info[c].T; return r; }, {}))},"tone":${pack(tone)}};});
`);
console.log("左右", Object.keys(info).length, "可分", Object.values(info).filter(r => r.split).length, "聲調", stat);
if (process.env.SHOW) for (const c of process.env.SHOW) console.log(c, info[c] ? info[c].L + "+" + (info[c].T - info[c].L) + (info[c].split ? " 分" : "") : "無", "調", Zi.tones[c] || "-", Object.keys(tone).find(k => tone[k].includes(c)) || "");
