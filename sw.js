/* アイテム鑑定士で成り上がる 公開版 Service Worker
   方針：同一オリジンの GET（ページ・マニフェスト・アイコン・ogp）と
   Google Fonts だけを扱う。その他のクロスオリジン通信には触らない。
   ・HTML（index）はキャッシュ即返し＋裏側で再検証して更新する。
   ・アイコン・ogp・manifestはキャッシュ優先（版が変われば CACHE_NAME の
     更新で取り直される）。フォントはキャッシュ即返し＋裏側で再検証する。
   ・未知の同一オリジンGETはキャッシュせず素通しし、失敗時はエラー応答にする。
   ・install は index.html の取得に失敗したら失敗扱いにし、新SWを有効化しない。
     旧SW・旧キャッシュがそのまま残るので、オフラインで開ける旧版を失わない。
     index 以外の資産は1件失敗しても install を止めない。
   ・activate は新キャッシュに index.html があるときだけ旧キャッシュを消す。
   ・"./" と "./index.html"、クエリ付きURLは正規キーに寄せて二重管理しない。
     未知のパス（末尾スラッシュ含む）は index.html に寄せない。
   ・opaque（中身を確認できない）応答はキャッシュしない（エラー応答の固定化防止）。
   ※ ゲームを更新したら CACHE_NAME のバージョンを上げること（例: item-appraiser-pwa-v11）。 */
var CACHE_NAME = "item-appraiser-pwa-v11";
var CORE_ASSETS = [
  "./index.html",
  "./ogp.png",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.has(CACHE_NAME).then(function (cacheExisted) {
    return caches.open(CACHE_NAME).then(function (cache) {
      var indexOk = false;
      return Promise.all(CORE_ASSETS.map(function (asset) {
        var req = new Request(asset, { cache: "reload" });
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            return cache.put(asset, res).then(function () {
              if (asset === "./index.html") indexOk = true;
            });
          }
          return undefined;
        }).catch(function () { return undefined; });
      })).then(function () {
        if (!indexOk) {
          var cleanup = cacheExisted ? Promise.resolve() : caches.delete(CACHE_NAME);
          return cleanup.then(function () { throw new Error("index.html precache failed"); });
        }
        return self.skipWaiting();
      });
    });
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match("./index.html");
    }).then(function (indexCached) {
      if (!indexCached) return undefined;
      return caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME && /^item-appraiser-pwa-v\d+$/.test(key)) return caches.delete(key);
          return undefined;
        }));
      });
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function scopePath() {
  try { return new URL(self.registration.scope).pathname; } catch (e) { return "/"; }
}
function isAppPath(path) {
  var sp = scopePath();
  return path === sp || path === sp + "index.html";
}
function canonicalKey(url) {
  if (isAppPath(url.pathname)) {
    return new URL("./index.html", self.registration.scope).href;
  }
  var clean = new URL(url.href);
  clean.search = "";
  clean.hash = "";
  return clean.href;
}
function isFontUrl(url) {
  return url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  var sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !isFontUrl(url)) return;

  var key = sameOrigin ? canonicalKey(url) : url.href;
  // HTMLとしてキャッシュするのはアプリ本体（scope配下の index）だけ。
  // 未知の .html パスは冒頭の方針通りキャッシュせず素通しする。
  var isHtml = sameOrigin && isAppPath(url.pathname);
  var knownPaths = CORE_ASSETS.map(function (asset) {
    return new URL(asset, self.registration.scope).pathname;
  });
  var isKnownAsset = sameOrigin && knownPaths.indexOf(url.pathname) !== -1;
  if (sameOrigin && !isHtml && !isKnownAsset) {
    event.respondWith(fetch(req).catch(function () { return Response.error(); }));
    return;
  }

  function fetchAndCache() {
    var opts;
    if (isHtml) opts = { cache: "no-cache" };
    else if (isFontUrl(url)) opts = { mode: "cors", credentials: "omit" };
    return fetch(req, opts).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        return caches.open(CACHE_NAME).then(function (cache) {
          return cache.put(key, copy);
        }).then(function () { return res; }, function () { return res; });
      }
      return res;
    });
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) { return cache.match(key); }).catch(function () { return undefined; }).then(function (cached) {
      if (cached) {
        if (isHtml || isFontUrl(url)) {
          event.waitUntil(fetchAndCache().then(function () {}, function () {}));
        }
        return cached;
      }
      return fetchAndCache().catch(function () {
        if (req.mode === "navigate" && sameOrigin && isAppPath(url.pathname)) {
          return caches.open(CACHE_NAME).then(function (cache) {
            return cache.match(new URL("./index.html", self.registration.scope).href);
          });
        }
        return Response.error();
      });
    })
  );
});
