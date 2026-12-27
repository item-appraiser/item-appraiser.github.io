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
   ※ ゲームを更新したら CACHE_NAME のバージョンを上げること（例: item-appraiser-pwa-v50）。 */
var CACHE_NAME = "item-appraiser-pwa-v56";
/* 3Dモデル専用キャッシュ（版なし）。更新で消えず、内容ハッシュ付き
   ファイル名のため古いモデルと混ざらない。不要分は activate で掃除する */
var MODEL_CACHE = "item-appraiser-models";
var CORE_ASSETS = [
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];
/* 3Dモデルはプリキャッシュしない。鑑定で出た品目だけ取得し、
   取得できたものは実行時キャッシュに残す（次回からオフラインでも表示）。
   未取得のままオフラインならゲーム側が手続き生成モデルで表示する。 */
var MODEL_ASSETS = [
  "./armor-ky3jy082.glb",
  "./autobroom-zcg7r27d.glb",
  "./bag-x35hdkgz.glb",
  "./bow-k6qxkz2k.glb",
  "./chair-vgn53mfz.glb",
  "./chalice-w95cm4w4.glb",
  "./cloth-dqxrhzvn.glb",
  "./coin-htzzy0xb.glb",
  "./crown-04krrvzc.glb",
  "./dish-a0rd7am9.glb",
  "./doll-kwmys1sd.glb",
  "./farmtool-sz0scwgc.glb",
  "./gem-ncpjm47x.glb",
  "./grimoire-5rdebhx0.glb",
  "./hat-wtb0rsz0.glb",
  "./helmet-b8wpgtt4.glb",
  "./herb-d0n9mktq.glb",
  "./icebox-n7gazean.glb",
  "./lamp-1c6fm1nn.glb",
  "./lantern-34hn7eea.glb",
  "./lute-ryb2g81j.glb",
  "./magicpot-e21h9adj.glb",
  "./mirror-mpe3d1y5.glb",
  "./necklace-c1x1jh22.glb",
  "./painting-wdbam7sj.glb",
  "./pocketwatch-28ssfk7e.glb",
  "./pot-jkajwma7.glb",
  "./ring-pfcsevrf.glb",
  "./scroll-nwfkqxx5.glb",
  "./sculpture-maxx7emc.glb",
  "./shield-a5s814vk.glb",
  "./staff-4nhhv7t5.glb",
  "./stove-wseacew4.glb",
  "./sword-f4knhpcv.glb",
  "./washboard-s7kp5647.glb",
  "./washer-2qdk4344.glb"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    // 全資産を取得してからまとめて入れる。index.html が取れなければ
    // 何も書き換えずに失敗し、旧indexと新資産が混ざらないようにする
    Promise.all(CORE_ASSETS.map(function (asset) {
      var req = new Request(asset, { cache: "reload" });
      // 取得が滞留したら install を止め続けない（index は失敗扱いになる）
      var timeout = new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error("precache timeout")); }, 10000);
      });
      return Promise.race([fetch(req), timeout]).then(function (res) {
        return res && res.ok ? { asset: asset, res: res } : null;
      }).catch(function () { return null; });
    })).then(function (fetched) {
      var indexEntry = fetched.filter(function (e) { return e && e.asset === "./index.html"; })[0];
      if (!indexEntry) throw new Error("index.html precache failed");
      return caches.open(CACHE_NAME).then(function (cache) {
        return Promise.all(fetched.filter(Boolean).map(function (e) {
          var put = cache.put(e.asset, e.res);
          // index.html の保存失敗だけは install を失敗させる（旧版を守る）。
          // それ以外の資産は保存に失敗しても install を止めない
          // （容量不足等で新版へ進めなくなるのを防ぐ。正本 sw.js と同じ）
          return e.asset === "./index.html" ? put : put.catch(function () { return undefined; });
        }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match("./index.html");
    }).then(function (indexCached) {
      if (!indexCached) return false;
      return caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME && /^item-appraiser-pwa-v\d+$/.test(key)) return caches.delete(key);
          return undefined;
        }));
      }).then(function () {
        // モデルキャッシュは残し、現行版に無い旧ハッシュ分だけ掃除する
        return caches.open(MODEL_CACHE).then(function (cache) {
          return cache.keys().then(function (reqs) {
            var keep = MODEL_ASSETS.map(function (asset) {
              return new URL(asset, self.registration.scope).href;
            });
            return Promise.all(reqs.map(function (r) {
              return keep.indexOf(r.url) === -1 ? cache.delete(r) : undefined;
            }));
          });
        }).catch(function () { return undefined; });
      }).then(function () { return true; });
    }).then(function (ready) {
      // 新キャッシュに index.html が無いときは制御を引き継がない
      if (ready) return self.clients.claim();
      return undefined;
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
  var isHtml = sameOrigin && isAppPath(url.pathname);
  var knownPaths = CORE_ASSETS.concat(MODEL_ASSETS).map(function (asset) {
    return new URL(asset, self.registration.scope).pathname;
  });
  var isKnownAsset = sameOrigin && knownPaths.indexOf(url.pathname) !== -1;
  if (sameOrigin && !isHtml && !isKnownAsset) {
    event.respondWith(fetch(req).catch(function () { return Response.error(); }));
    return;
  }

  var isModel = sameOrigin && MODEL_ASSETS.some(function (asset) {
    return new URL(asset, self.registration.scope).pathname === url.pathname;
  });
  var cacheName = isModel ? MODEL_CACHE : CACHE_NAME;
  function fetchAndCache() {
    // navigate モードのリクエストに cache 指定を付けると TypeError になるため、
    // HTML 再検証は正規キーへの通常リクエストで行う（キャッシュ消去後でも
    // オンラインなら開けるように。正本 sw.js と同じ）
    var fetchPromise = isHtml
      ? fetch(key, { cache: "no-cache", credentials: "same-origin" })
      : fetch(req, isFontUrl(url) ? { mode: "cors", credentials: "omit" } : undefined);
    return fetchPromise.then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        return caches.open(cacheName).then(function (cache) {
          return cache.put(key, copy);
        }).then(function () { return res; }, function () { return res; });
      }
      return res;
    });
  }

  event.respondWith(
    caches.open(cacheName).then(function (cache) { return cache.match(key); }).catch(function () { return undefined; }).then(function (cached) {
      if (cached) {
        // フォント本体（woff2）は不変なので再検証しない。CSSだけ再検証する
        if (isHtml || url.hostname === "fonts.googleapis.com") {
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
