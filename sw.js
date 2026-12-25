/* 離線快取（Service Worker）
 * 策略：安裝時預先快取所有程式檔；之後
 *  - 頁面導覽與其他同源檔案：快取優先（開啟即時、離線可用；快取沒有才走網路）
 *  - 跨網域（例如 Supabase）：不攔截，一律走網路
 * 更新程式後，把 VERSION 改一個新值，舊快取會在啟用時清掉。
 * 更新流程：新版安裝後「先等待」，頁面會顯示「有新版本」橫幅；使用者按「立即更新」時，
 * 頁面傳來 SKIP_WAITING 訊息，新版才接手並重新載入（不會在使用中途悄悄換掉畫面）。
 */
var VERSION = "meihua-v31";
var ASSETS = [
  "./", "index.html", "manifest.webmanifest", "css/style.css", "fonts/serif-a.woff2", "fonts/serif-b.woff2",
  "js/config.js", "js/data-zhouyi.js", "js/data-meihua.js", "js/data-guaying.js", "js/data-baihua.js", "js/data-zi.js", "js/data-zi-extra.js", "js/core.js", "js/topics.js", "js/backup.js", "js/lingqi.js", "js/data-lingqi.js", "js/data-lingqi-baihua.js", "js/heluo.js", "js/data-heluo.js", "js/ziwei.js", "js/data-ziwei.js", "js/data-ziwei-lun.js", "js/ziwei-ge.js", "js/data-shi.js", "js/shi.js", "js/huangji.js", "js/data-huangji.js", "js/tieban.js", "js/data-tieban.js", "js/shaozi.js", "js/data-shaozi.js", "js/app.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon.svg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(ASSETS.map(function (u) { return c.add(new Request(u, { cache: "reload" })); }));
    })   // 不在此呼叫 skipWaiting：等使用者同意後才啟用（首次安裝沒有舊版，會直接啟用）
  );
});

self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 不攔截跨網域

  // 版本化快取：每個版本的檔案在安裝時一次抓齊，之後一律「快取優先」。
  // 不再於背景重抓（避免每次開啟都重新下載、也避免新舊檔案混用）；有新版時由 VERSION 變更 + 更新視窗負責。
  var isNav = req.mode === "navigate";
  e.respondWith(
    caches.match(isNav ? "index.html" : req, { ignoreSearch: isNav }).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok && !isNav) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return isNav ? caches.match("./") : Response.error(); });
    })
  );
});
