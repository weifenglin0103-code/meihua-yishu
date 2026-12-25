/* 梅花易數排盤：介面與資料儲存 */
(function () {
  "use strict";
  var C = window.MeihuaCore, D = window.MeihuaData, Z = window.ZhouyiData;
  var T = D.TRIGRAMS;

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  // ---------- 設定（localStorage，可能被瀏覽器禁用，全部 try/catch）----------
  var PREFS_KEY = "meihua.prefs.v1", HIST_KEY = "meihua.history.v1";
  // 結論卡一律顯示；以下為「依據」區塊的顯示開關
  var SHOW_ITEMS = [
    ["plain", "多說一點（卦在說什麼、四個方面、現在的階段）"], ["text", "本卦卦辭、大象、動爻爻辭與小象"], ["tuan", "彖傳（解釋卦辭）"], ["tiyong", "體用生剋表"], ["month", "月令旺衰（旺相休囚死）"],
    ["ying", "十應與外應"], ["verdict", "象意、應期與評分明細"], ["extra", "互卦、變卦的卦辭"],
    ["xiang", "體卦、用卦的類象"], ["steps", "起卦計算過程"], ["sources", "原書依據頁碼"]
  ];
  var DEFAULT_PREFS = {
    monthMode: "solar", dongMode: "sum", autosave: true,
    theme: "auto",               // 外觀：auto（跟隨系統）/ light / dark
    lastMethod: "random",        // 記住上次使用的起卦方式；預設「一鍵起卦」
    mode: "simple",              // 結果顯示：simple（結論與白話）／full（再加推算依據，項目由 show 決定）
    mv: 3,                       // 起卦方式排序版本（版本 3：預設改為一鍵起卦）
    open: { plain: true },       // 依據區塊的展開狀態（預設只展開「白話解讀」；文言原文需要時再展開）
    show: { plain: true, steps: true, text: true, tuan: true, extra: false, tiyong: true, month: true, verdict: true, ying: true, xiang: false, sources: false, poem: true }
  };
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function loadPrefs() {
    var p = JSON.parse(JSON.stringify(DEFAULT_PREFS));
    try {
      var s = JSON.parse(lsGet(PREFS_KEY) || "null");
      if (s) {
        Object.assign(p, s, { show: Object.assign(p.show, s.show || {}), open: Object.assign({}, DEFAULT_PREFS.open, s.open || {}) });
        if (!s.mode) p.mode = "full";   // 已經在用的人：維持原本看得到推算依據
        if (!s.mv || s.mv < 2) p.open = { plain: true };
        if (!s.mv || s.mv < 3) { p.lastMethod = "random"; p.mv = 3; }   // 舊版預設要自己填數字；改成一鍵起卦，之後仍會記住使用者選的方式
      }
    } catch (e) { /* 用預設 */ }
    return p;
  }
  var prefs = loadPrefs();
  var SIMPLE = { plain: true };
  function shown() { return prefs.mode === "simple" ? SIMPLE : prefs.show; }
  function savePrefs() { lsSet(PREFS_KEY, JSON.stringify(prefs)); }

  // ---------- 外觀（淺色／深色）----------
  var darkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function isDarkNow() { return prefs.theme === "dark" || (prefs.theme !== "light" && !!(darkMQ && darkMQ.matches)); }
  function applyTheme() {
    var root = document.documentElement;
    if (prefs.theme === "light" || prefs.theme === "dark") root.setAttribute("data-theme", prefs.theme); else root.removeAttribute("data-theme");
    var dark = isDarkNow();
    var sel = $("#pref-theme"); if (sel) sel.value = prefs.theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#1b1916" : "#8a3226");
  }
  function setTheme(t, announceIt) {
    prefs.theme = t; savePrefs(); applyTheme();
    if (announceIt) announce(t === "auto" ? "已改為跟隨系統" : t === "dark" ? "已切換為深色模式" : "已切換為淺色模式");
  }
  if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener("change", function () { if (prefs.theme === "auto") applyTheme(); });

  // ---------- 臺北時間輔助 ----------
  function nowLocalInputValue() {
    var p = C.zonedParts(new Date());
    return p.year + "-" + pad(p.month) + "-" + pad(p.day) + "T" + pad(p.hour) + ":" + pad(p.minute);
  }
  function dateFromLocalInput(v) { // 輸入視為臺北時間（UTC+8）
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v || "");
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5]));
  }

  // ---------- 起卦方式 ----------
  // 預設「一鍵起卦」；其他方式收在「換一種起卦方式」裡
  var METHODS = [
    ["random", "一鍵起卦"], ["number", "報數字"], ["char", "寫 1～10 個字"], ["time", "用時間"], ["object", "數東西／聲音"], ["manual", "自己指定卦"]
  ];
  var METHOD_LABEL = {}; METHODS.forEach(function (m) { METHOD_LABEL[m[0]] = m[1]; });
  METHOD_LABEL.lingqi = "靈棋經"; METHOD_LABEL.char = "字占";
  function methodText(d) {   // 字占寫出用了哪些字
    var t = d.method === "char" && d.input && typeof d.input.text === "string" ? d.input.text : "", n = Array.from(t).length;
    return !n ? METHOD_LABEL[d.method] || "" : n > 10 ? "字占：" + (d.input.count || n) + " 個字" : ziName(n) + "「" + t + "」";
  }
  var HINT = {
    random: "靜下來，把問題在心裡默念一次，再按「開始起卦」。", number: "心裡先想著問題，再把浮現的三個數字填進去。", char: "寫下和這件事有關的字，一個字到十個字都可以。",
    time: "用你問問題的這個時間來起卦。", object: "看到幾個東西、聽到幾聲，就填幾。", manual: "已經知道是哪一卦時用。"
  };
  var method = METHODS.some(function (m) { return m[0] === prefs.lastMethod; }) ? prefs.lastMethod : "random";

  function trigramOptions(sel) {
    return Object.keys(T).map(function (id) {
      return '<option value="' + id + '"' + (+id === sel ? " selected" : "") + ">" + T[id].name + "（" + T[id].nature + "·" + id + "）</option>";
    }).join("");
  }

  // 頁籤（WAI-ARIA Tabs 模式）：role=tab + aria-selected、只有目前頁籤在 Tab 順序內，方向鍵切換
  function renderTabs() {
    $("#method-tabs").innerHTML = METHODS.map(function (m) {
      var sel = m[0] === method;
      return '<button type="button" role="tab" id="tab-' + m[0] + '" data-m="' + m[0] + '" aria-selected="' + sel +
        '" aria-controls="method-form" tabindex="' + (sel ? 0 : -1) + '">' + m[1] + "</button>";
    }).join("");
    $("#method-now").textContent = method === "random" ? "換一種起卦方式（寫 1～10 個字、報數字、用時間…）" : "起卦方式：" + (method === "char" ? "寫 1～10 個字" : METHOD_LABEL[method]);
    $("#cast-hint").textContent = HINT[method];
    if (method !== "random") $("#method-box").open = true;   // 有欄位要填時一定展開
    $("#method-form").setAttribute("aria-labelledby", "tab-" + method);
  }
  function selectMethod(k, focusTab) {
    method = k; prefs.lastMethod = k; savePrefs(); showError("");
    renderTabs(); renderForm();
    if (focusTab) { var el = $("#tab-" + k); if (el) el.focus(); }
  }
  // 方向鍵／Home／End 在頁籤間移動（兩組頁籤共用）
  function tabKeys(container, pick) {
    container.addEventListener("keydown", function (e) {
      var keys = { ArrowRight: 1, ArrowLeft: -1, Home: "first", End: "last" };
      if (!(e.key in keys)) return;
      var tabs = $$('[role="tab"]', container); if (!tabs.length) return;
      var i = tabs.indexOf(document.activeElement); if (i < 0) return;
      var d = keys[e.key], n = d === "first" ? 0 : d === "last" ? tabs.length - 1 : (i + d + tabs.length) % tabs.length;
      e.preventDefault(); pick(tabs[n]);
    });
  }

  function renderForm() {
    var f = $("#method-form"), h = "";
    if (method === "number") {
      h = '<div class="grid3">' +
        '<label>第一個數<input id="n1" type="number" min="1" step="1" inputmode="numeric"></label>' +
        '<label>第二個數<input id="n2" type="number" min="1" step="1" inputmode="numeric"></label>' +
        '<label>第三個數<input id="n3" type="number" min="1" step="1" inputmode="numeric"></label></div>' +
        '<p class="muted">1 以上的整數都可以，不必想太久。沒有靈感就按「幫我填」。</p><button type="button" id="fill-random">幫我填</button>' +
        '<details><summary>這三個數怎麼變成卦</summary><label class="field">動爻算法<select id="dongMode">' +
        '<option value="sum"' + (prefs.dongMode === "sum" ? " selected" : "") + '>三數總和 ÷ 6 取餘（依原書「以重卦總數除六」）</option>' +
        '<option value="third"' + (prefs.dongMode === "third" ? " selected" : "") + '>只用第三數 ÷ 6 取餘</option></select></label>' +
        '<p class="muted">上卦＝第一數÷8，下卦＝第二數÷8，餘 0 取坤（8）。動爻餘 0 取上爻（6）。（p.13）</p></details>';
    } else if (method === "time") {
      h = '<div class="row"><label class="inline"><input type="radio" name="when" value="now" checked> 現在</label>' +
        '<label class="inline"><input type="radio" name="when" value="custom"> 指定時間（臺北時間）</label>' +
        '<label class="grow"><input id="when-input" type="datetime-local" value="' + nowLocalInputValue() + '" disabled></label></div>' +
        '<p class="muted" id="time-preview"></p>' +
        '<p class="muted">年月日（地支序＋農曆月＋農曆日）為上卦；再加時辰數為下卦；四者總數÷6 取動爻。（p.14）</p>';
    } else if (method === "object") {
      h = '<div class="row"><label class="grow">物數或聲數（例如看到的花瓣數、聽到的敲擊聲數）' +
        '<input id="obj-n" type="number" min="1" step="1" inputmode="numeric" placeholder="如 5"></label></div>' +
        '<p class="muted">所得數字為上卦，起卦當下的時辰數為下卦，兩數相加÷6 取動爻。（p.15）時間以現在的臺北時間為準。</p>';
    } else if (method === "char") {
      h = '<label>寫 1 到 10 個字<textarea id="zi-text" rows="2" maxlength="600" placeholder="例如：福、平安、求職順利"></textarea></label>' +
        '<div class="row"><button type="button" id="zi-from-question">用上面的問題</button><span class="muted" id="zi-count" role="status"></span></div>' +
        '<div id="zi-detail"></div>' +
        '<details class="lq-manual"><summary>書中怎麼用字起卦</summary><p class="muted">依《梅花易數》字占（書頁 15–21）：1 個字分左右筆畫；2、3 個字數筆畫；4 到 10 個字用古代的平、上、去、入，算作 1、2、3、4；11 個字以上只數有幾個字。前半是上卦、後半是下卦，字數是單數時上卦少一個字。</p></details>';
    } else if (method === "random") {
      h = '<p class="muted">程式會隨機取三個 1–999 的數，再依書中的數字起卦法排卦。</p>';
    } else {
      h = '<div class="grid3">' +
        '<label>上卦<select id="m-upper">' + trigramOptions(1) + "</select></label>" +
        '<label>下卦<select id="m-lower">' + trigramOptions(2) + "</select></label>" +
        '<label>動爻<select id="m-dong">' + [1, 2, 3, 4, 5, 6].map(function (d) { return '<option value="' + d + '">第 ' + d + " 爻</option>"; }).join("") + "</select></label></div>" +
        '<p class="muted">用來重排已知的卦，或練習驗證。月令以現在時間計。</p>';
    }
    f.innerHTML = h;
    if (method === "char") bindCharForm();
    if (method === "time") bindTimeForm();
    if (method === "number") {
      $("#fill-random").addEventListener("click", function () {
        ["n1", "n2", "n3"].forEach(function (id) { $("#" + id).value = C.randomInt(999); });
      });
      $("#dongMode").addEventListener("change", function (e) { prefs.dongMode = e.target.value; savePrefs(); });
    }
  }

  function currentWhen() {
    var picked = $$('input[name="when"]').filter(function (r) { return r.checked; })[0];
    if (!picked || picked.value === "now") return new Date();
    return dateFromLocalInput($("#when-input").value);
  }

  function bindTimeForm() {
    function refresh() {
      var custom = $$('input[name="when"]').filter(function (r) { return r.checked; })[0].value === "custom";
      $("#when-input").disabled = !custom;
      var d = currentWhen();
      if (!d || isNaN(d)) { $("#time-preview").textContent = "請輸入有效的日期時間。"; return; }
      var l = C.lunarInfo(d), hb = C.branchOfHour(C.zonedParts(d).hour), m = C.monthContext(d, prefs.monthMode);
      $("#time-preview").textContent = "農曆" + l.ganzhi + "年" + (l.isLeap ? "閏" : "") + l.month + "月" + l.day + "日 · " +
        D.BRANCHES[hb - 1] + "時 · 月令" + m.branch + "月（" + m.termName + (m.mode === "solar" ? "後 " + m.daysSince.toFixed(1) + " 天" : "") + "）";
    }
    $$('input[name="when"]').forEach(function (r) { r.addEventListener("change", refresh); });
    $("#when-input").addEventListener("input", refresh);
    refresh();
  }

  // ---------- 十應欄位 ----------
  var YING_FIELDS = [
    ["dir", "所在方位（方應）", "dir"], ["weather", "天氣（天時應）", "weather"], ["place", "所處地點（地理應）", "place"],
    ["people", "偶遇之人（人事應）", "people"], ["object", "偶見外物（外應）", "object"]
  ];
  function renderYingFields() {
    var h = YING_FIELDS.map(function (f) {
      var opts = ['<option value="">（不填）</option>'].concat(D.YING_OPTIONS[f[2]].map(function (o) { return '<option value="' + esc(o.v) + '">' + esc(o.v) + "</option>"; }));
      return '<label>' + f[1] + '<select id="y-' + f[0] + '">' + opts.join("") + "</select></label>";
    }).join("");
    h += '<label>當下見聞的徵兆（刻應）<select id="y-omen"><option value="">（不填）</option><option value="good">吉兆（笑語、喜事、好消息）</option><option value="bad">凶兆（哭泣、爭吵、不祥）</option></select></label>';
    $("#ying-fields").innerHTML = h;
  }
  function readYing() {
    var o = {};
    YING_FIELDS.forEach(function (f) { o[f[0]] = $("#y-" + f[0]).value; });
    o.omen = $("#y-omen").value;
    return o;
  }

  // ---------- 字占 ----------
  var ziState = { loaded: false, loading: false, failed: false };
  function ensureZi(cb) {
    if (window.ZiData && (window.ZiExtra || ziState.half)) { ziState.loaded = true; cb(); return; }
    if (ziState.failed) { cb(); return; }
    if (ziState.loading) return;
    ziState.loading = true;
    var sc = document.createElement("script");
    sc.src = "js/data-zi.js";
    sc.onload = function () {
      loadScript("js/data-zi-extra.js", function (ok) { ziState.half = !ok; ziState.loaded = true; ziState.loading = false; cb(); });   // 補充字表載不到時仍可手動填
    };
    sc.onerror = function () { ziState.failed = true; ziState.loading = false; cb(); };
    document.head.appendChild(sc);
  }
  var TONES = [[1, "平"], [2, "上"], [3, "去"], [4, "入"]];

  // 字占：先列出每個字的數與上下卦怎麼分，數字不對再展開來改
  function renderCharDetail() {
    var chars = C.hanChars($("#zi-text").value), n = chars.length, kind = C.charMethodFor(n), box = $("#zi-detail"), old = $("#zi-fix"), wasOpen = old && old.open;
    $("#zi-count").textContent = n ? "共 " + n + " 個字" + (n > 10 ? "（超過 10 個字，改成只數字數）" : "") : "";
    if (kind === "none") { box.innerHTML = '<p class="muted">標點、數字和英文不算。</p>'; return; }
    var bk = C.charBook(n), head = '<p class="zi-head"><b>' + ziName(n) + "</b>　" + bk[0] + '。<span class="muted">（書頁 ' + bk[1] + "）</span></p>";
    if (kind === "count") { box.innerHTML = head + '<div id="zi-sum"></div>'; paintChar(); return; }
    if (!ziState.loaded && !ziState.failed) { box.innerHTML = '<p class="muted">載入字表中…</p>'; ensureZi(renderCharDetail); return; }
    var info = C.charLookup(chars, window.ZiData, window.ZiExtra), miss = false, body = "";
    function numIn(attr, min, lab, v) {
      var none = v === null || v < min; if (none) miss = true;
      return "<label>" + lab + '<input ' + attr + ' type="number" min="' + min + '" step="1" inputmode="numeric" value="' + (none ? "" : v) + '"></label>';
    }
    if (kind === "single") {
      body = '<div class="grid2">' + numIn('id="zi-left"', 0, "左半筆畫", info[0].left) + numIn('id="zi-right"', 0, "右半筆畫", info[0].right) + "</div>" +
        '<p class="muted">左右能分開的字（如「明」），左邊、右邊各數各的；分不開的字，看每一筆落在哪一邊，橫跨兩邊的，撇算左、橫捺點算右。書中只給了原則，這是本程式的分法，你可以照自己的看法改。</p>';
    } else if (kind === "stroke") {
      body = '<div class="grid3">' + info.map(function (x) { return numIn('class="zi-stroke"', 1, esc(x.ch), x.strokes); }).join("") + "</div>" +
        '<p class="muted">用《康熙字典》的算法：氵算 4 畫、艹算 6 畫、辶算 7 畫，所以會和平常寫的筆畫不同。</p>';
    } else {
      var gs = info.filter(function (x) { return x.guess; }).map(function (x) { return esc(x.ch); });
      body = info.map(function (x, i) {
        if (!x.tone) miss = true;
        return '<fieldset class="tone-row"><legend class="tone-char">' + esc(x.ch) + "</legend>" + TONES.map(function (t) {
          return '<label class="inline tone"><input type="radio" name="zt' + i + '" value="' + t[0] + '"' + (t[0] === x.tone ? " checked" : "") + "> " + t[1] + (x.cand.length > 1 && x.cand.indexOf(String(t[0])) >= 0 ? "★" : "") + "</label>";
        }).join("") + "</fieldset>";
      }).join("") + '<p class="muted">★ 是這個字在古音裡的幾種讀法，已選常用的一種，可以依意思改。用的是古代四聲，和現在的國語不同（國語沒有入聲）。' +
        (gs.length ? "「" + gs.join("、") + "」古韻書沒有收，用粵語讀音推算。" : "") + "</p>";
    }
    box.innerHTML = head + '<div id="zi-sum"></div>' + (ziState.failed ? '<p class="warn">字表載入失敗，請自己填。</p>' : miss ? '<p class="warn">有字查不到，請在下面填。</p>' : "") +
      '<details id="zi-fix"' + (miss || wasOpen ? " open" : "") + "><summary>" + (kind === "tone" ? "聲調" : "筆畫") + "不對？自己改</summary>" + body + "</details>";
    paintChar();
  }
  function ziName(n) { return n > 10 ? "十一字以上占" : "一二三四五六七八九十".charAt(n - 1) + "字占"; }
  function ziNum(el) { var v = (el.value || "").trim(); return /^\d+$/.test(v) && +v >= +el.min ? +v : null; }
  // 讀目前畫面上每個字的數；沒填的是 null
  function ziVals(kind, chars) {
    if (kind === "single") return [ziNum($("#zi-left")), ziNum($("#zi-right"))];
    if (kind === "stroke") return $$(".zi-stroke").map(ziNum);
    return chars.map(function (_, i) { var el = $('input[name="zt' + i + '"]:checked'); return el ? +el.value : null; });
  }
  function paintChar() {
    var chars = C.hanChars($("#zi-text").value), n = chars.length, kind = C.charMethodFor(n), el = $("#zi-sum"); if (!el) return;
    var up = Math.floor(n / 2) || 1, v = kind === "count" ? [] : ziVals(kind, chars), NM = { 1: "平", 2: "上", 3: "去", 4: "入" };
    function chip(c, t) { return '<span class="zi-c">' + (c ? "<b>" + esc(c) + "</b>" : "") + "<i>" + t + "</i></span>"; }
    function half(lab, a, b) {
      var sum = 0, bad = false, cs = "";
      if (kind === "count") { sum = b - a; cs = chip("", (b - a) + " 個字"); }
      else if (kind === "single") { bad = v[a] === null; sum = v[a]; cs = chip(chars[0], (a ? "右半 " : "左半 ") + (bad ? "？" : sum) + " 畫"); }
      else for (var i = a; i < b; i++) { if (v[i] === null) bad = true; sum += v[i]; cs += chip(chars[i], v[i] === null ? "？" : kind === "tone" ? NM[v[i]] + " " + v[i] : v[i] + " 畫"); }
      return '<div class="zi-half"><span class="lab">' + lab + '</span><div class="zi-cs">' + cs + "</div><span>" + (bad ? "還沒填完" : "合 " + sum + "，得<b>" + T[sum % 8 || 8].name + "</b>") + "</span></div>";
    }
    el.innerHTML = '<div class="zi-halves">' + (kind === "single" ? half("上卦", 0, 1) + half("下卦", 1, 2) : half("上卦", 0, up) + half("下卦", up, n)) + "</div>";
  }

  function bindCharForm() {
    $("#zi-text").addEventListener("input", renderCharDetail);
    $("#zi-detail").addEventListener("input", paintChar);
    $("#zi-from-question").addEventListener("click", function () { $("#zi-text").value = $("#question").value; renderCharDetail(); });
    renderCharDetail();
  }

  function collectChar() {
    var chars = C.hanChars($("#zi-text").value), n = chars.length, kind = C.charMethodFor(n);
    if (kind === "none") { showError("請輸入至少一個漢字。", $("#zi-text")); return null; }
    if (kind === "count") return C.fromCharCount(chars);
    if (!$("#zi-sum")) { showError("字表還在載入，請稍等一下再按。", $("#zi-text")); return null; }
    var v = ziVals(kind, chars), bad = v.indexOf(null);
    if (bad >= 0) {
      $("#zi-fix").open = true;
      showError(kind === "tone" ? "「" + chars[bad] + "」還沒選聲調。" : kind === "single" ? "請填左半和右半的筆畫（沒有就填 0）。" : "「" + chars[bad] + "」還沒填筆畫。",
        kind === "tone" ? $('input[name="zt' + bad + '"]') : kind === "single" ? $(bad ? "#zi-right" : "#zi-left") : $$(".zi-stroke")[bad]);
      return null;
    }
    if (kind === "single") {
      if (v[0] + v[1] < 1) { showError("左右筆畫不能都是 0。", $("#zi-left")); return null; }
      return C.fromOneChar(chars[0], v[0], v[1]);
    }
    return kind === "stroke" ? C.fromCharStrokes(chars, v) : C.fromCharTones(chars, v);
  }

  // 錯誤訊息：顯示在固定的起卦列內；同時標示有問題的欄位（aria-invalid / aria-describedby）並把焦點移過去
  var invalidEls = [];
  function showError(msg, els) {
    invalidEls.forEach(function (el) { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); });
    invalidEls = [];
    var e = $("#form-error"); e.textContent = msg ? "⚠ " + msg : ""; e.hidden = !msg;
    if (msg && els) {
      [].concat(els).filter(Boolean).forEach(function (el) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", "form-error"); invalidEls.push(el); });
      if (invalidEls[0]) invalidEls[0].focus();
    }
  }
  function readPosInt(id) {
    var raw = ($("#" + id).value || "").trim();
    if (!/^\d+$/.test(raw)) return null;
    var n = parseInt(raw, 10);
    return n >= 1 && Number.isSafeInteger(n) ? n : null;
  }

  // 依目前表單產生 { divination, when } 或 null
  function collect() {
    showError("");
    var now = new Date();
    if (method === "number") {
      var a = readPosInt("n1"), b = readPosInt("n2"), c = readPosInt("n3");
      if (a === null || b === null || c === null) {
        showError("三個數字都要填（1 以上的整數）。沒有靈感就按「幫我填」。", ["n1", "n2", "n3"].map(function (id) { return $("#" + id); }).filter(function (el, i) { return [a, b, c][i] === null; }));
        return null;
      }
      return { divination: C.fromNumbers(a, b, c, $("#dongMode").value), when: now };
    }
    if (method === "time") {
      var d = currentWhen();
      if (!d || isNaN(d)) { showError("請輸入有效的日期時間。", $("#when-input")); return null; }
      return { divination: C.fromDate(d), when: d };
    }
    if (method === "char") {
      var cd = collectChar();
      return cd ? { divination: cd, when: now } : null;
    }
    if (method === "object") {
      var n = readPosInt("obj-n");
      if (n === null) { showError("請輸入大於 0 的整數。", $("#obj-n")); return null; }
      return { divination: C.fromObject(n, now), when: now };
    }
    if (method === "random") {
      var r = C.fromNumbers(C.randomInt(999), C.randomInt(999), C.randomInt(999), "sum");
      r.method = "random";
      return { divination: r, when: now };
    }
    return { divination: C.fromManual(+$("#m-upper").value, +$("#m-lower").value, +$("#m-dong").value), when: now };
  }

  // ---------- 結果出來後，把表單收成一行（可按「修改」再打開） ----------
  function foldForm(form, text) {
    var bar = form.previousElementSibling;
    if (!bar || !bar.classList.contains("formbar")) {
      bar = document.createElement("div"); bar.className = "formbar";
      bar.innerHTML = '<span></span><button type="button" class="linkbtn">修改</button>';
      form.parentNode.insertBefore(bar, form);
      bar.lastChild.addEventListener("click", function () { openForm(form); });
    }
    bar.firstChild.textContent = text; bar.lastChild.setAttribute("aria-label", "修改：" + text);
    bar.hidden = false; form.hidden = true; form.parentNode.classList.add("has-result");
    return bar;
  }
  function openForm(form, quiet) {
    var bar = form.previousElementSibling; if (bar && bar.classList.contains("formbar")) bar.hidden = true;
    form.hidden = false; form.parentNode.classList.remove("has-result");
    if (quiet) return;                                      // 只打開表單，不搶焦點、不捲動
    var f = $("input", form); if (f) f.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function foldBirth(k, form) {
    var sx = $('input[name="' + k + '-sex"]:checked');
    return foldForm(form, $("#" + k + "-date").value.split("-").map(Number).join("/") + "　" + $("#" + k + "-time").value.slice(0, 5) + "　" + (sx.value === "m" ? "男" : "女"));
  }
  function toTop(el) { try { el.scrollIntoView({ block: "start", behavior: "auto" }); } catch (e) { /* 忽略 */ } }

  // ---------- 起卦動畫：六爻由下往上，約 1.5 秒；點一下或按任意鍵跳過 ----------
  function castFx(res, done) {
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches, fx = $("#cast-fx"), h = res.hexagram, over = false, timer;
    if (calm || document.hidden) { done(); return; }
    fx.innerHTML = (res.record_question ? '<p class="fx-q">' + esc(res.record_question) + "</p>" : "") + guaHtml(h.lines, h.dong) + '<p class="fx-name">' + esc(h.name.ben) + '</p><p class="fx-skip">點一下跳過</p>';
    $$(".yao", fx).forEach(function (y, i) { y.style.animationDelay = (5 - i) * 0.17 + "s"; });
    function end(e) {
      if (over) return; over = true;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      clearTimeout(timer); fx.removeEventListener("click", end); document.removeEventListener("keydown", end, true);
      fx.hidden = true; fx.innerHTML = ""; done();
    }
    fx.addEventListener("click", end); document.addEventListener("keydown", end, true);
    fx.hidden = false; timer = setTimeout(end, 1550);
  }

  // ---------- 畫面：結果 ----------
  function guaHtml(lines, dong, sm) {
    var rows = "";
    for (var i = 5; i >= 0; i--) {
      var yang = lines[i] === 1, mv = dong === i + 1;
      rows += '<div class="yao' + (mv ? " moving" : "") + '" title="第' + (i + 1) + '爻' + (yang ? "（陽）" : "（陰）") + '">' +
        '<span class="bar"></span>' + (yang ? "" : '<span class="bar"></span>') + (mv ? '<i class="mark">動</i>' : "") + "</div>";
    }
    return '<div class="gua' + (sm ? " sm" : "") + '" role="img" aria-label="' + (dong ? "動爻第" + dong + "爻" : "") + '">' + rows + "</div>";
  }
  function hexCard(label, lines, dong, num, name, key) {   // key 有值時可以點選看意思
    return (key ? '<button type="button" data-hex="' + key + '" aria-pressed="' + (key === "ben") + '" class="hexcard">' : '<div class="hexcard">') + '<div class="lab">' + label + "</div>" + guaHtml(lines, dong) +
      '<div class="nm">' + esc(name) + '</div><div class="no">第 ' + num + " 卦</div>" + (key ? "</button>" : "</div>");
  }
  function trigName(id) { return T[id].name + "（" + T[id].elem + "）"; }

  // 依據區塊：原生 <details>（鍵盤與螢幕閱讀器皆可用）；標題下方有一行預覽，不展開也看得到重點
  function sect(key, titleHtml, preview, body) {
    return '<details class="card sect" data-key="' + key + '"' + (prefs.open[key] ? " open" : "") + '><summary><h2 class="stitle">' + titleHtml +
      '</h2><span class="spreview">' + esc(preview) + '</span></summary><div class="sbody">' + body + "</div></details>";
  }
  function previewText(t, n) { t = String(t || ""); return t.length > n ? t.slice(0, n) + "…" : t; }
  function symOf(tone) { return tone === "good" ? "▲" : (tone === "bad" ? "▼" : "●"); }   // 不只靠顏色

  // 白話行：只在「白話」開關開啟時顯示
  function plainLine(t, alt) {
    if (!shown().plain || !t) return "";
    return '<span class="plain"><b>白話</b>：' + esc(t) + "</span>" +
      (alt ? '<span class="plain alt"><b>另有一說</b>：' + esc(alt) + "</span>" : "");
  }

  function textBlock(info, dong) {
    var y = info.yao[dong - 1], ph = C.plainHex(info.n);
    var out = "<blockquote><small>卦辭</small>" + esc(info.title) + "：" + esc(info.guaci) + plainLine(ph.guaci, ph.altGuaci) + "</blockquote>";
    if (shown().tuan) out += "<blockquote><small>彖傳</small>" + esc(info.tuan) + "</blockquote>";
    out += "<blockquote><small>大象</small>" + esc(info.daxiang) + "</blockquote>";
    if (y) out += "<blockquote><small>動爻　" + esc(y.pos) + "</small>" + esc(y.text) + plainLine(ph.yao[dong - 1], ph.altYao[dong - 1]) + "<br>象曰：" + esc(y.xiang) +
      (y.note ? '<small class="suppl">校註：' + esc(y.note) + "</small>" : "") + "</blockquote>";
    return out;
  }

  // ---------- 詳細卦應類象 ----------
  function guaYingBlock(id, role) {
    var g = window.GuaYingData && window.GuaYingData[id];
    if (!g) return "";
    return "<h3>" + (role ? role + "：" : "") + g.name + "（" + T[id].nature + "·" + T[id].elem + "）</h3><p>" + esc(g.intro) + "</p><dl class=\"xdl\">" +
      g.entries.map(function (e) { return "<dt>" + esc(e[0]) + "</dt><dd>" + esc(e[1]) + "</dd>"; }).join("") + "</dl>";
  }

  var xiangSel = 1;
  function hl(text, q) {
    var t = esc(text);
    if (!q) return t;
    var qe = esc(q);
    return t.split(qe).join("<mark>" + qe + "</mark>");
  }
  function renderXiang() {
    var G = window.GuaYingData, q = ($("#xiang-q").value || "").trim();
    if (!G) { $("#xiang-body").textContent = "類象資料載入失敗。"; return; }
    $("#xiang-tabs").innerHTML = Object.keys(G).map(function (id) {
      return '<button type="button" role="tab" data-x="' + id + '" aria-selected="' + (!q && +id === xiangSel) + '" tabindex="' + (+id === xiangSel ? 0 : -1) + '">' + G[id].name + "</button>";
    }).join("");
    if (!q) { $("#xiang-body").innerHTML = guaYingBlock(xiangSel, ""); return; }
    var hits = [];
    Object.keys(G).forEach(function (id) {
      var g = G[id];
      if (g.intro.indexOf(q) >= 0) hits.push([g.name, "總說", g.intro, id]);
      g.entries.forEach(function (e) { if (e[0].indexOf(q) >= 0 || e[1].indexOf(q) >= 0) hits.push([g.name, e[0], e[1], id]); });
    });
    $("#xiang-body").innerHTML = hits.length
      ? "<p>「" + esc(q) + "」共 " + hits.length + " 處：</p><ul>" + hits.map(function (h) {
          return "<li><strong>" + h[0] + "</strong>（" + T[h[3]].elem + "）・" + esc(h[1]) + "：" + hl(h[2], q) + "</li>";
        }).join("") + "</ul>"
      : '<p class="muted">查無「' + esc(q) + "」。可換同義詞（例如「魚」→「水族」），或清空搜尋直接看各卦全文。</p>";
  }

  // 結果頁：上方「結論卡」（一個綜合吉凶 + 一句話 + 四條理由 + 三卦），下方「依據」預設折疊
  // 爻辭的比方和結論方向相反時，說明怎麼一起看
  function yaoBridge(t, level) {
    var li = C.LADDER.indexOf(level), stop = /不要|不宜|不可|不能|別|凶|危險|後悔|有害|等待|停|災|險|沒有好處|可惜/.test(t), go = /吉|有利|順利|收穫|成功|好處/.test(t);
    if (li >= 4 && stop) return "這句比結論保守，當成提醒就好：可以照結論去做，從小步開始。";
    if (li <= 2 && go && !stop) return "這句比結論樂觀，但整體還有阻力，先照結論放慢。";
    return "結論以最上面為準。";
  }
  // 改問的按鈕：按下去就把問題換掉並重新起卦
  function askBtns(list) { return '<span class="asks">' + list.map(function (q) { return '<button type="button" data-ask="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</span>"; }
  function bindAsk(el, topic) {
    $$("[data-ask]", el).forEach(function (b) { b.addEventListener("click", function () {
      $("#question").value = b.getAttribute("data-ask");
      var g = window.MeihuaTopics.guess($("#question").value), keep = topic && topic !== "其他" && topic !== "健康" ? topic : "";
      setCat(g || keep, !g && !!keep); doCast();
    }); });
  }
  // 起卦前先說一聲（這題卦答不了、同一題剛問過）：o = { title, body, btns: [[文字, 動作, 主要按鈕?]] }
  function askFirst(box, o) {
    box.innerHTML = '<section class="card conclusion askfirst" aria-labelledby="ask-title"><h2 id="ask-title" class="big" tabindex="-1">' + esc(o.title) + "</h2><p>" + esc(o.body) + "</p>" + (o.html || "") +
      '<div class="row">' + o.btns.map(function (b, i) { return '<button type="button" data-af="' + i + '"' + (b[2] ? ' class="primary"' : "") + ">" + esc(b[0]) + "</button>"; }).join("") + '</div><p class="muted">還沒有起卦，也沒有留下紀錄。</p></section>';
    $$("[data-af]", box).forEach(function (b) { b.addEventListener("click", function () { box.innerHTML = ""; o.btns[+b.getAttribute("data-af")][1](); }); });
    toTop(box); $("#ask-title").focus({ preventScroll: true }); announce(o.title);
  }
  function agoText(ts) {
    var m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
    return m < 2 ? "剛剛" : m < 60 ? m + " 分鐘前" : Math.floor(m / 60) + " 小時前";
  }
  // 卦答不了，或 24 小時內問過同一題：先問使用者，回傳 true 表示已攔下；go(卦答不了但仍要起) 由使用者選擇後呼叫
  function pauseFirst(box, question, input, skip, go) {
    var no = question && skip < 1 ? window.MeihuaTopics.cannot(question) : null, prev = question && skip < 2 ? findRecentSame(question) : null;
    if (no) {
      askFirst(box, { title: no.title, body: no.why, html: no.ask.length ? '<p><b>可以改問</b></p>' + askBtns(no.ask) : "<p>" + esc(no.hint) + "</p>",
        btns: [["我自己改一下", function () { input.focus(); toTop(input); if (input.select) input.select(); }], ["照原來的問", function () { go(1); }]] });
      return true;
    }
    if (prev) {
      var nm = prev.summary && prev.summary.ben ? "，得到「" + prev.summary.ben + "」" : "";
      askFirst(box, { title: "這件事" + agoText(prev.ts) + "問過了", body: "上次是" + agoText(prev.ts) + "問的" + nm + "。傳統上一件事只占一次，以第一次為準；一直重問，只會越問越亂。",
        btns: [["看上次的結果", function () { openRecord(prev); }, true], ["還是要再問", function () { go(2); }]] });
      return true;
    }
    return false;
  }
  function renderResult(res, opts) {
    opts = opts || {};
    var h = res.hexagram, a = res.analysis, m = res.month, show = shown(), o = res.overall, sm = res.plain, yg = res.ying;
    var benInfo = Z.HEXAGRAMS[h.num.ben - 1], huInfo = Z.HEXAGRAMS[h.num.hu - 1], bianInfo = Z.HEXAGRAMS[h.num.bian - 1];
    var y = benInfo.yao[h.dong - 1];
    var innerTone = C.levelTone(a.level), innerSym = C.levelSymbol(a.level);
    var out = "";

    // ---- 結論卡：先回答問題，再說為什麼、可以怎麼做 ----
    var an = res.answer = window.MeihuaTopics.answer(res, res.record_category, res.record_question);
    out += '<section class="card conclusion" aria-labelledby="result-title">' +
      '<h2 id="result-title" class="big" tabindex="-1">' + esc(an.title) + "</h2>" +
      (an.mute ? "" : '<p class="sub2 ansline"><span class="badge ' + o.tone + '">' + o.symbol + " " + o.level + "</span> <b>" + esc(an.path) + "</b></p>") +
      ((an.topic === "其他" || an.topic === "家庭") && res.record_question && !an.mute ? '<p class="muted askill">如果問的是生病或身體的事，請不要照上面的結論做。<button type="button" class="linkbtn" id="ans-ill">這是身體的事</button></p>' : "") +
      '<dl class="ans"><dt>為什麼</dt><dd>' + esc(an.why) + (an.quote ? '<span class="muted">書中' + (an.onlyNow ? "只看眼前這一層時" : "") + '說：「' + esc(an.quote.replace(/。$/, "")) + "」（" + esc(an.src) + "）</span>" : "") + "</dd>" +
      "<dt>可以怎麼做</dt><dd>" + (an.ask && an.ask.length ? "換個問法，再起一卦：" + askBtns(an.ask) : esc(an.act)) + (an.mute && !an.health ? '<button type="button" class="linkbtn" id="ans-plain">不是這個意思，照一般問題回答</button>' : "") + "</dd>" + (an.where ? "<dt>往哪裡找</dt><dd>" + esc(an.where) + '<span class="muted">書中以變卦定失物的方位，這裡照錄大意。</span></dd>' : "") + "</dl>" +
      (an.note ? '<p class="muted">' + esc(an.note) + "</p>" : "") +
      '<div class="row btnrow2"><button type="button" id="btn-share">分享／存成圖片</button><button type="button" id="btn-again">再問一件事</button></div>' +
      '<label class="field ansc">不是問這類的事？改成<select id="ans-cat">' + window.MeihuaTopics.LIST.map(function (t) { return "<option" + (t.id === an.topic ? " selected" : "") + ' value="' + t.id + '">' + t.id + (t.id === "其他" ? "" : "（" + t.hint + "）") + "</option>"; }).join("") + "</select></label>" +
      '<h3 class="guah">得到的卦</h3>' +
      '<div class="grid3">' + hexCard("現在", h.lines, h.dong, h.num.ben, h.name.ben, an.mute ? "" : "ben") +
      hexCard("過程", h.hu.lines, 0, h.num.hu, h.name.hu, an.mute ? "" : "hu") + hexCard("最後", h.bian.lines, 0, h.num.bian, h.name.bian, an.mute ? "" : "bian") + "</div>" +
      '<p id="hex-say" class="hexsay" aria-live="polite"></p><p class="muted">' + (an.mute ? "" : "點一個卦看它的意思。") + "卦象是卦名本來的主題，不是說一定會發生。</p>" +
      '<p class="muted meta basis">卦是照《梅花易數》的規則推算的；上面的白話、建議與「可以／先緩」的說法是本程式寫的。占卦不能預知未來，重要的決定請看實際情況。</p>' +
      '<p class="muted meta">' + esc(methodText(res.divination)) + " · " + esc(fmtWhen(res.when)) + "</p></section>";

    // ---- 依據（可折疊）----
    if (show.plain) {
      var ph0 = C.plainHex(h.num.ben), pyao = ph0.yao[h.dong - 1];
      out += sect("plain", "多說一點", an.mute ? "這一爻在說什麼" : "四個方面、現在到哪個階段",
        (pyao ? '<p class="plain"><b>這一爻的古代比方</b>（' + esc(benInfo.yao[h.dong - 1].pos) + "爻）：" + esc(pyao) + "</p>" +
          (ph0.altYao[h.dong - 1] ? '<p class="plain alt"><b>另有一說</b>：' + esc(ph0.altYao[h.dong - 1]) + "</p>" : "") +
          '<p class="muted">這是三千年前的占辭，說的是古代的打獵、戰爭、婚嫁，當成比喻來讀，不是說你會遇到那件事。' + (an.mute ? "" : yaoBridge(pyao, o.level)) + "</p>" : "") +
        (an.mute ? "" : "<h3>四個方面</h3>" + '<ul class="reasons">' + sm.reasons.filter(function (x) { return x.label !== "外在" || o.applied; }).map(function (x) {
          return '<li class="' + x.tone + '"><span class="rl ' + x.tone + '">' + symOf(x.tone) + " " + x.label + "</span><span>" + esc(x.text) + "</span></li>"; }).join("") + "</ul>" +
        "<h3>現在到哪個階段</h3><p>" + esc(sm.stage) + "。" + esc(sm.advice[1]) + "</p>") +
        "<details><summary>名詞對照：體、用、互、變是什麼意思？</summary><dl class=\"terms\">" + sm.terms.map(function (t) { return "<dt>" + esc(t[0]) + "</dt><dd>" + esc(t[1]) + "</dd>"; }).join("") + "</dl>" +
        "<p>這一盤：你是 " + esc(sm.you) + "；事情是 " + esc(sm.thing) + "。</p></details>" +
        (show === SIMPLE ? '<p class="muted">想看原文和怎麼算出來的，到設定把「起卦結果」改成「完整」。<button type="button" class="linkbtn" data-go="prefs">去設定</button></p>' : ""));
    }
    if (show !== SIMPLE) out += '<details class="evid"' + (prefs.open.evid ? " open" : "") + ' data-key="evid"><summary>推算依據（原文、體用、月令、評分…給想深入的人）</summary>';
    if (show.text) {
      out += sect("text", "本卦：" + esc(h.name.ben) + "　卦辭與爻辭", y ? "動爻 " + y.pos + "：" + previewText(y.text, 16) : "卦辭、大象",
        textBlock(benInfo, h.dong) + '<p class="muted">梅花易數只有一個動爻，故以本卦動爻之爻辭為主，卦辭、大象為背景。</p>');
    }

    if (show.tiyong) {
      var rows = [["體", h.tiId, null], ["用", h.yongId, a.items[0]], ["體互", h.huTiId, a.items[1]], ["用互", h.huYongId, a.items[2]], ["變卦（用位）", h.bianYongId, a.items[3]]];
      var trs = rows.map(function (r, i) {
        var t = T[r[1]], it = r[2], st = C.stateOf(t.elem, m.season);
        return "<tr" + (i === 0 ? ' class="hl"' : "") + "><td>" + r[0] + "</td><td>" + t.name + "（" + t.nature + "）</td><td>" + t.elem + "</td><td>" +
          (it ? (an.mute ? it.rel.label : '<span class="' + it.rel.tone + '">' + symOf(it.rel.tone) + " " + it.rel.label + "</span>") : "—") + "</td><td>" + st + "</td></tr>";
      }).join("");
      out += sect("tiyong", "體用生剋表", "體" + trigName(h.tiId) + " · 用" + trigName(h.yongId) + " · " + a.items[0].rel.label,
        '<div class="tablewrap"><table><thead><tr><th>角色</th><th>卦</th><th>五行</th><th>與體關係</th><th>月令態</th></tr></thead><tbody>' + trs + "</tbody></table></div>" +
        '<p class="muted">體為己，用為事；互為事之中間，變為事之終（p.74、145）。體互最緊，用互次之。「生體」「剋體」均以體卦為準。</p>');
    }

    if (show.month) {
      var ww = ["木", "火", "土", "金", "水"].map(function (e) {
        return "<tr" + (e === a.ti.elem ? ' class="hl"' : "") + "><td>" + e + "</td><td>" + C.stateOf(e, m.season) + "</td></tr>";
      }).join("");
      var bookTag = a.tiState === "旺" ? "（書：卦氣旺）" : (a.tiState === "死" ? "（書：卦氣衰）" : "");
      out += sect("month", "月令旺衰", m.branch + "月（" + m.seasonName + "）· 體卦為「" + a.tiState + "」",
        "<p>月令：<strong>" + m.branch + "月</strong>（" + esc(m.termName) + (m.mode === "solar" ? "後約 " + m.daysSince.toFixed(1) + " 天；距下一節約 " + m.daysUntil.toFixed(1) + " 天" : "") + "），季節：" + esc(m.seasonName) + "。</p>" +
        (m.nearBoundary ? '<p class="warn">⚠ 接近換月交界（誤差約 ±15 分鐘），請對照萬年曆確認節氣時刻。</p>' : "") +
        '<div class="tablewrap"><table style="max-width:260px"><thead><tr><th>五行</th><th>當月狀態</th></tr></thead><tbody>' + ww + "</tbody></table></div>" +
        "<p>體卦 " + trigName(h.tiId) + " 在本月為「" + a.tiState + "」" + bookTag + "。體宜乘旺、克體之卦宜衰（p.127、148）。</p>" +
        '<p class="muted">旺相休囚死：當令者旺，我生者相，生我者休，克我者囚，我克者死（p.285-286）。' +
        (m.mode === "lunar" ? "目前以農曆月份計（正月建寅）。" : "目前以節氣計月令。") + "</p>");
    }

    if (show.ying && !an.mute) {
      var yrows = yg.items.map(function (it) {
        return "<tr><td>" + it.title + "</td><td>" + esc(it.detail) + '</td><td><span class="' + it.rel.tone + '">' + symOf(it.rel.tone) + " " + it.rel.label + '</span></td><td class="' + it.rel.tone + '">' + it.verdict + "</td></tr>" +
          (it.note ? '<tr><td></td><td colspan="3" class="muted">' + esc(it.note) + "</td></tr>" : "");
      }).join("");
      out += sect("ying", "十應與外應", yg.answered ? "已填 " + yg.answered + " 項外應 · 外應" + yg.outerLevel : "未填外應（只有日應）",
        '<p class="muted">正應、互應、變應即「體用生剋表」（內卦）；以下為方、日、刻、外、天時、地理、人事等外應（p.176-181）。</p>' +
        '<div class="tablewrap"><table><thead><tr><th>應</th><th>所見／所值</th><th>與體關係</th><th>判斷</th></tr></thead><tbody>' + yrows + "</tbody></table></div>" +
        (yg.answered === 0 ? '<p class="muted">目前只有「日應」，且日應不會改動綜合吉凶。在起卦區「進階」填寫方位、天氣、地點等，才會依〈十應目論〉調整。</p>' : "") +
        "<h3>綜合是怎麼得出的</h3><p>體用互變：<strong>" + innerSym + " " + a.level + "</strong>；外應分數 " + yg.outerScore + "（" + yg.outerLevel + "）。" +
        (o.applied ? (o.shift === 0 ? "外應未改動等級。" : "外應調整 " + (o.shift > 0 ? "+" : "") + o.shift + " 級。") : "未填外應，不調整。") + " → 綜合 <strong>" + o.symbol + " " + o.level + "</strong>。</p>" +
        '<p><strong class="' + yg.combined.tone + '">' + esc(yg.combined.text) + "</strong></p>" +
        '<p class="muted">依〈十應目論〉（p.112）：內外皆吉斷吉，皆凶斷凶；內吉外凶，吉被破；內凶外吉，凶可解。須詳理，不可膠柱鼓瑟。</p>');
    }

    if (show.verdict && !an.mute) {
      var parts = a.parts.map(function (p) {
        return "<tr><td>" + esc(p.label) + '</td><td class="num ' + (p.score > 0 ? "good" : (p.score < 0 ? "bad" : "")) + '">' + (p.score > 0 ? "+" : "") + p.score + "</td></tr>";
      }).join("");
      var hints = a.hints.length ? "<h3>象意提示</h3><ul>" + a.hints.map(function (x) {
        return "<li><strong>" + x.role + " " + x.trigram.name + " " + x.kind + "</strong>：" + esc(x.text) + "</li>";
      }).join("") + "</ul>" : "";
      out += sect("verdict", "象意、應期與評分明細", "體用互變評分 " + a.total.toFixed(1) + "（" + a.level + "）· 象意 " + a.hints.length + " 條",
        '<p><span class="badge ' + innerTone + '">' + innerSym + " " + a.level + "</span> 體用互變等級，總分 " + a.total.toFixed(2) + "</p>" +
        (a.process ? "<p>" + esc(a.process) + "</p>" : "") + hints +
        "<h3>應期參考</h3><p>吉期：" + esc(a.timing.good.join("、")) + "<br>忌期：" + esc(a.timing.bad.join("、")) + '<br><span class="muted">生體、比和之五行當令時易應吉；剋體之五行當令時易應凶（p.148）。</span></p>' +
        (a.note ? '<p class="muted">' + esc(a.note) + "</p>" : "") +
        "<h3>評分明細（本程式的簡化規則，非原書給分）</h3>" +
        '<div class="tablewrap"><table><tbody>' + parts + "</tbody></table></div>" +
        '<p class="muted">比和＋2、生體＋2、體剋＋2、體生－1、剋體－3；體互權重 1、用互 0.5、變卦 1；體卦旺相休囚死 ＋1.5／＋0.75／0／－0.75／－1.5；剋體之卦氣旺再 －1、生體之卦氣旺再 ＋0.5。' +
        "分級：≥4 大吉、≥2 吉、≥0.5 小吉、≥－0.5 平、≥－2 小凶、≥－4 凶、其餘大凶。</p>");
    }

    if (show.extra) {
      out += sect("extra", "互卦與變卦的卦辭", "互 " + h.name.hu + " · 變 " + h.name.bian,
        "<h3>互卦：" + esc(h.name.hu) + "（事之中間）</h3><blockquote>" + esc(huInfo.title) + "：" + esc(huInfo.guaci) + plainLine(C.plainHex(h.num.hu).guaci, C.plainHex(h.num.hu).altGuaci) + "</blockquote>" +
        (show.tuan ? "<blockquote><small>彖傳</small>" + esc(huInfo.tuan) + "</blockquote>" : "") +
        "<h3>變卦：" + esc(h.name.bian) + "（事之終結）</h3><blockquote>" + esc(bianInfo.title) + "：" + esc(bianInfo.guaci) + plainLine(C.plainHex(h.num.bian).guaci, C.plainHex(h.num.bian).altGuaci) + "</blockquote>" +
        (show.tuan ? "<blockquote><small>彖傳</small>" + esc(bianInfo.tuan) + "</blockquote>" : "") +
        "<blockquote><small>變卦大象</small>" + esc(bianInfo.daxiang) + "</blockquote>");
    }

    if (show.xiang) {
      var xi = function (id, role) {
        var t = T[id];
        return "<div><strong>" + role + "：" + t.name + "（" + t.nature + "·" + t.elem + "）</strong><br>" +
          "卦德：" + t.virtue + "　方位：" + t.dir + "<br>人：" + t.family + "<br>身：" + t.body + "　獸：" + t.animal + "<br>物：" + esc(t.items.join("、")) + "</div>";
      };
      out += sect("xiang", "類象（八卦萬物屬類）", "體" + T[h.tiId].name + " · 用" + T[h.yongId].name,
        '<div class="xiang-grid">' + xi(h.tiId, "體") + xi(h.yongId, "用") + "</div>" +
        '<p class="muted">節錄自《梅花易數》〈八卦萬物屬類〉（p.29-30），僅列常用項目。</p>' +
        (window.GuaYingData ? "<details><summary>體卦、用卦的詳細類象（卦應，p.183-198）</summary>" + guaYingBlock(h.tiId, "體") + guaYingBlock(h.yongId, "用") + "</details>" : ""));
    }

    if (show.steps) {
      out += sect("steps", "起卦計算過程", (METHOD_LABEL[res.divination.method] || "") + " · 共 " + res.divination.steps.length + " 步",
        '<ol class="steps">' + res.divination.steps.map(function (st) { return "<li>" + esc(st) + "</li>"; }).join("") + "</ol>");
    }

    if (show.sources) {
      out += sect("sources", "原書依據", D.SOURCES.length + " 條",
        "<ul>" + D.SOURCES.map(function (sr) { return "<li>" + esc(sr.topic) + "（" + sr.ref + "）</li>"; }).join("") + "</ul>");
    }

    if (show !== SIMPLE) out += "</details>";
    var el = $("#result");
    el.innerHTML = out;
    function sayHex(k) {
      var n = h.num[k], x = C.plainHex(n);
      $$("[data-hex]", el).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-hex") === k)); });
      $("#hex-say").innerHTML = "<b>" + esc(h.name[k]) + "</b>　" + esc(x.theme) + "。" + esc(x.guaci);
    }
    sayHex("ben");
    $$("[data-hex]", el).forEach(function (b) { b.addEventListener("click", function () { sayHex(b.getAttribute("data-hex")); }); });
    bindAsk(el, an.topic);
    if ($("#ans-plain")) $("#ans-plain").addEventListener("click", function () {
      res.record_plain = true; renderResult(res, { noScroll: true });
      if (res.record_id) patchRecord(res.record_id, { summary: makeRecord(res, "", "").summary });
      $("#result-title").focus({ preventScroll: true }); announce(res.answer.title);
    });
    $("#btn-share").addEventListener("click", function () { openShare(shareOfCast(res)); });
    $("#btn-again").addEventListener("click", function () { $("#question").value = ""; setCat("", false); openForm($("#cast-card")); });
    if ($("#ans-ill")) $("#ans-ill").addEventListener("click", function () { $("#ans-cat").value = "健康"; reCat("健康"); $("#result-title").focus({ preventScroll: true }); });
    $("#ans-cat").addEventListener("change", function (e) { reCat(e.target.value); $("#ans-cat").focus({ preventScroll: true }); });
    function reCat(id) {
      res.record_category = id; renderResult(res, { noScroll: true });
      if (res.record_id) patchRecord(res.record_id, { category: res.answer.topic, summary: makeRecord(res, "", "").summary });
      announce(res.answer.title);
    }
    if (!opts.noScroll) {
      // 新結果：捲到結論卡、把焦點移到結論標題，並用簡短的一句話通知螢幕閱讀器（而不是朗讀整頁）
      toTop(foldForm($("#cast-card"), res.record_question || "（沒有寫問題）"));
      var tt = $("#result-title"); if (tt) { try { tt.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
      announce("已完成起卦：" + an.title + "。" + (an.path || ""));
    }
  }

  function fmtWhen(d) {
    var p = C.zonedParts(d);
    return p.year + "-" + pad(p.month) + "-" + pad(p.day) + " " + pad(p.hour) + ":" + pad(p.minute) + "（臺北）";
  }

  // ---------- 操作回饋：提示訊息與螢幕閱讀器播報 ----------
  var toastTimer = null;
  function hideToast() { clearTimeout(toastTimer); $("#toast").hidden = true; }
  // msg：訊息；actionLabel／onAction：可選的動作按鈕（例如「復原」）；ms：自動消失時間
  function toast(msg, actionLabel, onAction, ms) {
    var a = $("#toast-action"); clearTimeout(toastTimer);
    $("#toast-msg").textContent = msg;
    if (actionLabel) { a.textContent = actionLabel; a.hidden = false; a.onclick = function () { onAction(); }; } else { a.hidden = true; a.onclick = null; }
    $("#toast").hidden = false;
    toastTimer = setTimeout(hideToast, ms || 4000);
  }
  function announce(msg) {
    var r = $("#sr-status"); r.textContent = "";
    setTimeout(function () { r.textContent = msg; }, 50);   // 先清空再寫入，確保重複訊息也會被朗讀
  }

  // ---------- 歷史紀錄 ----------
  var cloud = { client: null, user: null, ready: false };

  function makeRecord(res, question, category) {
    var h = res.hexagram;
    return {
      id: "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      ts: new Date().toISOString(), whenISO: res.when.toISOString(),
      question: question, category: category, method: res.divination.method,
      divination: { method: res.divination.method, upper: res.divination.upper, lower: res.divination.lower, dong: res.divination.dong, input: res.divination.input, steps: res.divination.steps },
      monthMode: prefs.monthMode, ying: res.yingInputs || {},
      summary: { ben: h.name.ben, hu: h.name.hu, bian: h.name.bian, level: res.overall.level, inner: res.analysis.level, total: res.analysis.total, answer: res.answer && !res.answer.mute ? res.answer.title : "" }
    };
  }

  function findRecentSame(q) {
    var now = Date.now(), key = q.replace(/\s+/g, "");
    var list = loadLocalHistory().filter(function (r) {
      return r && r.question && r.question.replace(/\s+/g, "") === key && now - new Date(r.ts).getTime() < 86400000;
    });
    list.sort(function (a, b) { return new Date(a.ts) - new Date(b.ts); });
    return list[0] || null;                                // 最早的一次
  }
  function loadLocalHistory() { try { return JSON.parse(lsGet(HIST_KEY) || "[]"); } catch (e) { return []; } }
  function saveLocalHistory(list) { lsSet(HIST_KEY, JSON.stringify(list.slice(0, 500))); }

  function listHistory() {
    if (cloud.user && cloud.client) {
      return cloud.client.from("divination_logs").select("id, created_at, question, method, record")
        .order("created_at", { ascending: false }).limit(200)
        .then(function (r) {
          if (r.error) throw r.error;
          return r.data.map(function (row) { var rec = row.record || {}; rec.id = row.id; rec.cloud = true; return rec; });
        });
    }
    return Promise.resolve(loadLocalHistory());
  }

  function saveRecord(rec) {
    if (cloud.user && cloud.client) {
      return cloud.client.from("divination_logs").insert([{ question: rec.question, method: rec.method, record: rec }])
        .then(function (r) { if (r.error) throw r.error; });
    }
    var list = loadLocalHistory(); list.unshift(rec); saveLocalHistory(list);
    // 請瀏覽器盡量不要自動清掉本機資料（空間不足時）；不支援或被拒絕都不影響使用
    if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist().catch(function () { /* 忽略 */ }); } catch (e) { /* 忽略 */ } }
    return Promise.resolve();
  }
  // 更新一筆紀錄的部分欄位（後來怎麼了、類別）
  function patchRecord(id, patch) {
    if (cloud.user && cloud.client && !/^L/.test(id)) {
      var cur = historyCache.filter(function (r) { return r.id === id; })[0]; if (!cur) return Promise.resolve();
      Object.assign(cur, patch); var rec = Object.assign({}, cur); delete rec.cloud;
      return cloud.client.from("divination_logs").update({ record: rec }).eq("id", id).select("id")
        .then(function (r) { if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error("雲端沒有更新權限"); });
    }
    var list = loadLocalHistory(); list.forEach(function (r) { if (r.id === id) Object.assign(r, patch); }); saveLocalHistory(list);
    historyCache.forEach(function (r) { if (r.id === id) Object.assign(r, patch); });
    return Promise.resolve();
  }

  function deleteRecord(id, isCloud) {
    if (isCloud && cloud.client) {
      return cloud.client.from("divination_logs").delete().eq("id", id).then(function (r) { if (r.error) throw r.error; });
    }
    saveLocalHistory(loadLocalHistory().filter(function (x) { return x.id !== id; }));
    return Promise.resolve();
  }

  var historyCache = [], openOut = null;   // openOut：進入紀錄頁時要展開回顧的那一筆
  var pendingDel = null;   // 已從畫面移除、尚未真正刪除的紀錄（5 秒內可復原）

  function outcomeHtml(r) {
    var o = r.outcome && r.outcome.r !== "skip" ? r.outcome : null, L = window.MeihuaBackup.LAB;
    return '<details class="hist-out" data-out="' + esc(r.id) + '"><summary>' + (o ? "後來：" + esc(L[o.r]) + (o.note ? "。" + esc(o.note) : "") : "後來怎麼了？記一筆") + "</summary>" +
      '<fieldset class="outr"><legend>和卦說的比起來</legend>' + ["same", "part", "diff"].map(function (k) { return '<label class="inline"><input type="radio" name="o-' + esc(r.id) + '" value="' + k + '"' + (o && o.r === k ? " checked" : "") + "> " + L[k] + "</label>"; }).join("") + "</fieldset>" +
      '<label class="field">後來的情況（選填）<input type="text" maxlength="200" value="' + esc(o ? o.note : "") + '" placeholder="例如：面試過了，但薪水比想的低"></label>' +
      '<div class="row"><button type="button" data-osave="' + esc(r.id) + '">記下來</button>' + (o ? '<button type="button" class="linkbtn" data-oclear="' + esc(r.id) + '">刪掉這筆回顧</button>' : "") + "</div></details>";
  }
  function histRow(r) {
    var sm = r.summary || {};
    var mute = window.MeihuaTopics.mute(r.category, r.question), lvlOk = C.LADDER.indexOf(sm.level) >= 0 && !mute;
    var badge = lvlOk ? ' <span class="badge ' + C.levelTone(sm.level) + '">' + C.levelSymbol(sm.level) + " " + esc(sm.level) + "</span>" : "";
    var label = esc(r.question || "（沒有寫問題）");
    var tail = r.method === "lingqi" ? "靈棋經・" + esc(sm.ben || "") + "（" + esc(sm.label || "") + "）" : esc(sm.ben || "") + " → " + esc(sm.bian || "");
    return '<li><div><div class="q">' + label + badge + "</div>" + (sm.answer && !mute ? "<div>" + esc(sm.answer) + "</div>" : "") + '<div class="meta2">' + esc(fmtWhen(new Date(r.ts || r.whenISO)).replace("（臺北）", "")) +
      (r.category ? " · " + esc(r.category) : "") + " · " + tail + "</div></div>" +
      '<div class="hist-actions"><button type="button" data-open="' + esc(r.id) + '">開啟</button>' +
      '<button type="button" class="danger" data-del="' + esc(r.id) + '" aria-label="刪除：' + label + '">刪除</button></div>' + outcomeHtml(r) + "</li>";
  }
  function paintHistory() {
    var list = historyCache.filter(function (r) { return !(pendingDel && pendingDel.id === r.id); }), st = window.MeihuaBackup.stats(list);
    ["#hist-export", "#hist-text", "#hist-clear"].forEach(function (x) { $(x).hidden = !list.length; });
    $("#hist-stats").textContent = st.n ? "已回顧 " + st.n + " 件：差不多 " + st.same + "、一部分像 " + st.part + "、不一樣 " + st.diff + "。這是你自己的感覺，件數不多時看不出準不準。" : list.length ? "事情過了以後，可以回來記一筆「後來怎麼了」，看看當時的卦說得像不像。" : "";
    $("#history-list").innerHTML = list.length ? list.map(histRow).join("") : '<li class="hist-empty">還沒有紀錄。起一卦或擲一次靈棋，結果會自動存在這裡。<button type="button" class="primary" data-go="home">去起卦</button></li>';
  }
  function backupNote() {
    $("#hist-bk").textContent = (prefs.backupAt ? "上次備份：" + prefs.backupAt + "。" : "還沒有備份過。") + "紀錄只存在這台手機；換手機、刪掉 App 或清除瀏覽資料就會不見。按「備份」會得到一個檔案，存到「檔案」或傳給自己，之後按「還原」選它就能找回來。";
  }
  // 把檔案交給使用者：手機開分享選單，其他情況直接下載
  function giveFile(name, type, content) {
    var file = null; try { file = new File([content], name, { type: type }); } catch (e) { /* 舊瀏覽器 */ }
    function down() { var url = URL.createObjectURL(new Blob([content], { type: type })), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); return true; }
    var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).then(function () { return true; }, function (e) { return e && e.name === "AbortError" ? false : down(); });
    return Promise.resolve(down());
  }
  function ymd() { var p = C.zonedParts(new Date()); return p.year + "-" + pad(p.month) + "-" + pad(p.day); }
  // 首頁提醒：問過一週以上、還沒回顧的最近一件事
  function askBack() {
    var box = $("#ask-back"), now = Date.now(), r = cloud.user ? null : loadLocalHistory().filter(function (x) { var d = now - new Date(x.ts).getTime(); return x.question && !x.outcome && x.category !== "健康" && d > 7 * 864e5 && d < 120 * 864e5; })[0];
    box.hidden = !r; if (!r) return;
    box.innerHTML = '<button type="button" data-back="' + esc(r.id) + '"><b>後來怎麼了？</b><span>你問過「' + esc(r.question) + '」</span></button><button type="button" class="linkbtn" data-skip="' + esc(r.id) + '" aria-label="不用記這一件">不用記</button>';
  }
  function renderHistory() {
    $("#hist-source").textContent = cloud.user ? "資料來源：雲端（" + cloud.user.email + "）" : ""; backupNote();
    $("#hist-upload").hidden = !(cloud.user && loadLocalHistory().length);
    $("#history-list").innerHTML = '<li class="muted" role="status">載入中…</li>';
    listHistory().then(function (list) { historyCache = list; paintHistory(); if (openOut) { var d = $$("#history-list [data-out]").filter(function (x) { return x.getAttribute("data-out") === openOut; })[0]; openOut = null; if (d) { d.open = true; d.parentNode.scrollIntoView({ block: "center" }); } } }).catch(function (e) {
      $("#history-list").innerHTML = '<li class="error">讀取歷史失敗：' + esc(e.message || e) + "（請檢查網路後再開啟此頁）</li>";
    });
  }
  // 刪除：先從畫面移除並顯示「復原」，5 秒後才真正刪除（離開頁面時立即提交）。不用彈窗打斷操作。
  function commitPending() {
    if (!pendingDel) return;
    clearTimeout(pendingDel.timer);
    var p = pendingDel; pendingDel = null;
    historyCache = historyCache.filter(function (r) { return r.id !== p.id; });
    deleteRecord(p.id, p.cloud).catch(function (err) { toast("刪除失敗：" + (err.message || err)); renderHistory(); });
  }
  function softDelete(rec) {
    commitPending();
    pendingDel = { id: rec.id, cloud: !!rec.cloud, timer: setTimeout(function () { commitPending(); }, 5000) };
    paintHistory();
    toast("已刪除「" + (rec.question || "未填事由") + "」", "復原", function () {
      if (!pendingDel) return;
      clearTimeout(pendingDel.timer); pendingDel = null; paintHistory(); toast("已復原", null, null, 2500);
    }, 5000);
  }

  function openRecord(rec) {
    if (rec.method === "lingqi") { navigate("lingqi"); showLq(rec.divination, rec.question, rec.whenISO || rec.ts); return; }
    var d = rec.divination, when = new Date(rec.whenISO || rec.ts);
    var res = C.cast(d, when, rec.monthMode || prefs.monthMode, rec.ying || {});
    res.record_question = rec.question; res.record_category = rec.category || ""; res.record_id = rec.id;
    if (res.record_category === "其他" && window.MeihuaTopics.guess(rec.question) === "健康") res.record_category = "健康";   // 舊版漏判的健康問題
    last = res; $("#question").value = rec.question || ""; setCat(res.record_category, !!res.record_category); cat.used = true;
    navigate("home");
    renderResult(res);
  }


  // ---------- 靈棋經占 ----------
  var lqState = { loading: false, failed: false, waiting: [] };
  function loadScript(src, cb) {
    var sc = document.createElement("script"); sc.src = src;
    sc.onload = function () { cb(true); }; sc.onerror = function () { cb(false); };
    document.head.appendChild(sc);
  }
  function ensureLq(cb) {
    if (window.LingqiData && (window.LingqiPlain || lqState.plainTried)) { cb(true); return; }
    if (lqState.failed) { cb(false); return; }
    lqState.waiting.push(cb);                                  // 載入中再次呼叫也會被通知（例如先顯示、再存檔）
    if (lqState.loading) return;
    lqState.loading = true;
    function done(ok) { lqState.loading = false; if (!ok) lqState.failed = true; var w = lqState.waiting; lqState.waiting = []; w.forEach(function (f) { f(ok); }); }
    loadScript("js/data-lingqi.js", function (ok) {
      if (!ok || !window.LingqiData) { done(false); return; }
      loadScript("js/data-lingqi-baihua.js", function () { lqState.plainTried = true; done(true); });   // 白話載入失敗也不影響原文
    });
  }
  function lqNote(k, name, text) { return text ? '<p class="lq-note"><b>' + name + "</b>" + esc(text) + "</p>" : ""; }
  function lqSect(title, preview, body, open) {
    return '<details class="card sect"' + (open ? " open" : "") + '><summary><h3 class="stitle">' + title + '</h3><span class="spreview">' + esc(preview) + "</span></summary><div class=\"sbody\">" + body + "</div></details>";
  }
  function lqPieces(faces) {
    if (!faces || faces.length !== 12) return "";
    var rows = "";
    ["上", "中", "下"].forEach(function (k) {
      var fs = faces.filter(function (f) { return f.kind === k; });
      rows += '<div class="lq-row"><span class="lq-kind">' + k + "</span>" + fs.map(function (f) {
        return '<span class="lq-piece' + (f.up ? " up" : "") + '" role="img" aria-label="' + k + "棋：" + (f.up ? "字面朝上" : "字面朝下") + '">' + (f.up ? k : "·") + "</span>";
      }).join("") + "</div>";
    });
    return '<div class="lq-pieces" aria-label="十二顆棋的擲出結果">' + rows + "</div>";
  }
  function renderLq(div, question, whenISO) {
    var D = window.LingqiData, e = D.ENTRIES[div.code], counts = div.counts || window.Lingqi.countsOf(div.code);
    var lab = window.Lingqi.label(counts);
    var poems = e.poems.map(function (p, i) {
      return '<p class="lq-poem">' + (e.poems.length > 1 ? "<b>" + (i ? "又曰" : "詩曰") + "：</b><br>" : "") + p.map(esc).join("<br>") + "</p>";
    }).join("");
    var order = D.ORDER.indexOf(div.code) + 1;
    var pl = shown().plain && window.LingqiPlain ? window.LingqiPlain[div.code] : null;
    var TONE = { good: ["good", "▲ 偏吉"], mixed: ["warn", "● 吉凶互見"], bad: ["bad", "▼ 偏凶"] };
    var tone = pl ? TONE[pl.tone] : null;
    // 談病況的句子收起來；問的是身體的事，就不顯示吉凶與白話斷語
    var sick = window.MeihuaTopics.guess(question) === "健康", mute = sick || !!window.MeihuaTopics.cannot(question), ILL = /病|疾|死|壽|喪|醫/;
    if (mute) tone = null;
    var ills = pl ? pl.topics.filter(function (x) { return ILL.test(x); }) : [], rest = pl ? pl.topics.filter(function (x) { return !ILL.test(x); }) : [];
    var ILLNOTE = "這些是古人的說法，不能當成診斷，也請不要照著決定要不要就醫。身體不舒服，請看醫生。";
    var plainBody = pl ?
      "<p><strong>" + esc(pl.t) + "</strong></p><p>" + esc(pl.p) + "</p>" +
      "<h3>建議</h3><p>" + esc(pl.tip) + "</p>" + (ILL.test(pl.t + pl.p + pl.tip) ? '<p class="muted">上面提到病況的地方，' + ILLNOTE.slice(2) + "</p>" : "") +
      (rest.length ? "<h3>各類事情（書中提到的）</h3><ul>" + rest.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
      (ills.length ? '<details class="lq-ill"><summary>書中也提到病況（不能當成診斷）</summary><p>' + ILLNOTE + "</p><ul>" + ills.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></details>" : "") +
      '<p class="muted">傾向是依書中的斷語整理，不是原書標示；古人各家判語常有出入，這裡取大意。白話為本程式撰寫的意譯，未經第二人校對，請以原文為準。</p>' : "";
    var html = '<section class="card conclusion" aria-labelledby="lq-title">' +
      '<div class="concl-top"><h2 id="lq-title" class="big" tabindex="-1">' + esc(e.name) + "</h2>" +
      (tone ? '<span class="badge lg ' + tone[0] + '">' + tone[1] + "</span>" : "") +
      '<span class="badge">' + esc(lab) + "</span></div>" +
      '<p class="sub2">' + (order && div.code !== "000" ? "第 " + order + " 卦 · " : "") + esc(e.aura || "") + "</p>" +
      (sick ? '<dl class="ans"><dt>身體的事，請先問醫生</dt><dd>籤詩不能判斷病情，所以這裡不下好壞的結論。有症狀就去看診；已經在治療的，照醫生的安排做。</dd></dl>' : mute ? '<dl class="ans"><dt>這一題，籤詩答不出來</dt><dd>' + esc(window.MeihuaTopics.cannot(question).why) + "</dd></dl>" : '<p class="oneline"><strong>' + esc(pl ? pl.t : (e.label || "吉凶未分，靜默自守")) + "</strong></p>") +
      '<blockquote class="lq-xiang"><b>象曰</b>（原文）：' + esc(e.xiang) + "</blockquote>" +
      (e.sum && !pl && !mute ? "<p><b>綜合說明</b>：" + esc(e.sum) + "</p>" : "") +
      lqPieces(div.faces) +
      '<p class="muted meta">' + esc(question || "（未填事由）") + " · 靈棋經 · " + esc(fmtWhen(new Date(whenISO || Date.now()))) + '</p><div class="row"><button type="button" id="lq-share">分享／存成圖片</button></div></section>' +
      (pl ? lqSect("白話解讀", mute ? "籤詩的大意，和你問的事無關" : previewText(pl.p, 16), plainBody, !mute) : "") +
      lqSect("原文與各家注解（古文）", "象曰、顏何陳劉、綜合說明",
        '<p class="lq-note"><b>象名</b>' + esc(e.label || "") + "</p>" + (e.sum ? '<p class="lq-note"><b>綜合</b>' + esc(e.sum) + "</p>" : "") +
        lqNote("yan", "顏曰", e.yan) + lqNote("he", "何曰", e.he) + lqNote("chen", "陳曰", e.chen) + lqNote("liu", "劉曰", e.liu) +
        '<p class="muted">顏＝顏幼明（晉）、何＝何承天（宋）、陳＝陳師凱（元）、劉＝劉基（明），依書中序跋所載注家整理。</p>') +
      lqSect("卦詩", previewText(e.poems[0].join(""), 14), poems) +
      '<p class="muted">《靈棋經》為古代占書，作者舊題東方朔，多屬傳說；僅供參考與娛樂，請依事理自行判斷。</p>';
    var box = $("#lq-result"); box.innerHTML = html;
    $("#lq-share").addEventListener("click", function () {
      openShare({ q: question || "", title: e.name, badge: tone ? [tone[0] === "good" ? "good" : tone[0], tone[1]] : null, sub: "", rows: pl && !mute ? [["大意", pl.t + "。" + pl.p], ["建議", pl.tip], ["原文", e.xiang]] : [["原文", e.xiang]], from: "《靈棋經》" });
    });
    $("#lq-title").focus({ preventScroll: true });
    try { box.scrollIntoView({ block: "start", behavior: "auto" }); } catch (err) { /* 忽略 */ }
    announce("靈棋經：" + e.name + "，" + lab);
  }
  function showLq(div, question, whenISO) {
    $("#lq-result").innerHTML = '<p class="muted" role="status">載入中…</p>';
    ensureLq(function (ok) {
      if (!ok) { $("#lq-result").innerHTML = '<p class="error">無法載入靈棋經資料，請檢查網路後再試。</p>'; return; }
      renderLq(div, question, whenISO);
    });
  }
  function doLq(make, skip) {
    skip = +skip || 0;
    if (casting) return;
    casting = true; setTimeout(function () { casting = false; }, 400);
    var question = $("#lq-question").value.trim();
    if (window.MeihuaTopics.crisis(question)) { showHelp($("#lq-result")); casting = false; return; }
    if (pauseFirst($("#lq-result"), question, $("#lq-question"), skip, function (n) { casting = false; doLq(make, n); })) { bindLqAsk(make); casting = false; return; }
    var div = make(), now = new Date();
    showLq(div, question, now.toISOString());
    ensureLq(function (ok) {
      if (!ok) return;
      if (prefs.autosave) {
        var e = window.LingqiData.ENTRIES[div.code];
        var rec = {
          id: "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
          ts: now.toISOString(), whenISO: now.toISOString(),
          question: question, category: "", method: "lingqi",
          divination: { method: "lingqi", code: div.code, counts: div.counts, faces: div.faces },
          summary: { ben: e.name, label: window.Lingqi.label(div.counts) }
        };
        saveRecord(rec).then(function () { if (currentView === "history") renderHistory(); })
          .catch(function (err) { console.error("儲存失敗", err); toast("已查得卦，但儲存歷史失敗：" + (err.message || err), null, null, 6000); });
      }
    });
  }
  function bindLqAsk(make) {
    $$("#lq-result [data-ask]").forEach(function (b) { b.addEventListener("click", function () { $("#lq-question").value = b.getAttribute("data-ask"); doLq(make); }); });
  }
  function initLq() {
    [0, 1, 2].forEach(function (i) {
      var sel = $("#lq-n" + i); var o = "";
      for (var n = 0; n <= 4; n++) o += '<option value="' + n + '">' + n + "</option>";
      sel.innerHTML = o;
    });
    $("#lq-toss").addEventListener("click", function () { doLq(window.Lingqi.toss); });
    $("#lq-manual").addEventListener("click", function () {
      var c = [0, 1, 2].map(function (i) { return +$("#lq-n" + i).value; });
      var code = window.Lingqi.codeOf(c);
      var faces = []; ["上", "中", "下"].forEach(function (k, j) { for (var i = 0; i < 4; i++) faces.push({ kind: k, up: i < c[j] }); });
      doLq(function () { return { counts: c, faces: faces, code: code }; });
    });
  }

  // ---------- 河洛理數 ----------
  var HL_KEY = "meihua.heluo.v1";        // 生辰只在勾選「記住」時存於本機，不寫入歷史紀錄、不上傳；河洛理數與紫微斗數共用
  var hl = { ch: null };
  var lazyQ = {};                        // 較大的書中資料用到才載入；載入失敗仍可排盤（只少了書中斷語）
  function lazy(name, src, cb) {
    if (window[name]) { cb(); return; }
    if (lazyQ[name]) { lazyQ[name].push(cb); return; }
    lazyQ[name] = [cb];
    loadScript(src, function () { var w = lazyQ[name]; lazyQ[name] = null; w.forEach(function (f) { f(); }); });
  }
  function hlHexCard(label, hex, pos) {
    return '<div class="hexcard"><div class="lab">' + label + "</div>" + guaHtml(hex.lines, pos).replace("動</i>", "◀</i>").replace("動爻第", "所值第") +
      '<div class="nm">' + esc(hex.full) + '</div><div class="no">' + esc(window.Heluo.yaoName(hex.lines, pos)) + "</div></div>";
  }
  function hlName(hex, pos) { return hex.name + "卦" + window.Heluo.yaoName(hex.lines, pos); }
  var HL_LAB = { "叶": "叶（相合）", "不叶": "不叶（不合）", "歲運": "歲運逢之" };
  function hlSplit(t) {
    return window.Heluo.splitText(t).map(function (x) { return '<p class="lq-note"><b>' + (HL_LAB[x.k] || x.k) + "</b>" + esc(x.t) + "</p>"; }).join("");
  }
  function hlText(hex, pos, full) {
    var z = window.ZhouyiData.HEXAGRAMS[hex.num - 1], y = z.yao[pos - 1], pl = C.plainHex(hex.num);
    var d = window.HeluoData && window.HeluoData[hex.num];
    var h = '<blockquote class="lq-xiang"><b>' + esc(y.pos) + "</b>（爻辭）：" + esc(y.text) + "</blockquote>";
    if (shown().plain) h += "<p><b>爻辭白話</b>：" + esc(pl.yao[pos - 1]) + "</p>";
    if (d && d.b && d.b[pos - 1] && shown().plain) h += "<p><b>書中斷語大意</b>：" + esc(d.b[pos - 1]) + "</p>";
    if (d && d.y[pos - 1]) h += full ? "<h3>書中斷語（原文）</h3>" + hlSplit(d.y[pos - 1]) :
      '<details class="hl-src"><summary>書中斷語（原文）</summary>' + hlSplit(d.y[pos - 1]) + "</details>";
    return h;
  }
  function hlGua(hex) {
    var d = window.HeluoData && window.HeluoData[hex.num];
    return d ? "<h3>" + esc(hex.name) + "卦總論（原文）</h3><p>" + esc(d.g) + '</p><p class="muted">《河洛真數》卷之二，書頁 ' + d.p + " 起。</p>" : "";
  }
  function hlYearHtml(age) {
    var ch = hl.ch, ln = window.Heluo.liunianAt(ch.segments, age, ch.birthYear);
    return "<h3>" + (ch.birthYear + age - 1) + " 年（虛歲 " + age + "）：" + esc(hlName(ln.hex, ln.pos)) + "</h3>" + hlText(ln.hex, ln.pos);
  }
  // 先給重點：今年與這幾年的書中斷語大意（語氣重的句子留在下面的原文）
  function hlSummary(at) {
    var gist = function (hex, pos) { var d = window.HeluoData && window.HeluoData[hex.num], t = d && d.b && d.b[pos - 1] || C.plainHex(hex.num).yao[pos - 1]; return splitHeavy(t).light || "書中這一段語氣較重，想看再展開「現在的運」。"; };
    return '<dl class="ans"><dt>今年（' + at.year + "）</dt><dd>" + esc(gist(at.liunian.hex, at.liunian.pos)) + "</dd><dt>這幾年（虛歲 " + at.segment.from + "–" + at.segment.to + "）</dt><dd>" + esc(gist(at.segment.hex, at.segment.pos)) + '</dd></dl><p class="muted">這是書中斷語的大意，說的是古人的處境，當成提醒來讀就好，不是定論。</p>';
  }
  function renderHl(ch, bornWall, stdNote) {
    var H = window.Heluo, now = new Date(), at = H.at(ch, now), p = ch.pillars;
    var alive = !at.outOfRange, sum = (ch.yang ? "陽" : "陰") + "命" + (ch.male ? "男" : "女");
    var MON = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
    var html = '<section class="card conclusion" aria-labelledby="hl-title">' +
      '<div class="concl-top"><h2 id="hl-title" class="big" tabindex="-1">' + esc(ch.xiantian.full) + " → " + esc(ch.houtian.full) + "</h2></div>" +
      '<p class="sub2">八字：' + [p.year, p.month, p.day, p.hour].map(esc).join("　") + "　" + sum + "</p>" +
      '<div class="grid3">' + hlHexCard("先天卦（前半生）", ch.xiantian, ch.yuantang) + hlHexCard("後天卦（後半生）", ch.houtian, ch.houtianYuantang) +
      (alive ? hlHexCard(at.year + " 流年", at.liunian.hex, at.liunian.pos) : "") + "</div>" + (alive ? hlSummary(at) : "") +
      '<p class="muted">◀ 標示的一爻，在先天卦、後天卦叫「元堂」，代表本人所在的位置；在流年卦則是當年所值之爻。先天卦管 1–' + ch.segments[5].to + " 歲，後天卦管 " + ch.segments[6].from + "–" + ch.segments[11].to + " 歲（虛歲）。</p>" +
      (stdNote ? '<p class="muted">' + esc(stdNote) + "</p>" : "") +
      (ch.extra.nearBoundary ? '<p class="warnbox">出生時間接近換月的節氣（' + esc(ch.extra.term) + "前後一天半內），月柱可能差一個月，請用萬年曆確認交節時刻。</p>" : "") + "</section>";
    if (alive) {
      html += lqSect("現在的運", "虛歲 " + at.age + "・" + hlName(at.liunian.hex, at.liunian.pos),
        "<h3>大限（" + at.segment.from + "–" + at.segment.to + " 歲）：" + esc(at.segment.phase) + esc(hlName(at.segment.hex, at.segment.pos)) + "</h3>" + hlText(at.segment.hex, at.segment.pos) +
        "<h3>流年 " + at.year + "：" + esc(hlName(at.liunian.hex, at.liunian.pos)) + "</h3>" + hlText(at.liunian.hex, at.liunian.pos) +
        "<h3>流月（" + MON[at.monthIdx] + "月，" + esc(at.term) + "起）：" + esc(hlName(at.liuyue.hex, at.liuyue.pos)) + "</h3>" + hlText(at.liuyue.hex, at.liuyue.pos) +
        "<h3>今日：" + esc(hlName(at.liuri.hex, at.liuri.line)) + "</h3>" + hlText(at.liuri.hex, at.liuri.line) +
        (at.nearBoundary ? '<p class="muted">今天接近換月的節氣，流月、流日可能差一位。</p>' : ""), false);
    }
    else html += '<p class="warnbox">現在的虛歲已超過書中所排的 ' + ch.segments[11].to + " 歲，書中沒有再往後的大限與流年，所以不列「現在的運」；這不代表壽命。</p>";
    html += lqSect("先天卦：本命與前半生", hlName(ch.xiantian, ch.yuantang), hlText(ch.xiantian, ch.yuantang, true) + hlGua(ch.xiantian));
    html += lqSect("後天卦：後半生", hlName(ch.houtian, ch.houtianYuantang), hlText(ch.houtian, ch.houtianYuantang, true) + hlGua(ch.houtian));
    html += lqSect("一生大限", "陽爻九年、陰爻六年",
      '<div class="hl-scroll"><table class="hl-table"><thead><tr><th scope="col">虛歲</th><th scope="col">西元</th><th scope="col">所值</th></tr></thead><tbody>' + ch.segments.map(function (g) {
        var cur = alive && at.age >= g.from && at.age <= g.to;
        return "<tr" + (cur ? ' class="cur" aria-current="true"' : "") + "><td>" + g.from + "–" + g.to + "</td><td>" + (ch.birthYear + g.from - 1) + "–" + (ch.birthYear + g.to - 1) + "</td><td>" + g.phase + "・" + esc(hlName(g.hex, g.pos)) + (cur ? "（現在）" : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>");
    var last = ch.segments[11].to, opts = "", sel = alive ? Math.min(last, at.age) : 1;
    for (var a = 1; a <= last; a++) opts += '<option value="' + a + '"' + (a === sel ? " selected" : "") + ">" + (ch.birthYear + a - 1) + "（" + a + " 歲）</option>";
    html += lqSect("查某一年", "選年份看流年", '<label class="field">年份 <select id="hl-year">' + opts + '</select></label><div id="hl-yearbox" aria-live="polite">' + hlYearHtml(sel) + "</div>" +
      '<p class="muted">一年從立春（約 2 月 4 日）起算。</p>');
    function has(o, name) { return "<li>" + name + "屬" + o.name + "：" + (o.has ? "卦中有，得" + name : o.reverse ? "卦中無，且遇相反之卦" : "卦中無") + "</li>"; }
    html += lqSect("怎麼算出來的", "取數、元堂、元氣化工",
      "<ul><li>八字取數：單數相加得天數 " + ch.tian + "，雙數相加得地數 " + ch.di + "。</li>" +
      "<li>天數餘 " + ch.tianRemain + "，得" + H.TNAME[ch.tianTrigram] + "；地數餘 " + ch.diRemain + "，得" + H.TNAME[ch.diTrigram] + "。" + (ch.tianRemain === 5 || ch.diRemain === 5 ? "餘五寄中宮，依" + ch.yuanName + "寄宮詩取卦。" : "") + "</li>" +
      "<li>" + sum + "，" + (ch.tianOnTop ? "天數在上、地數在下" : "天數在下、地數在上") + "，成" + esc(ch.xiantian.full) + "。</li>" +
      "<li>" + p.hour[1] + "時生，元堂在" + esc(H.yaoName(ch.xiantian.lines, ch.yuantang)) + "；此爻陰陽互變，內外卦對調，成" + esc(ch.houtian.full) + "。</li>" +
      has(ch.yuanqi.tian, "天元氣") + has(ch.yuanqi.di, "地元氣") + (ch.huagong ? has(ch.huagong, "化工") : "") + "</ul>" +
      '<p class="muted">元氣看出生年，化工看出生季節；書中以卦中具備為吉。「叶」同「協」，指命格與卦爻相合；是否相合書中要綜合得時、得位、元氣、化工等判斷，程式不代為論定，所以兩種斷語都列出。</p>' +
      '<p class="muted">書中沒有寫明、由本程式依文意推定的有：純陽卦與純陰卦「自上行下」的數法、以節氣分月、每月只排三十日。書中另有「三至尊」換卦的例外（坎、屯、蹇的九五與上六），原文語意不明，未採用。</p>');
    html += '<p class="muted">《河洛真數》是古代命書，用語帶有當時的階級與性別觀念，也常有斷言貧富壽夭的話。僅供認識古籍與娛樂，請勿據以決定健康、婚姻、財務等事。</p>';
    $("#hl-result").innerHTML = html;
    $("#hl-year").addEventListener("change", function (e) { $("#hl-yearbox").innerHTML = hlYearHtml(+e.target.value); });
    $("#hl-title").focus({ preventScroll: true });
    toTop(foldBirth("hl", $("#hl-form")));
    announce("河洛理數：先天" + ch.xiantian.full + "，後天" + ch.houtian.full);
  }
  function doHl() {
    var H = window.Heluo, err = $("#hl-err"), d = $("#hl-date").value, t = $("#hl-time").value, sx = $('input[name="hl-sex"]:checked');
    err.hidden = true;
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d), n = /^(\d\d):(\d\d)/.exec(t);
    if (!m || !n || !sx) { err.textContent = "請填出生日期、時間，並選擇性別。"; err.hidden = false; return; }
    var when = H.wallToDate(+m[1], +m[2], +m[3], +n[1], +n[2]);
    if (when > new Date()) { err.textContent = "出生時間不能晚於現在。"; err.hidden = false; return; }
    var remember = $("#hl-remember").checked, late = $("#hl-latezi").checked;
    keepBirth({ d: d, t: t, s: sx.value, z: late }, remember);
    var q = H.parts8(when), shifted = q.hour !== +n[1];
    var ch = hl.ch = H.fromDate(when, sx.value === "m", { lateZiNextDay: late });
    lazy("HeluoData", "js/data-heluo.js", function () { if (hl.ch === ch) renderHl(ch, null, shifted ? "出生當時臺灣的鐘面時間比標準時快一小時，已換算為 " + pad2(q.hour) + ":" + pad2(q.minute) + " 排盤。" : ""); });
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function initHl() {
    $("#hl-form").addEventListener("submit", function (e) { e.preventDefault(); doHl(); });
    $("#hl-remember").addEventListener("change", function (e) { if (!e.target.checked) keepBirth(null); });
    fillBirth(readBirth(), true);
  }
  // 生辰記憶：河洛理數、紫微斗數、鐵板神數、邵子神數的表單共用同一筆（o = null 表示忘記）
  function readBirth() { try { return JSON.parse(localStorage.getItem(HL_KEY) || "null"); } catch (e) { return null; } }
  // o：這次填的生辰，其他生辰頁直接帶入（只留在記憶體，關掉 App 就忘記）；save 為真才寫進這台裝置。keepBirth(null)：忘記已存的
  var birthMode = "";
  function keepBirth(o, save) {
    if (o) { if (o.m) birthMode = o.m; else if (birthMode || (readBirth() || {}).m) o.m = birthMode || readBirth().m; }
    try { if (o && save) localStorage.setItem(HL_KEY, JSON.stringify(o)); else localStorage.removeItem(HL_KEY); } catch (e) { /* 無法存取時略過 */ }
    if (o) fillBirth(o, save); else $$("#hl-remember, #zw-remember, #tb-remember, #sz-remember").forEach(function (x) { x.checked = false; });
  }
  function fillBirth(o, saved) {
    if (!o || !o.d) return;
    ["hl", "zw", "tb", "sz"].forEach(function (k) {
      $("#" + k + "-date").value = o.d; $("#" + k + "-time").value = o.t; $("#" + k + "-latezi").checked = o.z !== false; $("#" + k + "-remember").checked = !!saved;
      var r = $('input[name="' + k + '-sex"][value="' + (o.s === "f" ? "f" : "m") + '"]'); if (r) r.checked = true;
    });
    var md = $('input[name="zw-mode"][value="' + (o.m === "common" ? "common" : "book") + '"]'); if (md) md.checked = true;
  }

  // ---------- 紫微斗數 ----------
  var zw = { ch: null, sel: 0, year: 0, note: "" };
  var ZW_ORDER = [5, 6, 7, 8, 4, 9, 3, 10, 2, 1, 0, 11];   // 畫面由左上到右下：巳午未申、辰酉、卯戌、寅丑子亥
  function zwStarName(n) { return n === "天空" && zw.ch.mode === "common" ? "地空" : n; }
  function zwName(p) { return p.name + (p.name === "命宮" ? "" : "宮"); }
  function zwStar(x, cls) {
    return '<span class="zw-star ' + cls + (x.hua ? " h" : "") + '">' + esc(zwStarName(x.name)) + (x.bright ? '<small>' + esc(x.bright.split("、")[0].charAt(0)) + "</small>" : "") + (x.hua ? '<i class="zw-hua h-' + "祿權科忌".indexOf(x.hua) + '">' + x.hua + "</i>" : "") + "</span>";
  }
  function zwCell(i, ln) {
    var ch = zw.ch, p = ch.palaces[i], tags = [], rel = (i - zw.sel + 12) % 12;
    if (ln.daxian && ln.daxian.palace.idx === i) tags.push(ln.daxian.child ? "童限" : "大限");
    if (ln.xiaoxian === i) tags.push("小限");
    if (ln.taisui === i) tags.push("流年");
    return '<button type="button" class="zw-cell' + (rel === 0 ? " sel" : rel === 4 || rel === 8 || rel === 6 ? " tri" : "") + '" data-zw="' + i + '" aria-pressed="' + (rel === 0) + '" style="grid-area:c' + i + '">' +
      '<span class="zw-stars">' + p.main.map(function (x) { return zwStar(x, "m"); }).join("") + p.aux.map(function (x) { return zwStar(x, "a"); }).join("") + (function (n) { return n ? '<span class="zw-more">＋' + n + " 星</span>" : ""; })(p.aux.filter(function (x) { return !x.hua; }).length) + "</span>" +
      '<span class="zw-tags">' + tags.map(function (t) { return "<b>" + t + "</b>"; }).join("") + "</span>" +
      '<span class="zw-foot"><span class="zw-pn">' + esc(p.name) + (p.isShen ? "<em>身</em>" : "") + "</span><span>" + p.daxian.from + "–" + p.daxian.to + "</span></span></button>";
  }
  function zwDetail() {
    var ch = zw.ch, p = ch.palaces[zw.sel], D = window.ZiweiData, opp = ch.palaces[(zw.sel + 6) % 12];
    function line(x) {
      var d = D.star[x.name];
      return "<li><b>" + esc(zwStarName(x.name)) + "</b>" + (x.bright ? "（" + esc(x.bright) + "）" : "") + (x.hua ? '<span class="zw-hua h-' + "祿權科忌".indexOf(x.hua) + '">化' + x.hua + "</span>" : "") +
        (d ? "　" + esc(d[1]) + '<span class="muted">（' + esc(d[0]) + "）</span>" : "") + (x.hua ? "<br>化" + x.hua + "：" + esc(D.hua[x.hua]) : "") + "</li>";
    }
    var names = function (a) { return a.map(function (x) { return zwStarName(x.name) + (x.hua ? "化" + x.hua : ""); }).join("、") || "無"; };
    var tri = [4, 8, 6].map(function (k) { var q = ch.palaces[(zw.sel + k) % 12]; return "<li>" + (k === 6 ? "對宮 " : "三合 ") + "<b>" + zwName(q) + "</b>（" + q.branch + "）：" + esc(names(q.main)) + "</li>"; }).join("");
    return "<h3>" + zwName(p) + "（" + p.stem + p.branch + "）" + (p.isShen ? "・身宮在此" : "") + "</h3><p>" + esc(D.palace[p.name]) + "</p>" +
      (p.main.length ? "<ul>" + p.main.map(line).join("") + "</ul>" : "<p>這一宮沒有主星，通常借對宮（" + zwName(opp) + "）的主星來看：" + esc(names(opp.main)) + "。</p>") +
      (p.aux.length ? "<ul>" + p.aux.map(line).join("") + "</ul>" : "") +
      zwLun(p) + "<h4>三方四正（要一起看的三個宮）</h4><ul>" + tri + "</ul>" +
      '<p class="muted">大限 ' + p.daxian.from + "–" + p.daxian.to + " 歲・長生十二神：" + p.changsheng + "・博士十二神：" + p.boshi + (p.minor.length ? "・雜曜：" + p.minor.join("、") : "") + (p.voids.length ? "・" + p.voids.join("、") : "") + "</p>";
  }
  // 三句話重點：命宮主星、化祿與化忌所在的宮、目前的大限
  var ZW_WHO = { 紫微: "有主見、重面子，習慣當拿主意的人", 天機: "腦筋快、想得多，善於應變", 太陽: "熱心、肯付出，在意名聲", 武曲: "務實果斷，說到做到，話比較直", 天同: "溫和好相處，知足，不愛爭",
    廉貞: "是非分明，企圖心強", 天府: "穩重、會打理事情，偏保守", 太陰: "細膩溫柔，顧家，感受很深", 貪狼: "多才多藝、愛交朋友，興趣很廣", 巨門: "會說話、愛研究，凡事想問清楚",
    天相: "公正體貼，適合當幫手和協調的人", 天梁: "老成、愛照顧人，有長輩緣", 七殺: "獨立敢衝，不怕變動", 破軍: "喜歡開創，不愛照舊規矩" };
  var ZW_AREA = { 命宮: "你自己的個性和步調", 兄弟: "兄弟姊妹與親近的夥伴", 夫妻: "感情與伴侶", 子女: "子女與晚輩", 財帛: "賺錢與用錢", 疾厄: "作息與身體保養", 遷移: "外出與在外的人際", 奴僕: "朋友、同事", 官祿: "工作與事業", 田宅: "家與房子", 福德: "心情與興趣", 父母: "父母、長輩與上司" };
  function zwSummary() {
    var ch = zw.ch, me = ch.palaces[ch.ming], src = me.main.length ? me : ch.palaces[(ch.ming + 6) % 12], out = [], at = {};
    ch.palaces.forEach(function (p) { p.main.concat(p.aux).forEach(function (x) { if (x.hua) at[x.hua] = p.name; }); });
    var who = src.main.map(function (x) { return ZW_WHO[x.name]; }).filter(Boolean);
    out.push(["你這個人", who.join("；") + "。" + (me.main.length ? "" : "（命宮沒有主星，借對宮來看，比較容易受環境影響。）")]);
    if (at.祿 && at.祿 === at.忌) out.push(["哪裡順、哪裡費心", "兩樣都落在「" + ZW_AREA[at.祿] + "」：機會最多，操心也最多。"]);
    else out.push(["哪裡順、哪裡費心", (at.祿 ? "比較順的是「" + ZW_AREA[at.祿] + "」。" : "") + (at.忌 ? "要多花心思的是「" + ZW_AREA[at.忌] + "」。" : "")]);
    var now = window.Ziwei.lunarOf(new Date(), false).year, ln = window.Ziwei.liunian(ch, now, ch.lunar.year), dx = ln && ln.daxian;
    if (dx && !dx.child) {
      var pn = dx.palace.name, d = dx.palace.daxian;
      out.push(["現在這十年", "虛歲 " + d.from + "–" + d.to + "，重心在「" + ZW_AREA[pn] + "」。" + (pn === at.祿 && pn === at.忌 ? "機會和牽掛會一起來。" : pn === at.祿 ? "這一宮有化祿，做起來比較順手。" : pn === at.忌 ? "這一宮有化忌，慢慢來，不要求快。" : "")]);
    } else if (dx) out.push(["現在", "還沒進入第一個大限，年紀小，先看照顧和作息就好。"]);
    return '<dl class="ans">' + out.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + '</dl><p class="muted">這是本程式依命宮主星、化祿化忌與大限位置整理的重點，不是書中原話，也不是定論。想細看再往下讀。</p>';
  }
  // 把談疾病、壽命、婚姻不順等語氣重的句子分開，收在另一個摺疊區
  var HEAVY = /病|疾|殘|壽|夭|亡|死|喪|剋|克[父母妻夫子]|刑|寡|孤|淫|酒色|破相|受傷|災|牢|貧|賤|血氣|血光|感情[^，。；]{0,6}(辛苦|不順|波折)|離婚|再婚|保重|送命|傷殘|妨/;
  function splitHeavy(t) { var a = String(t).match(/[^。；]+[。；]?/g) || [], o = { light: "", heavy: "" }; a.forEach(function (x) { o[HEAVY.test(x) ? "heavy" : "light"] += x; }); return o; }
  // 書中論斷：白話在前，原文可展開（關掉白話時原文直接展開）
  var ZW_NOTE = "〔〕是本程式認為底本該字應作某字的說明。書是明代的命書，談女性、婚姻、子女多寡、父母壽命與疾病的話，反映的是當時的觀念，不必當真；身體不適請看醫生。";
  function zwItems(items) {
    var hv = [], li = items.map(function (x) {
      var p = splitHeavy([].concat(x.plain).join("")), q = (x.quote || []).filter(function (t) { if (!HEAVY.test(t)) return true; p.heavy += "「" + t.replace(/。$/, "") + "」"; return false; });
      if (p.heavy) hv.push("<li><b>" + esc(zwStarName(x.name)) + "</b>　" + esc(p.heavy) + "</li>");
      return p.light || q.length ? "<li><b>" + esc(zwStarName(x.name)) + "</b>　" + esc(p.light) + (q.length ? '<br><span class="muted">' + (x.quoteLab || "同宮的句子") + "：" + q.map(function (t) { return "「" + esc(t.replace(/。$/, "")) + "」"; }).join("") + "</span>" : "") + "</li>" : "";
    }).join("");
    return "<ul>" + li + "</ul>" + (hv.length ? '<details class="hl-src"><summary>書中語氣較重的話（疾病、壽命、婚姻不順等）</summary><p class="muted">古書用詞常很絕對，反映的是當時的觀念，不是診斷，也不是預言。看了不舒服可以略過；身體不適請看醫生。</p><ul>' + hv.join("") + "</ul></details>" : "");
  }
  function zwSrc(items, page) {
    var last = "", body = items.filter(function (x) { return x.src.length; }).map(function (x) {
      return "<p><b>" + esc(zwStarName(x.name)) + "</b>" + (page ? "" : '<span class="muted">（書頁 ' + x.page + " 起）</span>") + "</p>" + x.src.map(function (t) {
        var lab = Array.isArray(t) ? t[0] : "", tx = Array.isArray(t) ? t[1] : t, h = lab && lab !== last ? '<span class="muted">' + esc(lab) + "　</span>" : ""; last = lab;
        return '<p class="zw-src">' + h + esc(tx) + "</p>";
      }).join("") + (x.note ? '<p class="muted">' + esc(x.note) + "</p>" : "");
    }).join("");
    return '<details class="hl-src"' + (shown().plain === false ? " open" : "") + "><summary>書中原文" + (page ? "（書頁 " + page + " 起）" : "") + "</summary>" + body + '<p class="muted">' + ZW_NOTE + "</p></details>";
  }
  function zwLun(p) {
    var L = window.ZiweiLun, ch = zw.ch;
    if (!L) return '<p class="muted">書中論斷暫時無法載入，請連上網路後再試一次。</p>';
    var r = window.Ziwei.judge(ch, p.idx, L), g = L.gong[p.name];
    return '<details class="hl-src zw-lun"' + (prefs.open.zwlun ? " open" : "") + ">" + "<summary>書中論斷（古人怎麼說這一宮）</summary>" + (r.borrow ? '<p class="muted">這一宮沒有主星，以下借對宮的主星來看，力量較輕。</p>' : "") +
      (shown().plain !== false ? zwItems(r.items) : "") +
      '<p class="muted">' + (p.name === "命宮" ? "文中「某某生人」指出生年的天干，你是" + ch.lunar.stem + "年生。" : "") +
      (r.sha.length ? "文中說「加羊、陀、火、鈴、空、劫」，是指同宮或三方四正有這些煞星；這一宮會到" + r.sha.map(zwStarName).join("、") + "。" : "這一宮和它的三方四正沒有羊、陀、火、鈴、空、劫這六顆煞星。") +
      (r.missing.length ? "書中這一宮沒有列" + r.missing.map(zwStarName).join("、") + "。" : "") + "</p>" + zwSrc(r.items, g ? g.p : 0) + "</details>";
  }
  // 格局：合格的在前，其次打折或條件不足，最後是書中評價不好的
  function zwGe() {
    var G = window.ZiweiGe, ch = zw.ch, box = $("#zw-ge"); if (!box) return;
    var pv = $("#zw-gesect .spreview"), plain = shown().plain !== false, nm = function (a) { return a.map(zwStarName).join("、"); };
    if (!G) { box.innerHTML = '<p class="muted">格局資料暫時無法載入，請連上網路後再試一次。</p>'; pv.textContent = ""; return; }
    var r = G.find(ch), sky = function (t) { return ch.mode === "common" ? t.replace(/天空/g, "地空") : t; };
    var grp = [["合格", []], ["有出現，但有折扣", []], ["書中提醒要留意", []]];
    r.list.forEach(function (x) { grp[x.kind === "慎" ? 2 : x.state === "合格" ? 0 : 1][1].push(x); });
    var row = function (x) {
      var n = [];
      if (x.bad.length) n.push((x.name === "文武兼備" ? "同宮有" + nm(x.bad) + "，書中希望命宮沒有殺、破" : "同宮有" + nm(x.bad) + (x.shaRule === 2 ? "，書中說加煞就不算這個格" : "，書中說加煞就只是平常")) + "。");
      if (x.lack) n.push("書中要求再有吉星或化吉相助，這一盤沒有會到。");
      else if (x.good.length) n.push(x.goodText + nm(x.good) + "。");
      if (x.far.length) n.push("三方四正會到" + nm(x.far) + "，成色要打點折扣。");
      if (x.wantStem) n.push("書中看重" + x.wantStem.split("").join("、") + "年生的人，你是" + ch.lunar.stem + "年生" + (x.stemOk ? "，相合。" : "，力量較普通。"));
      return '<li class="' + (x.kind === "慎" ? "bad" : x.state === "合格" ? "good" : "warn") + '"><div><b>' + esc(x.name) + '</b> <span class="muted">' + ({ 貴: "貴格", 富: "富格", 平: "好壞參半", 慎: "要留意" })[x.kind] + (x.state && x.state !== "合格" ? "・" + x.state : "") + "・" + esc(x.palace === "命宮" ? "命宮" : zwName(ch.palaces[x.idx])) + "・書頁 " + x.page + "</span>" +
        (plain ? "<p>" + esc(sky(x.plain)) + (n.length ? '<br><span class="muted">' + esc(n.join("")) + "</span>" : "") + "</p>" : n.length ? '<p class="muted">' + esc(n.join("")) + "</p>" : "") +
        '<details class="hl-src"' + (plain ? "" : " open") + '><summary>書中原文</summary><p class="zw-src">' + esc(x.quote) + "</p></details></div></li>";
    };
    var cnt = grp.map(function (g) { return g[1].length; });
    pv.textContent = r.list.length ? ["合格 ", "有折扣 ", "要留意 "].map(function (t, i) { return cnt[i] ? t + cnt[i] : ""; }).filter(Boolean).join("・") : "沒有特別的格局";
    box.innerHTML = (r.list.length ? "" : "<p>這一盤沒有遇到書中寫明條件的格局。這很常見，不代表不好，看命宮的主星和三方四正就可以。</p>") +
      grp.map(function (g) { return g[1].length ? "<h4>" + g[0] + "</h4><ul class=\"reasons zw-ge\">" + g[1].map(row).join("") + "</ul>" : ""; }).join("") +
      "<h4>命宮在" + window.Ziwei.BR[ch.ming] + "，書中的兩首口訣</h4>" + r.jue.map(function (j) {
        return "<p><b>" + j.title + "</b>　" + (j.stars.length ? "訣中提到的星，在你命宮的有" + nm(j.stars) + "。" : "訣中提到的星都不在你的命宮" + (j.far.length ? "，只有" + nm(j.far) + "在三方四正" : "") + "，參考就好。") + "</p>";
      }).join("") + '<details class="hl-src"' + (plain ? "" : " open") + "><summary>兩首口訣的原文</summary>" + r.jue.map(function (j) { return '<p class="zw-src"><span class="muted">' + j.title + "（書頁 " + j.page + "）　</span>" + esc(j.text) + "</p>"; }).join("") + '<p class="muted">' + ZW_NOTE + "</p></details>" +
      '<details class="hl-src"><summary>怎麼判斷、哪些沒有收</summary><ul><li>「夾」指左右兩個鄰宮各有一顆；「拱、照、會」指在財帛、官祿、遷移三宮；書中說「身命」的，身宮也算。</li><li>書中說「加殺不是」的格，同宮有羊、陀、火、鈴、空、劫或化忌才算打折；只在三方四正會到的，另外註明。這是本程式的取法，書中沒有逐條說清楚。</li>' +
      G.SKIP.map(function (k) { return "<li><b>" + k[0] + "</b>：" + esc(k[1]) + "</li>"; }).join("") + "</ul></details>" +
      '<p class="muted">古書的「貴」「富」說的是古代的官位與家業，今天可以看成專長、名聲、收入的傾向。格局只是一種分類，不是保證。</p>';
  }
  function zwLimits(ln) {
    var L = window.ZiweiLun, ch = zw.ch, Z = window.Ziwei, list = [];
    if (!L) return "";
    if (ln.daxian) list.push([ln.daxian.child ? "童限" : "大限", ln.daxian.palace.idx]);
    if (list.length && list[0][1] === ln.xiaoxian) list[0][0] += "、小限"; else list.push(["小限", ln.xiaoxian]);
    var dj = ch.palaces[ln.doujun], g = L.gong[dj.name], djT = g ? g.t[g.s["斗君"]] : [L.ming["斗君"].文[0], L.ming["斗君"].白話.白];
    return list.map(function (a) {
      var r = Z.limitOf(ch, a[1], L), p = ch.palaces[a[1]];
      return "<h4>" + a[0] + "走到" + zwName(p) + "，書中怎麼說</h4>" + (r.borrow ? '<p class="muted">這一宮沒有主星，借對宮的主星來看。</p>' : "") +
        (r.items.length ? (shown().plain !== false ? zwItems(r.items) : "") + zwSrc(r.items, 0) : "<p>這一宮的星，書中沒有入限的論斷。</p>");
    }).join("") + "<h4>流年太歲、斗君</h4>" + (shown().plain !== false ? "<ul><li>" + esc(L.ming["歲君"].白話.白) + "</li><li>" + esc(djT[1]) + "</li></ul>" : "") +
      zwSrc([{ name: "歲君", page: L.ming["歲君"].p, src: L.ming["歲君"].文.concat(L.ming["歲君"].限) }, { name: "斗君（" + zwName(dj) + "）", page: g ? g.p : L.ming["斗君"].p, src: [djT[0]] }], 0);
  }
  function zwYearInfo(ln) {
    var ch = zw.ch, B = window.Ziwei.BR, nm = function (i) { return zwName(ch.palaces[i]) + "（" + B[i] + "）"; }, s = ln.stars;
    return "<ul><li>" + (ln.daxian ? (ln.daxian.child ? "童限" : "大限") + "在<b>" + nm(ln.daxian.palace.idx) + "</b>" + (ln.daxian.child ? "，還沒進入第一個大限" : "，管 " + ln.daxian.palace.daxian.from + "–" + ln.daxian.palace.daxian.to + " 歲") : "已超過盤上所排的大限") + "。</li>" +
      "<li>小限在<b>" + nm(ln.xiaoxian) + "</b>；流年太歲在<b>" + nm(ln.taisui) + "</b>。</li>" +
      "<li>流年斗君在" + nm(ln.doujun) + "，即這一年正月所在的宮，以後每月順推一宮。</li>" +
      '<li class="muted">流年諸星：' + Object.keys(s).map(function (k) { return k + B[s[k]]; }).join("、") + "。</li></ul>" + zwLimits(ln);
  }
  function zwDraw() {
    var ch = zw.ch, ln = window.Ziwei.liunian(ch, zw.year, ch.lunar.year), l = ch.lunar;
    var center = '<div class="zw-center"><b>' + (ch.yang ? "陽" : "陰") + (ch.male ? "男" : "女") + "・" + ch.juName + "</b><span>農曆 " + l.stem + l.branch + " 年<br>" + (l.leap ? "閏" : "") + l.month + " 月 " + l.day + " 日 " + window.Ziwei.BR[l.hour] + "時</span><span>命主 " + ch.mingZhu + "<br>身主 " + ch.shenZhu + "</span><span>" + ln.year + "・" + ln.age + " 歲</span></div>";
    $("#zw-grid").innerHTML = ZW_ORDER.map(function (i) { return zwCell(i, ln); }).join("") + center;
    $("#zw-detail").innerHTML = zwDetail();
    $("#zw-yearbox").innerHTML = zwYearInfo(ln);
  }
  function renderZw() {
    var ch = zw.ch, l = ch.lunar, now = window.Ziwei.lunarOf(new Date(), false).year, last = ch.ju + 119, opts = "", common = ch.mode === "common";
    zw.year = Math.min(Math.max(now, l.year), l.year + last - 1);
    zw.sel = ch.ming;
    for (var a = 1; a <= last; a++) opts += '<option value="' + (l.year + a - 1) + '"' + (l.year + a - 1 === zw.year ? " selected" : "") + ">" + (l.year + a - 1) + "（" + a + " 歲）</option>";
    var mm = ch.palaces[ch.ming].main.map(function (x) { return x.name; }).join("、");
    $("#zw-result").innerHTML = '<section class="card conclusion" aria-labelledby="zw-title"><h2 id="zw-title" class="big" tabindex="-1">' + (mm ? "命宮 " + mm : "命無主星") + "</h2>" +
      '<p class="sub2">' + ch.juName + "・" + (common ? "通行排法" : "照《紫微斗數全書》排法") + "</p>" + (zw.note ? '<p class="muted">' + esc(zw.note) + "</p>" : "") + zwSummary() +
      '<div id="zw-grid" class="zw-grid" role="group" aria-label="十二宮命盤，點選宮位看說明"></div>' +
      '<p class="muted">點一個宮位看說明，輔星與強弱也在裡面。虛線框是它的三方四正；小方框是四化（祿、權、科、忌）；宮名下的數字是大限的虛歲。</p>' +
      '<div id="zw-detail" aria-live="polite"></div></section>' +
      '<div id="zw-gesect">' + lqSect("格局", "", '<div id="zw-ge"></div>', false) + "</div>" +
      lqSect("看某一年", "大限、小限、流年", '<label class="field">年份（農曆年） <select id="zw-year">' + opts + '</select></label><div id="zw-yearbox" aria-live="polite"></div><p class="muted">一年從農曆正月初一起算，和河洛理數用立春不同。換年份時，上面命盤的「大限、小限、流年」標記會跟著移動。</p>', false) +
      lqSect("怎麼算出來的", "安命、定局、起紫微",
        "<ul><li>生月" + (ch.leapShift ? "是閏" + l.month + "月，作" + ch.monthUsed + "月算" : "為" + ch.monthUsed + "月") + "，生時為" + window.Ziwei.BR[l.hour] + "時：命宮在" + window.Ziwei.BR[ch.ming] + "，身宮在" + window.Ziwei.BR[ch.shen] + "。</li>" +
        "<li>命宮干支" + ch.palaces[ch.ming].stem + ch.palaces[ch.ming].branch + "，納音" + ch.nayin + "，為" + ch.juName + "；" + l.day + "日生，紫微在" + window.Ziwei.BR[ch.pos["紫微"]] + "。</li>" +
        "<li>" + l.stem + "年四化：" + ch.sihua.map(function (s, i) { return s + "化" + window.Ziwei.HUA[i]; }).join("、") + "。</li></ul>" +
        '<p class="muted">兩種排法差在四處：大限從命宮的下一宮起（照書）或從命宮起（通行）；火星、鈴星只看生年（照書）或再加生時（通行）；壬年化科為天府（照書）或左輔（通行）；閏月一律算下個月（照書）或以十五日為界（通行）。和其他軟體比對時，請選「通行排法」。</p>' +
        '<p class="muted">庚年的化科、化忌各派不同，本程式照書中口訣：天同化科、太陰化忌。' + esc(window.ZiweiData.bright) + "書中廟旺圖沒有列的星，就不標強弱。</p>") +
      '<p class="muted">「書中論斷」與「格局」的原文出自《紫微斗數全書》（書頁 88–148、30–63），星曜介紹與白話是本程式寫的。同一顆星的好壞要和三方四正、四化合看，不宜只憑一句下結論。紫微斗數是傳統命理，僅供認識與娛樂，請勿據以決定健康、婚姻、財務等事。</p>';
    zwDraw(); zwGe();
    $("#zw-year").addEventListener("change", function (e) { zw.year = +e.target.value; zwDraw(); });
    $("#zw-detail").addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("zw-lun")) { prefs.open.zwlun = e.target.open; savePrefs(); } }, true);
    $("#zw-grid").addEventListener("click", function (e) {
      var b = e.target.closest("[data-zw]"); if (!b) return;
      zw.sel = +b.getAttribute("data-zw"); zwDraw();
      var n = $('#zw-grid [data-zw="' + zw.sel + '"]'); if (n) n.focus({ preventScroll: true });
    });
    $("#zw-title").focus({ preventScroll: true });
    toTop(foldBirth("zw", $("#zw-form")));
    announce("紫微斗數：" + $("#zw-title").textContent + "，" + ch.juName);
  }
  function doZw() {
    var H = window.Heluo, err = $("#zw-err"), d = $("#zw-date").value, t = $("#zw-time").value, sx = $('input[name="zw-sex"]:checked');
    err.hidden = true;
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d), n = /^(\d\d):(\d\d)/.exec(t);
    if (!m || !n || !sx) { err.textContent = "請填出生日期、時間，並選擇性別。"; err.hidden = false; return; }
    var when = H.wallToDate(+m[1], +m[2], +m[3], +n[1], +n[2]);
    if (when > new Date()) { err.textContent = "出生時間不能晚於現在。"; err.hidden = false; return; }
    var late = $("#zw-latezi").checked, mode = $('input[name="zw-mode"]:checked').value, q = H.parts8(when);
    keepBirth({ d: d, t: t, s: sx.value, z: late, m: mode }, $("#zw-remember").checked);
    zw.note = q.hour !== +n[1] ? "出生當時臺灣的鐘面時間比標準時快一小時，已換算為 " + pad2(q.hour) + ":" + pad2(q.minute) + " 排盤。" : "";
    zw.ch = window.Ziwei.fromDate(when, sx.value === "m", { lateZiNextDay: late, mode: mode });
    var ch = zw.ch;
    lazy("ZiweiLun", "js/data-ziwei-lun.js", function () {
      lazy("ZiweiGe", "js/ziwei-ge.js", function () { if (zw.ch === ch) renderZw(); });
    });
  }
  function initZw() {
    $("#zw-form").addEventListener("submit", function (e) { e.preventDefault(); doZw(); });
    $("#zw-remember").addEventListener("change", function (e) { if (!e.target.checked) keepBirth(null); });
  }

  // ---------- 問題類別 ----------
  var cat = { id: "", picked: false, used: false };   // picked：使用者自己選的，不再自動改；used：已用在上一題，換問題就重新判斷
  function setCat(id, picked) { cat.id = id ? (window.MeihuaTopics.get(id) || { id: "" }).id : ""; cat.picked = !!(picked && cat.id); cat.used = false; drawCat(); }
  function drawCat() {
    $$("#cat-chips button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-cat") === cat.id)); });
    $("#cat-now").textContent = "類別：" + (cat.id ? cat.id + (cat.picked ? "" : "（自動判斷，可以改）") : $("#question").value.trim() ? "其他（可以改）" : "會依問題自動判斷");
  }
  function initCat() {
    $("#cat-chips").innerHTML = window.MeihuaTopics.LIST.map(function (t) { return '<button type="button" data-cat="' + t.id + '" aria-pressed="false" title="' + t.hint + '">' + t.id + "</button>"; }).join("");
    $("#cat-chips").addEventListener("click", function (e) { var b = e.target.closest("[data-cat]"); if (!b) return; var id = b.getAttribute("data-cat"); if (id === cat.id && cat.picked) setCat(window.MeihuaTopics.guess($("#question").value), false); else setCat(id, true); $("#cat-box").open = false; $("#cat-now").focus({ preventScroll: true }); });
    $("#question").addEventListener("input", function () { var g = window.MeihuaTopics.guess($("#question").value); if (!cat.picked || cat.used || !$("#question").value || g === "健康") setCat(g, false); });
    $("#question").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing && method === "random") { e.target.blur(); doCast(); } });
  }
  // 問題裡有求助的訊號時：不占卦，給求助電話
  function showHelp(box) {
    box.innerHTML = '<section class="card conclusion" aria-labelledby="help-title"><h2 id="help-title" class="big" tabindex="-1">這件事，先找人說說話</h2><p>你現在可能很難受。這不是一卦能回答的事，也不需要一個人撐著。下面的電話在臺灣都可以打，會有人聽你說：</p>' +
      '<ul class="help"><li><a href="tel:1925">1925</a>　安心專線（24 小時）</li><li><a href="tel:1995">1995</a>　生命線（24 小時）</li><li><a href="tel:1980">1980</a>　張老師（週一到週六 9:00–12:00、14:00–17:00、18:00–21:30；週日到 17:00）</li></ul><p class="muted">深夜請先打 1925 或 1995；忙線時可以換另一支再打。</p><p>如果有立即的危險，請打 <a href="tel:119">119</a> 或 <a href="tel:110">110</a>，或請身邊的人陪你去急診。</p><p class="muted">這一次沒有起卦，也沒有留下紀錄。</p></section>';
    box.scrollIntoView({ block: "start" }); $("#help-title").focus({ preventScroll: true });
  }

  // ---------- 分享：畫成圖片 ----------
  // d：{ q 問題, title, badge:[色調,文字], sub, hex:[{lines,dong,label,name}], rows:[[小標,內文]], verse:[詩句], from }
  function shareOfCast(res) {
    var h = res.hexagram, a = res.answer, o = res.overall;
    return { q: res.record_question || "", title: a.title, badge: a.mute ? null : [o.tone, o.symbol + " " + o.level], sub: a.path,
      hex: [{ label: "現在", lines: h.lines, dong: h.dong, name: h.name.ben }, { label: "過程", lines: h.hu.lines, dong: 0, name: h.name.hu }, { label: "最後", lines: h.bian.lines, dong: 0, name: h.name.bian }],
      rows: [["為什麼", a.why]].concat(a.quote && !a.onlyNow ? [["書中說", "「" + a.quote.replace(/。$/, "") + "」" + a.src.replace(/，書頁.*/, "")]] : [], [["可以怎麼做", a.act]]), from: "依《梅花易數》與《周易》推算" };
  }
  function drawShare(d, withQ) {
    var W = 1080, P = 84, cv = document.createElement("canvas"), x = cv.getContext("2d"), F = '"PingFang TC","Noto Serif TC","Microsoft JhengHei",sans-serif', S = '"Meihua Serif","Meihua Serif X","Songti TC",' + F;
    var K = { bg: "#f0e8d8", card: "#fbf7ee", soft: "#f5eee0", ink: "#2a2622", mut: "#5f574c", acc: "#8a3226", frame: "#b7a27d", line: "#ddd0b9", good: "#26694a", warn: "#7d4a00", bad: "#a8231b", mov: "#b8241c" };
    var font = function (n, b) { return b === "s" ? "600 " + n + "px " + S : (b ? "700 " : "400 ") + n + "px " + F; };   // "s"：明體
    function wrap(t, n, b, w) {   // 逐字斷行；標點不放在行首
      x.font = font(n, b); var out = [], ln = "";
      String(t).split("").forEach(function (c) { if (x.measureText(ln + c).width > w && !/[，。、；：？！」』）]/.test(c)) { out.push(ln); ln = c; } else ln += c; });
      if (ln) out.push(ln); return out;
    }
    function paint(go) {   // go 為 false 時只量高度
      var y = 96, w = W - P * 2;
      function put(t, n, b, col, lh, center) { wrap(t, n, b, w).forEach(function (l) { y += lh; if (go) { x.font = font(n, b); x.fillStyle = col; x.textAlign = center ? "center" : "left"; x.fillText(l, center ? W / 2 : P, y); } }); }
      if (withQ && d.q) { put("問：" + d.q, 38, false, K.mut, 56); y += 16; }
      put(d.title, 72, "s", K.ink, 96, !!d.verse);
      if (d.badge || d.sub) {
        y += 74; var bx = P;
        if (go) x.textAlign = "left";
        if (d.badge) { x.font = font(36, "s"); var bw = x.measureText(d.badge[1]).width + 48; if (go) { x.strokeStyle = x.fillStyle = K[d.badge[0]]; x.lineWidth = 3; x.beginPath(); if (x.roundRect) x.roundRect(P, y - 42, bw, 60, 8); else x.rect(P, y - 42, bw, 60); x.stroke(); x.fillText(d.badge[1], P + 24, y); } bx += bw + 24; }
        if (go && d.sub) { x.font = font(38, !d.verse); x.fillStyle = d.verse ? K.mut : K.ink; if (d.verse) { x.textAlign = "center"; bx = W / 2; } x.fillText(d.sub, bx, y); }
      }
      if (d.hex) {
        y += 64; var cw = (w - 48) / 3;
        if (go) d.hex.forEach(function (g, i) {
          var cx = P + i * (cw + 24), m = cx + cw / 2; x.fillStyle = K.soft; x.strokeStyle = K.line; x.lineWidth = 2; x.fillRect(cx, y, cw, 330); x.strokeRect(cx, y, cw, 330);
          x.textAlign = "center"; x.fillStyle = K.mut; x.font = font(28); x.fillText(g.label, m, y + 46);
          for (var k = 0; k < 6; k++) { var ly = y + 72 + (5 - k) * 30, bw2 = 150; x.fillStyle = g.dong === k + 1 ? K.mov : K.ink; if (g.lines[k]) x.fillRect(m - bw2 / 2, ly, bw2, 15); else { x.fillRect(m - bw2 / 2, ly, bw2 * .42, 15); x.fillRect(m + bw2 / 2 - bw2 * .42, ly, bw2 * .42, 15); } }
          x.fillStyle = K.ink; x.font = font(36, "s"); x.fillText(g.name, m, y + 300);
        });
        y += 340;
      }
      if (d.verse) { y += 30; d.verse.forEach(function (t) { put(t, 46, "s", K.ink, 80, true); }); y += 10; }
      (d.rows || []).forEach(function (r) { y += 34; put(r[0], 34, true, K.acc, 48); put(r[1], 40, false, K.ink, 62); });
      y += 76; if (go) { x.strokeStyle = K.line; x.lineWidth = 2; x.beginPath(); x.moveTo(P, y - 28); x.lineTo(W - P, y - 28); x.stroke(); }
      put("梅花易數排盤　" + d.from, 28, false, K.mut, 34); put("僅供娛樂與自我反思，不是預言。", 28, false, K.mut, 42);
      if (go) {   // 朱印標誌
        var lx = W - P - 76, ly2 = y - 66; x.fillStyle = K.acc; x.fillRect(lx, ly2, 76, 76); x.fillStyle = K.card;
        for (var q = 0; q < 5; q++) { var an = -Math.PI / 2 + q * Math.PI * 2 / 5; x.beginPath(); x.arc(lx + 38 + 14.2 * Math.cos(an), ly2 + 38 + 14.2 * Math.sin(an), 10.4, 0, 7); x.fill(); }
        x.fillStyle = K.acc; x.beginPath(); x.arc(lx + 38, ly2 + 38, 5.2, 0, 7); x.fill();
      }
      return y + 100;
    }
    cv.width = W; cv.height = paint(false); x = cv.getContext("2d"); x.fillStyle = K.bg; x.fillRect(0, 0, W, cv.height);
    x.fillStyle = K.card; x.fillRect(36, 36, W - 72, cv.height - 72); x.strokeStyle = K.frame; x.lineWidth = 5; x.strokeRect(36, 36, W - 72, cv.height - 72); x.lineWidth = 2; x.strokeRect(50, 50, W - 100, cv.height - 100); paint(true);
    return cv;
  }
  function shareText(d, withQ) {
    return [withQ && d.q ? "問：" + d.q : "", d.title + (d.badge ? "（" + d.badge[1].replace(/^\S+ /, "") + (d.sub ? "・" + d.sub : "") + "）" : d.sub ? "　" + d.sub : "")]
      .concat(d.hex ? ["卦：" + d.hex.map(function (g) { return g.name; }).join(" → ")] : [], d.verse || [], (d.rows || []).map(function (r) { return r[0] + "：" + r[1]; }), ["——梅花易數排盤，" + d.from + "，僅供娛樂與自我反思"]).filter(Boolean).join("\n");
  }
  var share = { d: null, blob: null, url: "" };
  function openShare(d) {
    share.d = d; $("#share-q").checked = false; $("#share-qrow").hidden = !d.q; paintShare();
    var dl = $("#share-dialog"); if (dl.showModal) { if (!dl.open) dl.showModal(); } else dl.setAttribute("open", "");
  }
  // 先畫好圖，按「分享」時才能立刻送出（iPhone 要求分享必須緊接在點按之後）
  function paintShare() {
    var d = share.d; share.blob = null; $("#share-go").disabled = $("#share-save").disabled = true;
    // 明體載入後再畫；載不到就用系統字
    var words = d.title + (d.badge ? d.badge[1] : "") + (d.hex || []).map(function (g) { return g.name; }).join("") + (d.verse || []).join("");
    var ready = document.fonts && document.fonts.load ? Promise.all(['600 40px "Meihua Serif"', '600 40px "Meihua Serif X"'].map(function (f) { return document.fonts.load(f, words); })).catch(function () {}) : Promise.resolve();
    ready.then(function () { if (share.d === d) paintShareNow(d); });
  }
  function paintShareNow(d) {
    drawShare(d, $("#share-q").checked).toBlob(function (b) {
      if (share.d !== d || !b) return;
      share.blob = b; if (share.url) URL.revokeObjectURL(share.url); share.url = URL.createObjectURL(b); $("#share-img").src = share.url; $("#share-img").alt = shareText(d, $("#share-q").checked);
      $("#share-save").disabled = false; var f = shareFile(); $("#share-go").hidden = !(f && navigator.canShare && navigator.canShare({ files: [f] })); $("#share-go").disabled = false;
    }, "image/png");
  }
  function shareFile() { try { return new File([share.blob], "meihua-" + ymd() + ".png", { type: "image/png" }); } catch (e) { return null; } }
  function initShare() {
    var dl = $("#share-dialog");
    $("#share-q").addEventListener("change", paintShare);
    $("#share-go").addEventListener("click", function () { navigator.share({ files: [shareFile()] }).then(function () { dl.close(); }, function (e) { if (e && e.name !== "AbortError") $("#share-msg").textContent = "無法開啟分享選單，請改用「存成圖片」或長按圖片。"; }); });
    $("#share-save").addEventListener("click", function () { var a = document.createElement("a"); a.href = share.url; a.download = "meihua-" + ymd() + ".png"; document.body.appendChild(a); a.click(); a.remove(); });
    $("#share-copy").addEventListener("click", function () { var t = shareText(share.d, $("#share-q").checked); dl.close(); copyText(t); });
    $("#share-close").addEventListener("click", function () { dl.close(); });
    dl.addEventListener("close", function () { $("#share-msg").textContent = ""; });
  }

  // ---------- 起卦流程 ----------
  var last = null, casting = false;
  // skip：0 都檢查；1 已知道卦答不了仍要問；2 已知道剛問過仍要再問
  function doCast(skip) {
    skip = +skip || 0;
    if (casting) return;                                   // 防止連點造成重複紀錄
    casting = true;
    var got = collect();
    if (!got) { casting = false; return; }
    var question = $("#question").value.trim();
    if (window.MeihuaTopics.crisis(question)) { last = null; showHelp($("#result")); casting = false; return; }
    if (pauseFirst($("#result"), question, $("#question"), skip, doCast)) { last = null; openForm($("#cast-card"), true); toTop($("#result")); bindAsk($("#result"), cat.id); casting = false; return; }
    var res = C.cast(got.divination, got.when, prefs.monthMode, readYing());
    res.record_question = question; res.record_category = cat.id;
    castFx(res, function () { casting = false; finishCast(res, question); });
  }
  function finishCast(res, question) {
    last = res; cat.used = true;
    renderResult(res);
    var category = res.answer.topic; res.record_category = category;
    if (prefs.autosave) {
      var rec = makeRecord(res, question, category); if (!cloud.user) res.record_id = rec.id;
      saveRecord(rec).then(function () { if (currentView === "history") renderHistory(); })
        .catch(function (e) { console.error("儲存失敗", e); toast("排盤完成，但儲存歷史失敗：" + (e.message || e) + "（結果仍可使用）", null, null, 6000); });
    }
  }

  // ---------- 帳號（Supabase，可選）----------
  function loadSupabase() {
    var cfg = window.MEIHUA_CONFIG || {};
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;
    $("#prefs-account").hidden = false;
    var s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
    s.onload = function () {
      try {
        cloud.client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
        cloud.client.auth.getSession().then(function (r) { cloud.user = r.data.session ? r.data.session.user : null; cloud.ready = true; renderAccount(); renderHistory(); });
        cloud.client.auth.onAuthStateChange(function (_e, session) { cloud.user = session ? session.user : null; renderAccount(); renderHistory(); });
      } catch (e) { console.error(e); }
    };
    s.onerror = function () { $("#account-body").textContent = "無法載入 Supabase 程式庫（請檢查網路）。"; };
    document.head.appendChild(s);
  }

  function renderAccount() {
    var b = $("#account-body");
    if (!cloud.client) { b.textContent = "正在連線…"; return; }
    if (cloud.user) {
      b.innerHTML = "<p>已登入：<strong>" + esc(cloud.user.email) + '</strong>。歷史紀錄會存到雲端，只有你本人讀得到。</p><button type="button" id="btn-logout">登出</button>';
      $("#btn-logout").addEventListener("click", function () { cloud.client.auth.signOut(); });
    } else {
      b.innerHTML = '<p class="muted">輸入 Email，我們會寄一封信（不需密碼）。信裡有登入連結與驗證碼：電腦可點連結；手機 App 請輸入驗證碼。登入後歷史紀錄會同步到雲端。</p>' +
        '<div class="row"><label class="grow">Email<input id="login-email" type="email" autocomplete="email"></label><button type="button" id="btn-login">寄送登入信</button></div>' +
        '<div class="row" id="code-row" hidden><label class="grow">信中的驗證碼<input id="login-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="例如 123456"></label><button type="button" id="btn-verify">驗證並登入</button></div>' +
        '<p id="login-msg" class="muted" role="status"></p>';
      var sentTo = "";
      $("#btn-login").addEventListener("click", function () {
        var email = $("#login-email").value.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) { $("#login-msg").textContent = "請輸入有效的 Email。"; return; }
        $("#login-msg").textContent = "寄送中…";
        cloud.client.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.href.split("#")[0] } })
          .then(function (r) {
            if (r.error) { $("#login-msg").textContent = "失敗：" + r.error.message; return; }
            sentTo = email; $("#code-row").hidden = false;
            $("#login-msg").textContent = "已寄出。請到信箱查看：點連結，或在上方輸入驗證碼。";
          });
      });
      $("#btn-verify").addEventListener("click", function () {
        var code = $("#login-code").value.replace(/\s/g, "");
        if (!sentTo || !/^\d{6,10}$/.test(code)) { $("#login-msg").textContent = "請輸入信中的 6 至 10 位數驗證碼。"; return; }
        $("#login-msg").textContent = "驗證中…";
        cloud.client.auth.verifyOtp({ email: sentTo, token: code, type: "email" })
          .then(function (r) { if (r.error) $("#login-msg").textContent = "驗證失敗：" + r.error.message; });
        // 成功時由 onAuthStateChange 更新畫面
      });
    }
  }

  // ---------- 每日一詩 ----------
  var poem = { y: 0, m: 0, d: 0, pick: null };          // pick：隨機或從詩目點選的一首（不屬於某一天）
  function withShi(cb) { lazy("ShiData", "js/data-shi.js", function () { lazy("Shi", "js/shi.js", cb); }); }
  function todayYmd() { var t = new Date(); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
  function poemStrip() {
    var b = $("#poem-strip");
    if (prefs.show.poem === false) { b.hidden = true; return; }
    withShi(function () {
      if (prefs.show.poem === false || !window.Shi) return;
      var t = todayYmd(), p = window.Shi.forDate(t.y, t.m, t.d);
      b.innerHTML = '<span class="ps-tag">今日一詩</span><span class="ps-line">' + esc(p.lines[0]) + '</span><span class="ps-title">〈' + esc(p.title) + "〉</span>";
      b.hidden = false;
    });
  }
  function poemMove(n) {
    var t = new Date(poem.y, poem.m - 1, poem.d + n);
    if (t.getFullYear() < 1901 || t.getFullYear() > 2099) return;
    poem = { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate(), pick: null }; renderPoem();
  }
  function renderPoem() {
    if (!poem.y) Object.assign(poem, todayYmd());
    withShi(function () {
      var box = $("#poem-body");
      if (!window.Shi) { box.innerHTML = '<p class="error">詩集載入失敗，請檢查網路後重新開啟。</p>'; return; }
      var p = poem.pick || window.Shi.forDate(poem.y, poem.m, poem.d), t = todayYmd(), isToday = poem.y === t.y && poem.m === t.m && poem.d === t.d;
      var wk = "日一二三四五六"[new Date(poem.y, poem.m - 1, poem.d).getDay()];
      var when = poem.pick ? "選讀" : (isToday ? "今天・" : "") + poem.y + " 年 " + poem.m + " 月 " + poem.d + " 日（" + wk + "）" + (p.occasion ? "・" + p.occasion : "");
      box.innerHTML = '<p class="muted poem-when">' + esc(when) + '</p><article class="poem"><h3>' + esc(p.title) + '</h3><p class="poem-by">〔宋〕邵雍</p><p class="poem-text">' +
        p.lines.map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + "</p></article>" +
        '<h4>白話</h4><p>' + esc(p.bai) + '</p><p class="muted">出處：《伊川擊壤集》卷' + cnNum(p.juan) + "（書頁 " + p.page + "）。原文以維基文庫本為主，逐字對校學林出版社《康節說易全書》本；白話為本程式撰寫。</p>" +
        '<div class="row"><button type="button" id="poem-share">分享／存成圖片</button><button type="button" id="poem-copy">複製這首詩</button></div>';
      $("#poem-share").addEventListener("click", function () { openShare({ title: p.title, sub: "〔宋〕邵雍", verse: p.lines, from: "《伊川擊壤集》" }); });
      $("#poem-copy").addEventListener("click", function () { copyText("〈" + p.title + "〉〔宋〕邵雍\n" + p.lines.join("\n") + "\n\n白話：" + p.bai + "\n（《伊川擊壤集》卷" + cnNum(p.juan) + "）"); });
      if ($("#poem-list").open) poemItems();
    });
  }
  function copyText(t) {
    function old() {
      var x = document.createElement("textarea"); x.value = t; x.setAttribute("readonly", ""); x.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(x);
      x.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) { /* 忽略 */ } x.remove(); toast(ok ? "已複製" : "無法複製，請長按文字自行選取");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast("已複製"); }, old); else old();
  }
  function cnNum(n) { var s = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"]; return n <= 10 ? (n === 10 ? "十" : s[n]) : n < 20 ? "十" + s[n - 10] : n % 10 ? s[Math.floor(n / 10)] + "十" + s[n % 10] : s[n / 10] + "十"; }
  function poemItems() {
    withShi(function () {
      if (!window.Shi) return;
      var q = $("#poem-q").value.trim(), r = window.Shi.all().filter(function (p) { return !q || (p.title + p.text + p.bai).indexOf(q) >= 0; });
      $("#poem-count").textContent = q ? "找到 " + r.length + " 首" : "共 " + r.length + " 首";
      $("#poem-items").innerHTML = r.map(function (p) { return '<li><button type="button" data-poem="' + p.id + '"><b>' + esc(p.title) + "</b><span>" + esc(p.lines[0]) + "</span></button></li>"; }).join("");
    });
  }

  // ---------- 皇極經世 ----------
  var hj = { year: 0, yu: -1 };
  function withHj(cb) { lazy("Huangji", "js/huangji.js", function () { lazy("HuangjiData", "js/data-huangji.js", cb); }); }
  function openHj() { if (!hj.year) { hj.year = lunarYearNow(); renderHj(); } }
  function lunarYearNow() { return window.MeihuaCore.lunarInfo(new Date()).year; }
  function cnBig(n) {
    if (n < 100) return cnNum(n);
    var s = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"], u = [[1000, "千"], [100, "百"]], o = "";
    u.forEach(function (x) { var d = Math.floor(n / x[0]); if (d) { o += s[d] + x[1]; n %= x[0]; } });
    return o + (n ? cnNum(n) : "");
  }
  function hjRange(a, b) { return (a < 0 ? "前 " + -a : a) + "–" + (b < 0 ? "前 " + -b : b); }
  function hjYearBtn(y, html) { return '<li><button type="button" class="hj-y" data-hjy="' + y + '"><b>' + (y < 0 ? "前 " + -y : y) + " " + window.Huangji.ganzhi(y) + "</b><span>" + html + "</span></button></li>"; }
  function renderHj() {
    withHj(function () {
      var box = $("#hj-result"), H = window.Huangji, D = window.HuangjiData;
      if (!H) { box.innerHTML = '<p class="error">載入失敗，請檢查網路後重新開啟。</p>'; return; }
      var y = hj.year, p = H.locate(y), now = lunarYearNow(), ay = H.asYear(p), ad = H.asDay(p), ev = D && D.Y[y], sm = D && D.S[p.shi];
      $$("input[name=hj-era]").forEach(function (r) { r.checked = r.value === (y < 0 ? "bc" : "ad"); });
      $("#hj-year").value = Math.abs(y);
      var h = '<div class="row hj-step"><button type="button" data-hjs="-1">前一年</button><button type="button" data-hjs="1">後一年</button><button type="button" data-hjs="-30">前一世</button><button type="button" data-hjs="30">後一世</button>' + (y === now ? "" : '<button type="button" data-hjs="0">回今年</button>') + "</div>";
      h += '<h3 class="hj-title">' + H.yearName(y) + "・" + p.ganzhi + "年" + (y === now ? "（今年）" : "") + "</h3>";
      h += '<div class="hj-cells"><div><small>會</small><b>' + p.huiBr + "</b><span>第 " + p.hui + " 會，共 12</span></div><div><small>運</small><b>" + p.yunSt + "</b><span>會中第 " + p.yunInHui + " 運，共 30</span></div><div><small>世</small><b>" + p.shiBr + "</b><span>運中第 " + p.shiInYun + " 世，共 12</span></div><div><small>年</small><b>" + p.ganzhi + "</b><span>世中第 " + p.nian + " 年，共 30</span></div></div>";
      h += '<p class="hj-book">經元之甲一・經會之' + p.huiBr + cnBig(p.hui) + "・經運之" + p.yunSt + cnBig(p.yun) + "・經世之" + p.shiBr + cnBig(p.shi) + "</p>";
      h += '<div class="hj-bar" role="img" aria-label="一元十二會，這一年在第 ' + p.hui + ' 會">' + H.HUI.map(function (g, i) { return '<div class="' + (i + 1 === p.hui ? "on" : i + 1 < p.hui ? "past" : "") + '"><i>' + g.sym + "</i><b>" + "子丑寅卯辰巳午未申酉戌亥"[i] + "</b><small>" + g.gua + "</small></div>"; }).join("") + "</div>";
      h += "<h4>白話</h4><ul><li>這一年在<b>" + p.huiBr + "會</b>（" + hjRange(p.huiFrom, p.huiTo) + " 年），配<b>" + p.gua.gua + "卦</b>" + (p.gua.note ? "：" + p.gua.note : "") + "。</li>" +
        "<li>同一運是 " + hjRange(p.yunFrom, p.yunTo) + " 年，同一世是 " + hjRange(p.shiFrom, p.shiTo) + " 年。</li>" +
        "<li>把一元縮成<b>一天</b>，這一年大約是" + (ad.h < 12 ? (ad.h < 6 ? "凌晨" : "上午") : ad.h < 18 ? "下午" : "晚上") + " " + ad.h + ":" + pad2(ad.m) + (p.hui === 7 && ad.h < 12 ? "，還沒到正午" : "") + "。</li>" +
        "<li>把一元縮成<b>一年</b>，這一年大約是農曆" + ay.month + "的第 " + ay.day + " 天、" + ay.hourBr + "時。</li></ul>";
      var inBook = y >= -2357 && y <= 959;
      var body = "";
      if (inBook && D) {
        body += ev ? "<h4>這一年</h4><p class=\"hj-ev\">" + esc(ev) + "</p>" : "<p>書中這一年只列干支，沒有記事。</p>";
        if (sm) body += "<h4>這一世（" + hjRange(p.shiFrom, p.shiTo) + "）大意</h4><p>" + esc(sm) + "</p>" + (D.PG[p.shi] ? '<p class="muted">原文見《皇極經世書（上）》第 ' + D.PG[p.shi] + " 頁起；大意為本程式撰寫。</p>" : "");
        var ys = H.shiYears(p).filter(function (k) { return D.Y[k]; });
        if (ys.length) body += '<details class="hl-src"><summary>這一世的原文（' + ys.length + ' 條）</summary><ul class="hj-list">' + ys.map(function (k) { return hjYearBtn(k, esc(D.Y[k])); }).join("") + "</ul></details>";
      } else body += "<p>書中的紀事從公元前 2357 年（帝堯甲辰）到公元 959 年（後周顯德六年）；這一年不在範圍內，下面是同一個干支的年份，可以對照。</p>";
      if (D) {
        var same = []; for (var k = H.shift(-2357, ((p.n - H.locate(-2357).n) % 60 + 60) % 60); k <= 959; k = H.shift(k, 60)) if (k !== y && D.Y[k]) same.push(k);
        if (same.length) body += '<details class="hl-src"><summary>書中歷次' + p.ganzhi + "年的記事（" + same.length + ' 條）</summary><ul class="hj-list">' + same.map(function (k) { return hjYearBtn(k, esc(D.Y[k])); }).join("") + "</ul></details>";
      } else body += '<p class="error">書中年表載入失敗，請檢查網路。</p>';
      h += lqSect("書中年表", ev ? "這一年有記事" : sm ? "這一世大意" : "同干支年對照", body, true);
      if (D) h += '<div class="hj-yu" id="hj-yu"></div>';
      h += lqSect("關於元會運世", "怎麼算、書中沒說的", "<ul><li>定位以書中年表為準：經世之子二千一百六十一的甲子年，書中標為公元前 2217 年；其餘年份依此推算。</li><li>一年以農曆計；正月初一以前屬於前一年。</li><li>十二會所配的卦是十二消息卦，依書前導讀。開物在寅會（星之己七十六），閉物在戌會（星之戊三百一十五）。</li><li>坊間另有替每一運、每一世、每一年配卦的「值年卦」，各家配法不同，本書沒有列出，所以這裡不提供。</li><li>早期年代（周共和以前）是邵雍依當時史料推定，與今天的考古斷代不同，例如武王伐紂。</li><li>這是古人的歷史哲學，不是科學上的年代學，也不能用來預測某一年會發生什麼事。</li></ul>", false);
      box.innerHTML = h; hjYu(false);
    });
  }
  function hjYu(next) {
    var el = $("#hj-yu"), D = window.HuangjiData; if (!el || !D) return;
    if (hj.yu < 0 || next) { var n; do { n = Math.floor(Math.random() * D.YU.length); } while (n === hj.yu); hj.yu = n; }
    var u = D.YU[hj.yu];
    el.innerHTML = "<h4>觀物一則</h4><blockquote>" + esc(u[1]) + "</blockquote><p>" + esc(u[2]) + '</p><p class="muted">《皇極經世書・觀物' + ({ "外上": "外篇上", "外下": "外篇下", "內": "內篇" })[u[0]] + '》。白話為本程式撰寫。</p><button type="button" id="hj-yunext">換一則</button>';
    $("#hj-yunext").addEventListener("click", function () { hjYu(true); $("#hj-yunext").focus(); });
  }
  function hjGo(y) { if (!window.Huangji || !window.Huangji.locate(y)) return false; hj.year = y; renderHj(); return true; }

  // ---------- 鐵板神數 ----------
  var tb = { list: null, idx: null, res: null, ch: null, age: 0 };
  function withTb(cb) {
    lazy("Tieban", "js/tieban.js", function () { lazy("TiebanData", "js/data-tieban.js", function () {
      if (!window.Tieban || !window.TiebanData) { $("#tb-result").innerHTML = '<p class="error">條文載入失敗，請檢查網路後再試一次。</p>'; return; }
      if (!tb.list) tb.list = window.TiebanData.V.split("\n").map(function (s, i) {
        var m = /^(.*?)(!?)(?:\|(\d+)(?:,(\d+))?)?$/.exec(s);
        return { n: 1001 + i, t: m[1], x: !!m[2], a: m[3] ? (m[4] ? [+m[3], +m[4]] : [+m[3]]) : [] };
      });
      cb();
    }); });
  }
  function tbGet(n) { return window.Tieban.valid(n) ? tb.list[n - 1001] : null; }
  function tbHide() { return $("#tb-hide").checked; }
  function tbAge(v) { return v.a.length ? v.a.join("、") + " 歲" : ""; }
  function tbItem(v, lab) {
    var T = window.Tieban;
    return '<li><button type="button" class="hj-y" data-tb="' + v.n + '"><b>' + (lab ? lab + "　" : "") + v.n + "・" + T.toCode(v.n) + (v.a.length ? "・" + tbAge(v) : "") + "</b><span>" + (v.x && tbHide() ? "（談壽命的條文，已隱藏）" : esc(v.t)) + "</span></button></li>";
  }
  function tbList(items, id, max) {
    var a = items.slice(0, max || 30);
    return '<ul class="hj-list">' + a.map(function (v) { return tbItem(v); }).join("") + "</ul>" + (items.length > a.length ? '<button type="button" data-tbmore="' + id + '" data-tbn="' + a.length + '">再顯示 ' + Math.min(60, items.length - a.length) + " 條（共 " + items.length + " 條）</button>" : "");
  }
  function tbShow(n) {
    var T = window.Tieban, v = tbGet(n), hid = v.x && tbHide();
    tb.res = { n: n };
    $("#tb-result").innerHTML = '<div class="tb-one"><p class="muted">' + T.ji(n) + "集　第 " + n + " 條　密碼 " + T.toCode(n) + "　書頁 " + T.page(n) + "</p>" +
      '<p class="tb-text">' + (hid ? "這一條談壽命或死亡，依設定不顯示。" : esc(v.t)) + "</p>" + (v.a.length ? "<p>旁標歲數：" + tbAge(v) + "（書中用來對照流年）</p>" : "") + "</div>" +
      '<div class="row hj-step"><button type="button" data-tbs="-1"' + (n <= T.MIN ? " disabled" : "") + '>上一條</button><button type="button" data-tbs="1"' + (n >= T.MAX ? " disabled" : "") + '>下一條</button>' + (hid ? "" : '<button type="button" data-tbcopy="' + n + '">複製</button>') + "</div>" +
      "<h4>考刻：加 10、20、30</h4><p class=\"muted\">書中說，查到的條文若與事實不合，就往後加十、二十、三十再對。</p>" +
      '<ul class="hj-list">' + T.steps(n).slice(1).map(function (k) { return tbItem(tbGet(k), "加 " + (k - n)); }).join("") + "</ul>";
  }
  function tbSearch(q) {
    var T = window.Tieban, er = $("#tb-qerr"), s = q.replace(/[\s，。、]/g, ""); er.hidden = true;
    if (!s) return;
    var n = /^\d+$/.test(s) ? +s : T.fromCode(s);
    if (n !== null) { if (T.valid(n)) tbShow(n); else { er.textContent = "編號請輸入 1001 到 13000。"; er.hidden = false; } return; }
    var all = tb.list.filter(function (v) { return v.t.replace(/[，。、；！？]/g, "").indexOf(s) >= 0; }), r = all.filter(function (v) { return !(v.x && tbHide()); }), hid = all.length - r.length;
    tb.res = { items: r, q: q };
    $("#tb-result").innerHTML = "<h4>「" + esc(q.trim()) + "」共 " + r.length + " 條</h4>" + (r.length ? tbList(r, "q") : hid ? "" : "<p>沒有找到。條文是繁體字，可以改用較短的詞，例如「功名」「行舟」。</p>") + (hid ? '<p class="muted">另有 ' + hid + " 條談壽命或死亡，依設定未顯示。</p>" : "");
  }
  function openTb() {
    withTb(function () {
      if (!$("#tb-cat").options.length) {
        var cs = []; window.TiebanData.K.forEach(function (k) { if (cs.indexOf(k[0]) < 0) cs.push(k[0]); });
        $("#tb-cat").innerHTML = cs.map(function (c) { return "<option>" + c + "</option>"; }).join("");
        tbTopics();
      }
      if (!tb.res) { var d = 1001 + Math.floor(Date.now() / 86400000) * 7919 % 12000; while (tbGet(d).x) d = d < 13000 ? d + 1 : 1001; tbShow(d); }
    });
  }
  function tbTopics() {
    var c = $("#tb-cat").value;
    $("#tb-topics").innerHTML = '<p class="muted">題目與編號依書中「坤集」的密碼表。條文列在哪個題目下，以書為準；少數條文與題目看不出關聯，可能是底本代碼有誤。</p>' + window.TiebanData.K.map(function (k, i) { return [k, i]; }).filter(function (x) { return x[0][0] === c; }).map(function (x) {
      var k = x[0]; return '<details class="hl-src" data-tbk="' + x[1] + '"><summary>' + esc(k[2]) + "（" + esc(k[1]) + "，" + k[3].length + " 條）</summary><div></div></details>";
    }).join("");
    $$("#tb-topics details").forEach(function (d) { d.addEventListener("toggle", function () { if (d.open) { var i = +d.getAttribute("data-tbk"), r = tbKitems(i), h = window.TiebanData.K[i][3].length - r.length; d.lastElementChild.innerHTML = tbList(r, "k" + i, 40); if (h) d.insertAdjacentHTML("beforeend", '<p class="muted tb-hid">另有 ' + h + " 條談壽命或死亡，依設定未顯示。</p>"); } }, { once: true }); });
  }
  function tbKitems(i) { return window.TiebanData.K[i][3].map(tbGet).filter(function (v) { return !(v.x && tbHide()); }); }
  function tbAgeItems(a) { return tb.list.filter(function (v) { return v.a.indexOf(a) >= 0 && !(v.x && tbHide()); }); }
  function tbItems(id) { return id === "q" ? tb.res.items : id === "a" ? tbAgeItems(tb.age) : tbKitems(+id.slice(1)); }
  function doTb() {
    var b = birthForm("tb"); if (!b) return;
    withTb(function () { tb.ch = b.ch; tb.note = b.note; tb.age = Math.max(1, lunarYearNow() - window.MeihuaCore.lunarInfo(b.when).year + 1); renderTb(b.note); });
  }
  // 讀生辰表單（河洛理數的排法）；填寫有誤時顯示訊息並傳回 null
  function birthForm(k) {
    var H = window.Heluo, err = $("#" + k + "-err"), m = /^(\d{4})-(\d\d)-(\d\d)$/.exec($("#" + k + "-date").value), n = /^(\d\d):(\d\d)/.exec($("#" + k + "-time").value), sx = $('input[name="' + k + '-sex"]:checked');
    err.hidden = true;
    if (!m || !n || !sx) { err.textContent = "請填出生日期、時間，並選擇性別。"; err.hidden = false; return null; }
    var when = H.wallToDate(+m[1], +m[2], +m[3], +n[1], +n[2]);
    if (when > new Date()) { err.textContent = "出生時間不能晚於現在。"; err.hidden = false; return null; }
    var late = $("#" + k + "-latezi").checked, q = H.parts8(when);
    keepBirth({ d: m[0], t: n[0], s: sx.value, z: late }, $("#" + k + "-remember").checked);
    return { when: when, male: sx.value === "m", p8: q, ch: H.fromDate(when, sx.value === "m", { lateZiNextDay: late }), note: q.hour !== +n[1] ? "出生當時臺灣的鐘面時間比標準時快一小時，已換算為 " + pad2(q.hour) + ":" + pad2(q.minute) + "。" : "" };
  }
  function renderTb(note, stay) {
    var T = window.Tieban, H = window.Heluo, ch = tb.ch, p = ch.pillars;
    function one(lab, x) {
      var g = T.guaNum(x.un, x.ln);
      return "<h4>" + lab + "：" + esc(x.full) + " → " + g.num + "</h4>" + '<p class="muted">上卦 ' + g.lines.slice(3).map(function (l) { return l.gz + l.n; }).join("、") + "，合 " + g.upper + "；下卦 " + g.lines.slice(0, 3).map(function (l) { return l.gz + l.n; }).join("、") + "，合 " + g.lower + "。</p>" +
        '<ul class="hj-list">' + T.steps(g.num).map(function (k, i) { return tbItem(tbGet(k), i ? "加 " + i * 10 : "初刻"); }).join("") + "</ul>";
    }
    function tri(x) { var a = x.lines, f = function (s) { return { "111": "乾", "110": "兌", "101": "離", "100": "震", "011": "巽", "010": "坎", "001": "艮", "000": "坤" }[s.join("")]; }; return { full: x.full, ln: f(a.slice(0, 3)), un: f(a.slice(3)) }; }
    var opts = ""; for (var a = 1; a <= 99; a++) opts += '<option value="' + a + '"' + (a === tb.age ? " selected" : "") + ">" + a + " 歲</option>";
    $("#tb-birth").innerHTML = '<h3 id="tb-title" tabindex="-1">八字：' + ["year", "month", "day", "hour"].map(function (k) { return p[k]; }).join("　") + "</h3>" + (note ? '<p class="muted">' + note + "</p>" : "") +
      '<dl class="ans"><dt>這一頁怎麼看</dt><dd>這本書靠口傳才知道哪一句屬於誰，書上沒有寫。所以下面只是「可能的句子」，不是算出來的結論，好話壞話都不必當真。</dd><dt>想要一個方向</dt><dd>請改看紫微斗數，那裡有整理好的重點。</dd></dl><button type="button" data-go="ziwei">去看紫微斗數</button>' +
      lqSect("由卦得數", "先天卦、後天卦各得一數", "<p>天干地支的數相加得天數 " + ch.tian + "、地數 " + ch.di + "，減去 25、30 後取卦（與河洛理數同法），再把卦的六爻配上干支取數。</p>" + one("先天卦", tri(ch.xiantian)) + one("後天卦", tri(ch.houtian)), true) +
      lqSect("流年條文", "依虛歲找旁標歲數相同的條文", '<label class="field">虛歲<select id="tb-age">' + opts + '</select></label><div id="tb-ages">' + tbAges() + "</div>", false) +
      lqSect("這樣算到哪裡為止", "書中有寫的與沒寫的", "<ul><li>書中寫明的：八字取數成卦、卦爻配數（書中以豫卦得 4542 為例）、密碼換編號、加十分考刻、坤集的題目索引。</li><li>書中沒寫明的：怎麼從本命卦一步步推到父母、妻子、流年等各題的初刻條文。歷來說是師徒口傳，所以這裡不替你選，只列出候選條文。</li><li>六十四卦依此法只得出二十五個不同的數，同數的人很多，不能當成個人專屬的斷語。</li></ul>", false);
    $("#tb-age").addEventListener("change", function (e) { tb.age = +e.target.value; $("#tb-ages").innerHTML = tbAges(); });
    if (stay) return;
    $("#tb-title").focus({ preventScroll: true }); toTop(foldBirth("tb", $("#tb-bform")));
  }
  function tbAges() { var r = tbAgeItems(tb.age); return '<p class="muted">旁標 ' + tb.age + " 歲的條文共 " + r.length + " 條，書中沒有說怎麼從中選出一條，只能逐條對照。</p>" + (r.length ? tbList(r, "a", 12) : ""); }
  function initTabs(ids, cb) {
    ids.forEach(function (id, i) {
      var t = $("#" + id);
      t.addEventListener("click", function () { ids.forEach(function (j) { var o = $("#" + j), on = j === id; o.setAttribute("aria-selected", on); o.tabIndex = on ? 0 : -1; $("#" + o.getAttribute("aria-controls")).hidden = !on; }); if (cb) cb(id); });
      t.addEventListener("keydown", function (e) { var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); var n = $("#" + ids[(i + d + ids.length) % ids.length]); n.click(); n.focus(); } });
    });
  }
  function initTb() {
    initTabs(["tb-t-q", "tb-t-b", "tb-t-k"]);
    $("#tb-form").addEventListener("submit", function (e) { e.preventDefault(); withTb(function () { tbSearch($("#tb-q").value); }); });
    $("#tb-rand").addEventListener("click", function () { withTb(function () { var n; do { n = 1001 + Math.floor(Math.random() * 12000); } while (tbGet(n).x && tbHide()); tbShow(n); }); });
    $("#tb-bform").addEventListener("submit", function (e) { e.preventDefault(); doTb(); });
    $("#tb-remember").addEventListener("change", function (e) { if (!e.target.checked) keepBirth(null); });
    $("#tb-cat").addEventListener("change", tbTopics);
    $("#tb-hide").addEventListener("change", function () { withTb(function () { if (tb.res && tb.res.n) tbShow(tb.res.n); else if (tb.res) tbSearch(tb.res.q); tbTopics(); if (tb.ch) renderTb(tb.note, true); }); });
    $("#view-tieban").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tb],[data-tbs],[data-tbmore],[data-tbcopy]"); if (!b) return;
      if (b.hasAttribute("data-tb")) { $("#tb-t-q").click(); tbShow(+b.getAttribute("data-tb")); $("#tb-result").scrollIntoView({ block: "start" }); }
      else if (b.hasAttribute("data-tbs")) { var s = b.getAttribute("data-tbs"); tbShow(tb.res.n + +s); $('#tb-result [data-tbs="' + s + '"]').focus(); }
      else if (b.hasAttribute("data-tbcopy")) { var v = tbGet(+b.getAttribute("data-tbcopy")); copyText("《鐵板神數》第 " + v.n + " 條：" + v.t); }
      else { var id = b.getAttribute("data-tbmore"), box = b.parentNode; box.innerHTML = (id === "q" ? box.querySelector("h4").outerHTML : id === "a" ? box.querySelector("p").outerHTML : "") + tbList(tbItems(id), id, +b.getAttribute("data-tbn") + 60); }
    });
  }

  // ---------- 邵子神數 ----------
  var sz = { list: null, res: null, b: null, fam: {}, age: 0 };
  var SZ_LUCK = [["順利", [17, 44]], ["不順", [18, 45]], ["先順後不順", [19]], ["先不順後順", [46]]], SZ_LUCKF = [["女命・順利", [47]], ["女命・不順", [48]], ["女命・先順後不順", [49]], ["女命・先不順後順", [50]]];
  function withSz(cb) {
    lazy("Shaozi", "js/shaozi.js", function () { lazy("ShaoziData", "js/data-shaozi.js", function () {
      if (!window.Shaozi || !window.ShaoziData) { $("#sz-result").innerHTML = '<p class="error">條文載入失敗，請檢查網路後再試一次。</p>'; return; }
      if (!sz.list) sz.list = window.ShaoziData.V.split("\n").map(function (s, i) { var m = /^([^!~]*)(!?)(?:~(.*))?$/.exec(s); return { i: i, t: m[1], x: !!m[2], d: m[3] || "" }; });
      cb();
    }); });
  }
  function szHide() { return $("#sz-hide").checked; }
  // 校改前書中所印的字
  function szOrig(v) {
    if (!v.d) return ""; if (v.d.charAt(0) === "=") return v.d.slice(1);
    var a = v.t.split(""); v.d.replace(/(\d+)(\D)/g, function (_, p, c) { a[+p] = c; return ""; }); return a.join("");
  }
  function szItem(i, lab, cls) {
    var v = sz.list[i], f = window.Shaozi.info(i);
    return "<li" + (cls ? ' class="' + cls + '"' : "") + '><button type="button" class="hj-y" data-sz="' + i + '"><b>' + (lab ? esc(lab) + "　" : "") + f.name + "</b><span>" + (v.x && szHide() ? "（談壽命或剋親的條文，已隱藏）" : esc(v.t)) + "</span></button></li>";
  }
  function szUl(a) { return '<ul class="hj-list">' + a.join("") + "</ul>"; }
  function szTopicOf(f) { return window.ShaoziData.K.filter(function (k) { return k[0] === f.shu && f.row >= k[1] && f.row <= k[2]; })[0]; }
  function szMore(items, id, max) {
    var a = items.slice(0, max);
    return szUl(a.map(function (i) { return szItem(i); })) + (items.length > a.length ? '<button type="button" data-szmore="' + id + '" data-szn="' + a.length + '">再顯示 ' + Math.min(48, items.length - a.length) + " 條（共 " + items.length + " 條）</button>" : "");
  }
  function szShow(i) {
    var Z = window.Shaozi, v = sz.list[i], f = Z.info(i), k = szTopicOf(f), hid = v.x && szHide(), same = [];
    for (var c = 0; c < 12; c++) { var n = Z.at(f.shu, f.row, c); if (n !== i) same.push(szItem(n)); }
    sz.res = { i: i };
    $("#sz-result").innerHTML = '<div class="tb-one"><p class="muted">' + f.name + "　書中編號 " + f.book + "　書頁 " + f.page + "</p>" +
      '<p class="tb-text">' + (hid ? "這一條談壽命或剋親，依設定不顯示。" : esc(v.t)) + "</p>" + (v.d && !hid ? '<p class="muted">有校改，書中印作：' + esc(szOrig(v)) + "</p>" : "") + "<p>題目：" + esc(k[4]) + "（第" + cnBig(f.shu) + "數第" + cnBig(f.row) + "列）</p></div>" +
      '<div class="row hj-step"><button type="button" data-szs="-1"' + (i < 1 ? " disabled" : "") + '>上一條</button><button type="button" data-szs="1"' + (i >= Z.TOTAL - 1 ? " disabled" : "") + ">下一條</button>" + (hid ? "" : '<button type="button" data-szcopy="' + i + '">複製</button>') + "</div>" +
      '<details class="hl-src"><summary>同一列的其他十一條</summary><p class="muted">十二集同一位置的條文是一組，查的人從中對出合的一條。</p>' + szUl(same) + "</details>";
  }
  function szSearch(q) {
    var er = $("#sz-qerr"), s = q.replace(/[\s，。、]/g, ""); er.hidden = true;
    if (!s) return;
    var n = window.Shaozi.parse(s);
    if (n >= 0) { szShow(n); return; }
    if (/\d/.test(s)) { er.textContent = "編號是集名加三位數，每一位都是 1 到 8，例如「子111」；也可以輸入書中的四位數，例如「1111」。"; er.hidden = false; return; }
    var all = sz.list.filter(function (v) { return v.t.replace(/[，。]/g, "").indexOf(s) >= 0; }), r = all.filter(function (v) { return !(v.x && szHide()); }).map(function (v) { return v.i; }), hid = all.length - r.length;
    sz.res = { items: r, q: q };
    $("#sz-result").innerHTML = "<h4>「" + esc(q.trim()) + "」共 " + r.length + " 條</h4>" + (r.length ? "<div>" + szMore(r, "q", 24) + "</div>" : hid ? "" : "<p>沒有找到。條文是繁體字，可以改用較短的詞，例如「丹桂」「青雲」。</p>") + (hid ? '<p class="muted">另有 ' + hid + " 條談壽命或剋親，依設定未顯示。</p>" : "");
  }
  function openSz() {
    withSz(function () {
      if (!$("#sz-cat").options.length) {
        var cs = []; window.ShaoziData.K.forEach(function (k) { if (cs.indexOf(k[3]) < 0) cs.push(k[3]); });
        $("#sz-cat").innerHTML = cs.map(function (c) { return "<option>" + c + "</option>"; }).join("");
        szTopics();
      }
      if (!sz.res) { var d = Math.floor(Date.now() / 86400000) * 2657 % 6144; while (sz.list[d].x) d = (d + 1) % 6144; szShow(d); }
    });
  }
  function szKitems(j) {
    var k = window.ShaoziData.K[j], a = [];
    for (var r = k[1]; r <= k[2]; r++) for (var c = 0; c < 12; c++) a.push(window.Shaozi.at(k[0], r, c));
    return a.filter(function (i) { return !(sz.list[i].x && szHide()); });
  }
  function szTopics() {
    var c = $("#sz-cat").value;
    $("#sz-topics").innerHTML = window.ShaoziData.K.map(function (k, j) { return [k, j]; }).filter(function (x) { return x[0][3] === c; }).map(function (x) {
      var k = x[0]; return '<details class="hl-src" data-szk="' + x[1] + '"><summary>' + esc(k[4]) + "（第" + cnBig(k[0]) + "數，" + (k[2] - k[1] + 1) * 12 + " 條）</summary><div></div></details>";
    }).join("");
    $$("#sz-topics details").forEach(function (d) { d.addEventListener("toggle", function () { if (d.open) { var j = +d.getAttribute("data-szk"), k = window.ShaoziData.K[j], r = szKitems(j), h = (k[2] - k[1] + 1) * 12 - r.length; d.lastElementChild.innerHTML = szMore(r, "k" + j, 24); if (h) d.insertAdjacentHTML("beforeend", '<p class="muted">另有 ' + h + " 條談壽命或剋親，依設定未顯示。</p>"); } }, { once: true }); });
  }
  function doSz() {
    var b = birthForm("sz"); if (!b) return;
    withSz(function () {
      var q = b.p8, late = $("#sz-latezi").checked, C = window.MeihuaCore, lu = C.lunarInfo(new Date(Date.UTC(q.year, q.month - 1, q.day + (q.hour === 23 && late ? 1 : 0), 4)));
      sz.b = { b: b, lu: lu }; sz.age = Math.max(1, lunarYearNow() - lu.year + 1); sz.fam = {}; renderSz();
    });
  }
  // 某題中由鑰匙（時、月、日、年支）定出的條文
  function szByKey(key, col, male) {
    var Z = window.Shaozi, out = [];
    window.ShaoziData.K.forEach(function (k) {
      if (k[5] !== key || (k[6] === "f" && male) || (k[6] === "m" && !male)) return;
      for (var r = k[1]; r <= k[2]; r++) out.push(szItem(Z.at(k[0], r, col), k[4]));
    });
    return out;
  }
  function renderSz(stay) {
    var Z = window.Shaozi, x = sz.b, b = x.b, lu = x.lu, p = b.ch.pillars, male = b.male, br = function (gz) { return Z.B.indexOf(gz[1]); }, hb = br(p.hour), ke = Z.keOf(b.p8.hour, b.p8.minute), KN = "一二三四五六七八";
    var dc = Z.dayCell(lu.month, lu.day, lu.isLeap), dh = Z.dayHour(p.day[0], hb), lk = Z.luck(b.when, male, p), y = Math.floor(lk.start), mo = Math.floor((lk.start - y) * 12);
    var now = (Date.now() - b.when) / 31556952000, keys = Z.keCells(hb, male).map(function (c) { var i = Z.at(c[0], c[1], c[2]), m = Z.keIn(sz.list[i].t); return szItem(i, m === ke ? "約合你的出生分鐘" : "", m === ke ? "sz-hit" : ""); });
    var lunar = lu.ganzhi + "年" + (lu.isLeap ? "閏" : "") + (lu.month === 1 ? "正" : cnNum(lu.month)) + "月" + (lu.day <= 10 ? "初" : "") + cnNum(lu.day);
    $("#sz-birth").innerHTML = '<h3 id="sz-title" tabindex="-1">八字：' + ["year", "month", "day", "hour"].map(function (k) { return p[k]; }).join("　") + '</h3><p class="muted">農曆' + lunar + "，" + p.hour[1] + "時約第" + KN[ke - 1] + "刻。" + (b.note || "") + "</p>" +
      '<dl class="ans"><dt>這一頁怎麼看</dt><dd>這本書沒有給一個總結論，只把每種可能都寫成詩，讓人去對。所以下面會有互相矛盾的句子，這是正常的，不要全部當成在說你。</dd>' +
      (function () { var g = lk.list.filter(function (g) { return now >= g.from && now < g.from + 10; })[0]; return g ? "<dt>現在走到</dt><dd>" + g.gz + "大運（約 " + Math.floor(g.from) + "–" + (Math.floor(g.from) + 9) + " 足歲）。書中好壞兩種說法都有。</dd>" : ""; })() +
      "<dt>想要一個方向</dt><dd>請改看紫微斗數，那裡有整理好的重點。</dd></dl>" + '<button type="button" data-go="ziwei">去看紫微斗數</button>' +
      lqSect("生日", "書中把一年的每一天（含閏月）都寫成一條", "<p>這一條只是把你填的農曆生日寫成詩句，用來示範書中怎麼查，不是推算出來的。</p>" + szUl([szItem(Z.at(dc.n, dc.row, dc.col), "農曆" + lunar)]), true) +
      lqSect("時刻", p.hour[1] + "時的" + keys.length + "條，用來「考刻」", "<p>同一個時辰再分成幾刻，每刻一條，寫明家人的五行與人數。古人拿已知的家庭情況來對，哪一條合，就定為哪一刻。一刻十五分鐘；標示的一條是依你填的分鐘換算，只供參考。</p>" + szUl(keys), false) +
      lqSect("時辰、生月、生日、生年", "由地支直接定出的條文", "<p>一個時辰有十幾條，說的是十幾種不同的人：有出家的，也有當武將的，彼此矛盾。書中沒有寫哪一條才算數，請不要把每一條都當成在說你。</p><h4>日干配時辰（" + p.day[0] + "日" + p.hour + "）</h4>" + szUl([szItem(Z.at(dh[0], dh[1], dh[2]), "功名")]) + "<h4>時辰（" + p.hour[1] + "時）</h4>" + szUl(szByKey("h", hb, male)) + "<h4>生月（" + p.month[1] + "月，以節氣分月）</h4>" + szUl(szByKey("m", br(p.month), male)) + "<h4>生日、生年地支（" + p.day[1] + "日、" + p.year[1] + "年）</h4>" + szUl(szByKey("d", br(p.day), male).concat(szByKey("y", br(p.year), male))), false) +
      lqSect("大運", (lk.forward ? "順" : "逆") + "排，約 " + y + " 歲" + (mo ? " " + mo + " 個月" : "") + "起運", '<p>書中每一步運都有「順利、不順、先順後不順、先不順後順」幾種條文，卻沒有寫怎麼選。這裡全部列出，請當作古人對好運壞運的描寫來讀，不要當成預告。起運歲數用一般八字的算法（三天折一年），書中沒有另寫。</p>' +
        lk.list.map(function (g) { var a = Math.floor(g.from), on = now >= g.from && now < g.from + 10; return '<details class="hl-src"' + (on ? " open" : "") + "><summary>" + g.gz + "運　約 " + a + "–" + (a + 9) + " 足歲" + (on ? "（現在）" : "") + "</summary>" + szUl((male ? SZ_LUCK : SZ_LUCK.concat(SZ_LUCKF)).reduce(function (o, s) { return o.concat(s[1].map(function (n) { return szItem(Z.gzAt(n, g.gz), s[0]); })); }, [])) + "</details>"; }).join(""), false) +
      lqSect("流年", "十三到八十四歲，每兩歲一格", '<label class="field">虛歲<select id="sz-age">' + szAgeOpts() + '</select></label><div id="sz-ages">' + szAges() + "</div>", false) +
      lqSect("家人生肖（選填）", "填了才查得到的條文", "<p>書中關於父母、配偶的條文，要先知道對方的生肖才能對出位置。所以條文「說中」生肖並不稀奇，是你先告訴它的。這裡填的不會儲存。</p>" + '<div class="row">' + [["fa", "父親"], ["mo", "母親"], ["sp", male ? "妻子" : "丈夫"]].map(function (f) { return '<label class="field">' + f[1] + '<select data-szf="' + f[0] + '"><option value="">未填</option>' + Z.ANIMAL.split("").map(function (a, i) { return '<option value="' + i + '"' + (sz.fam[f[0]] === i ? " selected" : "") + ">" + a + "</option>"; }).join("") + "</select></label>"; }).join("") + '</div><div id="sz-fam" aria-live="polite">' + szFam() + "</div>", false) +
      lqSect("這樣算到哪裡為止", "書中有寫的與沒寫的", "<ul><li>書中寫明的：坤集「邵氏易學神數鑰匙」的六十四張表，每張表用什麼查，由表的題目與條文自己的字句可以逐列對出。例如生日表七百二十格，條文自己寫的日期都與位置相合。</li><li>書中沒寫明的：同一格有好幾種可能（運好或運壞、父母存或亡）時，該選哪一條。歷來靠「考刻」與口傳，這裡不替你選。</li><li>印本錯字很多，本程式依文意和表格位置校改了 " + sz.list.filter(function (v) { return v.d; }).length + " 條，改過的都附上書中原印的字；仍可能有沒改到或改錯的。</li></ul>", false);
    $("#sz-age").addEventListener("change", function (e) { sz.age = +e.target.value; $("#sz-ages").innerHTML = szAges(); });
    $$("#sz-birth [data-szf]").forEach(function (s) { s.addEventListener("change", function () { sz.fam[s.getAttribute("data-szf")] = s.value === "" ? undefined : +s.value; $("#sz-fam").innerHTML = szFam(); }); });
    if (stay) return;
    $("#sz-title").focus({ preventScroll: true }); toTop(foldBirth("sz", $("#sz-bform")));
  }
  function szAgeOpts() { var o = "", a = Math.min(84, Math.max(13, sz.age)); sz.age = a; for (var i = 13; i <= 84; i++) o += '<option value="' + i + '"' + (i === a ? " selected" : "") + ">" + i + " 歲</option>"; return o; }
  function szAges() { var Z = window.Shaozi, c = Z.ageCell(sz.age); return szUl([szItem(Z.at(17, c[0], c[1]), "順利"), szItem(Z.at(18, c[0], c[1]), "不順")]) + '<p class="muted">同一歲數有好壞兩條，書中沒有寫怎麼選。</p>'; }
  function szFam() {
    var Z = window.Shaozi, f = sz.fam, h = "", male = sz.b.b.male, r;
    if (f.fa !== undefined && f.mo !== undefined) {
      var hi = f.mo > 5 ? 1 : 0, row = f.mo % 6 + 1, one = function (n, l) { return szItem(Z.at(n + hi, row, f.fa), l); };
      h += "<h4>父屬" + Z.ANIMAL[f.fa] + "、母屬" + Z.ANIMAL[f.mo] + "</h4>" + szUl([one(3, "父母生肖"), one(35, "父母生肖（另一組）")].concat(szHide() ? [] : [one(6, "父在、母先亡"), one(8, "母在、父先亡"), one(10, "父母俱亡")]));
    } else if (f.fa !== undefined || f.mo !== undefined) h += '<p class="muted">父母兩人的生肖都填，才能查到條文。</p>';
    if (f.sp !== undefined) {
      var L = [];
      if (male) { for (r = 2; r <= 8; r++) L.push(szItem(Z.at(5, r, f.sp), "第" + "二三四五六七八"[r - 2] + "刻")); h += "<h4>妻屬" + Z.ANIMAL[f.sp] + "：依時刻</h4>" + szUl(L); L = []; for (r = 1; r <= 8; r++) L.push(szItem(Z.at(14, r, f.sp), "子" + "一二三四五六七八"[r - 1] + "人")); h += "<h4>妻屬" + Z.ANIMAL[f.sp] + "：依子數</h4>" + szUl(L); }
      else { for (r = 1; r <= 7; r++) L.push(szItem(Z.at(22, r, f.sp), "第" + "二三四五六七八"[r - 1] + "刻")); h += "<h4>夫屬" + Z.ANIMAL[f.sp] + "：依時刻</h4>" + szUl(L); }
    }
    return h;
  }
  function initSz() {
    initTabs(["sz-t-q", "sz-t-b", "sz-t-k"]);
    $("#sz-form").addEventListener("submit", function (e) { e.preventDefault(); withSz(function () { szSearch($("#sz-q").value); }); });
    $("#sz-rand").addEventListener("click", function () { withSz(function () { var n; do { n = Math.floor(Math.random() * 6144); } while (sz.list[n].x && szHide()); szShow(n); }); });
    $("#sz-bform").addEventListener("submit", function (e) { e.preventDefault(); doSz(); });
    $("#sz-remember").addEventListener("change", function (e) { if (!e.target.checked) keepBirth(null); });
    $("#sz-cat").addEventListener("change", szTopics);
    $("#sz-hide").addEventListener("change", function () { withSz(function () { if (sz.res && sz.res.i !== undefined) szShow(sz.res.i); else if (sz.res) szSearch(sz.res.q); szTopics(); if (sz.b) { var o = $$("#sz-birth details").map(function (d) { return d.open; }); renderSz(true); $$("#sz-birth details").forEach(function (d, i) { d.open = !!o[i]; }); } }); });
    $("#view-shaozi").addEventListener("click", function (e) {
      var b = e.target.closest("[data-sz],[data-szs],[data-szmore],[data-szcopy]"); if (!b) return;
      if (b.hasAttribute("data-sz")) { $("#sz-t-q").click(); szShow(+b.getAttribute("data-sz")); $("#sz-result").scrollIntoView({ block: "start" }); }
      else if (b.hasAttribute("data-szs")) { var s = b.getAttribute("data-szs"); szShow(sz.res.i + +s); var f = $('#sz-result [data-szs="' + s + '"]'); if (f && !f.disabled) f.focus(); }
      else if (b.hasAttribute("data-szcopy")) { var i = +b.getAttribute("data-szcopy"); copyText("《邵子神數》" + window.Shaozi.info(i).name + "：" + sz.list[i].t); }
      else { var id = b.getAttribute("data-szmore"); b.parentNode.innerHTML = szMore(id === "q" ? sz.res.items : szKitems(+id.slice(1)), id, +b.getAttribute("data-szn") + 48); }
    });
  }

  // ---------- 事件綁定 ----------
  // ---------- 分頁（一次只顯示一頁；用網址 # 記錄，瀏覽器的返回鍵可用）----------
  var refreshVersion = null;   // 由 initPwa 設定：重新讀取「目前版本」
  var VIEWS = ["home", "history", "xiang", "lingqi", "heluo", "ziwei", "poem", "huangji", "tieban", "shaozi", "more", "prefs", "account"];
  var currentView = "home";
  // 子頁屬於哪個主分頁（底部選單要亮起哪一個）
  var TAB_OF = { xiang: "more", lingqi: "more", heluo: "more", ziwei: "more", poem: "more", huangji: "more", tieban: "more", shaozi: "more", account: "prefs" };
  var VIEW_TITLES = { home: "梅花易數排盤", history: "歷史紀錄・梅花易數排盤", xiang: "類象查詢・梅花易數排盤", lingqi: "靈棋經占・梅花易數排盤", heluo: "河洛理數・梅花易數排盤", ziwei: "紫微斗數・梅花易數排盤", poem: "每日一詩・梅花易數排盤", huangji: "皇極經世・梅花易數排盤", tieban: "鐵板神數・梅花易數排盤", shaozi: "邵子神數・梅花易數排盤", more: "術數・梅花易數排盤", prefs: "設定・梅花易數排盤", account: "帳號・梅花易數排盤" };
  function routeFromHash() {
    var m = /^#\/(history|xiang|lingqi|heluo|ziwei|poem|huangji|tieban|shaozi|more|prefs|account)$/.exec(location.hash);
    if (m) return m[1];
    if (location.hash === "" || location.hash === "#/") return "home";
    return null;   // 未知 hash（跳到內容連結 #main、Supabase 登入回傳等）：不改變目前頁面
  }
  function showView(name, initial) {
    currentView = name;
    document.title = VIEW_TITLES[name] || VIEW_TITLES.home;
    document.body.setAttribute("data-view", name);
    VIEWS.forEach(function (v) { var el = $("#view-" + v); if (el) el.hidden = v !== name; });
    var tab = TAB_OF[name] || name;
    $$(".topnav button[data-view]").forEach(function (b) {
      if (b.getAttribute("data-view") === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (name === "history") renderHistory();
    if (name === "xiang") renderXiang();
    if (name === "account") renderAccount();
    if (name === "poem") renderPoem();
    if (name === "huangji") openHj();
    if (name === "tieban") openTb();
    if (name === "shaozi") openSz();
    if (name === "home") { poemStrip(); askBack(); }
    if (name === "prefs" && refreshVersion) refreshVersion();
    if (!initial) {
      // behavior:"instant" 會中斷進行中的平滑捲動（例如剛起卦完正在捲向結果時切頁）
      try { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); } catch (e) { try { window.scrollTo(0, 0); } catch (e2) { /* 忽略 */ } }
      // 把焦點移到新頁的標題，讓鍵盤與螢幕閱讀器使用者知道已換頁
      var hd = $("#view-" + name + " h2");
      if (hd) { hd.setAttribute("tabindex", "-1"); try { hd.focus({ preventScroll: true }); } catch (e3) { /* 忽略 */ } }
    }
  }
  function navigate(name) {
    showView(name);
    var h = name === "home" ? "#/" : "#/" + name;
    if (location.hash !== h) { try { location.hash = h; } catch (e) { /* 忽略 */ } }
  }
  window.addEventListener("hashchange", function () {
    var v = routeFromHash();
    if (v && v !== currentView) showView(v);
  });
  // 離開頁面（切到別的 App、關閉）時，立即提交尚未真正執行的刪除
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") commitPending(); });

  // 固定導覽列的實際高度（按鈕換行時會變）寫進 CSS 變數，供 scroll-padding-top 使用
  function syncNavH() {
    var n = $(".topnav"); if (!n) return;
    document.documentElement.style.setProperty("--nav-h", n.offsetHeight + "px");
  }

  function init() {
    applyTheme();
    $("#pref-theme").addEventListener("change", function (e) { setTheme(e.target.value, true); });
    syncNavH();
    window.addEventListener("resize", syncNavH);
    window.addEventListener("orientationchange", syncNavH);
    if (window.ResizeObserver) { try { new ResizeObserver(syncNavH).observe($(".topnav")); } catch (e) { /* 忽略 */ } }
    renderTabs(); renderForm(); renderYingFields();

    $("#method-tabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-m]"); if (!b) return;
      selectMethod(b.getAttribute("data-m"), false);
    });
    tabKeys($("#method-tabs"), function (b) { selectMethod(b.getAttribute("data-m"), true); });
    initCat(); initShare(); askBack();
    $("#ask-back").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-skip")) { patchRecord(b.getAttribute("data-skip"), { outcome: { r: "skip", note: "", ts: new Date().toISOString() } }); askBack(); return; }
      openOut = b.getAttribute("data-back"); navigate("history");
    });
    $("#method-form").addEventListener("input", function () { if (invalidEls.length) showError(""); });   // 開始修正就清除錯誤標示
    // 依據區塊的展開／收合狀態會被記住（toggle 事件不冒泡，所以用捕獲階段）
    $("#result").addEventListener("toggle", function (e) {
      var d = e.target; if (!d || !d.classList || !d.hasAttribute("data-key")) return;
      prefs.open[d.getAttribute("data-key")] = d.open; savePrefs();
    }, true);
    $("#btn-cast").addEventListener("click", doCast);
    $("#method-form").addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "radio") doCast(); });

    initTb();
    initSz();
    // 皇極經世
    $("#hj-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = parseInt($("#hj-year").value, 10), bc = $("input[name=hj-era][value=bc]").checked, er = $("#hj-err");
      withHj(function () {
        var ok = v > 0 && hjGo(bc ? -v : v);
        er.hidden = ok; if (!ok) er.textContent = "請輸入公元前 67017 年到公元 62583 年之間的年份（沒有公元 0 年）。";
      });
    });
    $("#hj-result").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-hjs],button[data-hjy]"); if (!b) return;
      $("#hj-err").hidden = true;
      if (b.hasAttribute("data-hjy")) { hjGo(+b.getAttribute("data-hjy")); $("#hj-result").scrollIntoView({ block: "start" }); return; }
      var s = +b.getAttribute("data-hjs"); hjGo(s ? window.Huangji.shift(hj.year, s) : lunarYearNow());
      var f = $('#hj-result [data-hjs="' + s + '"]'); if (f) f.focus();
    });

    // 每日一詩
    $("#poem-prev").addEventListener("click", function () { poemMove(-1); });
    $("#poem-next").addEventListener("click", function () { poemMove(1); });
    $("#poem-today").addEventListener("click", function () { Object.assign(poem, todayYmd(), { pick: null }); renderPoem(); });
    $("#poem-rand").addEventListener("click", function () {
      withShi(function () { if (!window.Shi) return; var a = window.Shi.all(), o = poem.pick; do { poem.pick = a[Math.floor(Math.random() * a.length)]; } while (o && o.id === poem.pick.id); renderPoem(); });
    });
    $("#poem-list").addEventListener("toggle", function (e) { if (e.target.open) poemItems(); });
    $("#poem-q").addEventListener("input", poemItems);
    $("#poem-items").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-poem]"); if (!b) return;
      poem.pick = window.Shi.byId(b.getAttribute("data-poem")); renderPoem();
      $("#view-poem h2").scrollIntoView({ block: "start" });
    });
    $("#btn-more").addEventListener("click", function () { navigate("more"); });

    // 設定頁
    $("#prefs-checks").innerHTML = SHOW_ITEMS.map(function (it) {
      return '<label><input type="checkbox" data-show="' + it[0] + '"' + (prefs.show[it[0]] ? " checked" : "") + "> " + it[1] + "</label>";
    }).join("");
    function paintMode() { $$('input[name="pref-mode"]').forEach(function (x) { x.checked = x.value === prefs.mode; }); $("#prefs-items").hidden = prefs.mode === "simple"; }
    paintMode();
    $$('input[name="pref-mode"]').forEach(function (x) { x.addEventListener("change", function () { prefs.mode = x.value; savePrefs(); paintMode(); if (last) renderResult(last, { noScroll: true }); if (zw.ch) { zwDraw(); zwGe(); } }); });
    $("#pref-poem").checked = !!prefs.show.poem;
    $("#pref-poem").addEventListener("change", function (e) { prefs.show.poem = e.target.checked; savePrefs(); poemStrip(); });
    $("#pref-monthMode").value = prefs.monthMode;
    $("#pref-autosave").checked = !!prefs.autosave;
    $("#btn-prefs").addEventListener("click", function () { navigate("prefs"); });
    $("#btn-home").addEventListener("click", function () { if (currentView === "home" && $("#cast-card").hidden) openForm($("#cast-card")); else navigate("home"); });   // 已在起卦頁時再按一次：回到提問
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-go]"); if (b) navigate(b.getAttribute("data-go")); });
    $("#prefs-checks").addEventListener("change", function (e) {
      var k = e.target.getAttribute("data-show"); if (!k) return;
      prefs.show[k] = e.target.checked; savePrefs(); if (last) renderResult(last, { noScroll: true }); if (zw.ch) { zwDraw(); zwGe(); }
    });
    $("#pref-monthMode").addEventListener("change", function (e) {
      prefs.monthMode = e.target.value; savePrefs();
      if (method === "time") bindTimeForm();
      if (last) { last = Object.assign(C.cast(last.divination, last.when, prefs.monthMode, last.yingInputs), { record_question: last.record_question, record_category: last.record_category, record_id: last.record_id, record_plain: last.record_plain }); renderResult(last, { noScroll: true }); }
    });
    $("#pref-autosave").addEventListener("change", function (e) { prefs.autosave = e.target.checked; savePrefs(); });

    // 類象查詢
    $("#xiang-q").addEventListener("input", renderXiang);
    $("#xiang-tabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-x]"); if (!b) return;
      xiangSel = +b.getAttribute("data-x"); $("#xiang-q").value = ""; renderXiang();
    });
    tabKeys($("#xiang-tabs"), function (b) {
      xiangSel = +b.getAttribute("data-x"); $("#xiang-q").value = ""; renderXiang();
      var el = $('#xiang-tabs [data-x="' + xiangSel + '"]'); if (el) el.focus();
    });

    // 歷史
    $("#btn-history").addEventListener("click", function () { navigate("history"); });
    initLq();
    initHl();
    initZw();
    $("#history-list").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var o = b.getAttribute("data-open"), d = b.getAttribute("data-del");
      if (o) { var rec = historyCache.filter(function (r) { return r.id === o; })[0]; if (rec) openRecord(rec); }
      var os = b.getAttribute("data-osave"), oc = b.getAttribute("data-oclear"), box = b.closest("[data-out]");
      if (os) {
        var pick = $("input[type=radio]:checked", box); if (!pick) { toast("先選一個：差不多、一部分像，或不一樣。", null, null, 3000); return; }
        patchRecord(os, { outcome: { r: pick.value, note: $("input[type=text]", box).value.trim(), ts: new Date().toISOString() } }).then(function () { paintHistory(); toast("已記下", null, null, 2000); }, function (err) { toast("沒有存成功：" + (err.message || err)); });
      }
      if (oc) patchRecord(oc, { outcome: null }).then(paintHistory);
      if (d) { var rec2 = historyCache.filter(function (r) { return r.id === d; })[0]; if (rec2) softDelete(rec2); }
    });
    $("#hist-export").addEventListener("click", function () {
      giveFile("meihua-backup-" + ymd() + ".json", "application/json", window.MeihuaBackup.pack(historyCache)).then(function (ok) { if (!ok) return; prefs.backupAt = ymd(); savePrefs(); backupNote(); toast("備份檔已產生，請確認有存好。", null, null, 3500); });
    });
    $("#hist-text").addEventListener("click", function () { giveFile("meihua-" + ymd() + ".txt", "text/plain", "\ufeff" + window.MeihuaBackup.text(historyCache, function (d) { return fmtWhen(d).replace("（臺北）", ""); })); });
    $("#hist-import").addEventListener("click", function () { $("#hist-file").click(); });
    $("#hist-file").addEventListener("change", function (e) {
      var f = e.target.files[0]; e.target.value = ""; if (!f) return;
      if (f.size > 8e6) { toast("這個檔案太大，不像是備份檔。"); return; }
      f.text().then(function (t) {
        var u = window.MeihuaBackup.unpack(t), m = window.MeihuaBackup.merge(loadLocalHistory(), u.list), cut = Math.max(0, m.list.length - 500);
        saveLocalHistory(m.list); renderHistory();
        toast("已還原 " + m.added + " 筆" + (u.list.length > m.added ? "，" + (u.list.length - m.added) + " 筆本來就有" : "") + (u.bad ? "，" + u.bad + " 筆格式不對，略過" : "") + (cut ? "。最多保留 500 筆，較舊的 " + cut + " 筆沒有留下" : "") + "。", null, null, 6000);
      }).catch(function () { toast("讀不出來，這不是本程式的備份檔。原有的紀錄沒有變動。", null, null, 5000); });
    });
    $("#hist-clear").addEventListener("click", function () {
      if (window.confirm("確定要刪掉這台裝置上的全部紀錄嗎？刪掉就找不回來，建議先備份。")) { saveLocalHistory([]); renderHistory(); toast("已清空本機紀錄", null, null, 2500); }
    });
    $("#hist-upload").addEventListener("click", function () {
      var local = loadLocalHistory(); if (!local.length || !cloud.client) return;
      cloud.client.from("divination_logs").insert(local.map(function (r) { return { question: r.question, method: r.method, record: r }; }))
        .then(function (r) { if (r.error) { toast("上傳失敗：" + r.error.message + "（本機紀錄仍保留）", null, null, 6000); return; } saveLocalHistory([]); renderHistory(); toast("已上傳到雲端", null, null, 2500); });
    });

    // 帳號
    $("#btn-account").addEventListener("click", function () { navigate("account"); });
    loadSupabase();
  }

  // ---------- PWA：離線快取與安裝 ----------
  function initPwa() {
    var swOk = "serviceWorker" in navigator && /^https?:$/.test(location.protocol);
    var reg = null, updateRequested = false, reloading = false;

    // 目前版本（取自快取名稱 meihua-vN，方便確認有沒有更新成功）
    function showVersion() {
      var el = $("#app-version"); if (!el) return;
      if (!window.caches) { el.textContent = "未知（此瀏覽器不支援快取）"; return; }
      caches.keys().then(function (ks) {
        var v = ks.filter(function (k) { return /^meihua-v\d+$/.test(k); }).sort(function (a, b) { return +a.slice(8) - +b.slice(8); }).pop();
        el.textContent = v ? "v" + v.slice(8) : "尚未快取（首次載入中）";
      }).catch(function () { el.textContent = "未知"; });
    }

    // 偵測到新版：顯示橫幅。按「立即更新」→ 通知新版接手 → 收到 controllerchange 後重新載入一次。
    // 以彈窗（原生 <dialog>）提示：使用者按「立即更新」才會重新載入。
    // 按「稍後再說」、Esc 或點窗外都視為稍後；同一次開啟 App 期間不再自動彈出（下次開啟或手動檢查會再提醒）。
    var dismissed = false;
    function showUpdate(worker, manual) {
      if (dismissed && !manual) return;
      var d = $("#update-dialog");
      var warn = (last && !prefs.autosave) ? "目前的結果尚未存入歷史紀錄，更新後會消失。" : "";
      $("#update-msg").textContent = "更新會重新載入畫面，只要幾秒鐘。" + warn;
      var now = $("#update-now"); now.disabled = false; now.textContent = "立即更新";
      var doUpdate = function () {
        updateRequested = true; now.disabled = true; now.textContent = "更新中…";
        try { worker.postMessage({ type: "SKIP_WAITING" }); } catch (e) { /* 忽略 */ }
        setTimeout(function () { if (!reloading) { reloading = true; location.reload(); } }, 4000);   // 保險：4 秒後仍未切換就直接重載
      };
      now.onclick = doUpdate;
      var later = function () { dismissed = true; if (d.open) d.close(); };
      $("#update-later").onclick = later;
      d.oncancel = function () { dismissed = true; };                                   // Esc
      d.onclick = function (e) { if (e.target === d) later(); };                        // 點窗外
      if (typeof d.showModal === "function") { if (!d.open) d.showModal(); }
      else if (window.confirm("有新版本可以使用。要現在更新嗎？（會重新載入畫面）")) doUpdate(); else dismissed = true;   // 不支援 dialog 的舊瀏覽器
    }
    function checkForUpdate(manual) {
      if (!reg) { if (manual) $("#check-update-msg").textContent = "目前無法檢查（離線、或尚未啟用離線功能）。"; return; }
      if (manual) $("#check-update-msg").textContent = "檢查中…";
      reg.update().then(function () {
        if (reg.waiting && navigator.serviceWorker.controller) { showUpdate(reg.waiting, manual); if (manual) $("#check-update-msg").textContent = "有新版本，請在彈出的視窗按「立即更新」。"; }
        else if (manual) $("#check-update-msg").textContent = "已是最新版本。";
      }).catch(function () { if (manual) $("#check-update-msg").textContent = "檢查失敗（可能離線），稍後再試。"; });
    }

    if (swOk) {
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!updateRequested || reloading) return;     // 首次安裝的接管不重載
        reloading = true; location.reload();
      });
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").then(function (r) {
          reg = r;
          if (r.waiting && navigator.serviceWorker.controller) showUpdate(r.waiting);   // 上次已下載好、尚未啟用的新版
          r.addEventListener("updatefound", function () {
            var nw = r.installing; if (!nw) return;
            nw.addEventListener("statechange", function () {
              if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdate(nw);   // 首次安裝時沒有 controller，不會誤報
            });
          });
          showVersion();
        }).catch(function (e) { console.warn("Service Worker 註冊失敗", e); });
      });
      // 回到前景（切回 App）與每 30 分鐘檢查一次
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") checkForUpdate(false); });
      setInterval(function () { checkForUpdate(false); }, 30 * 60 * 1000);
    }
    $("#check-update").addEventListener("click", function () { checkForUpdate(true); });
    refreshVersion = showVersion;
    showVersion();
    var deferred = null;
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault(); deferred = e; $("#btn-install").hidden = false;
    });
    $("#btn-install").addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; $("#btn-install").hidden = true; });
    });
    window.addEventListener("appinstalled", function () { $("#btn-install").hidden = true; });
  }

  init();
  showView(routeFromHash() || "home", true);
  initPwa();
})();
