# アイテム鑑定士で成り上がる

異世界で鑑定スキルを持つ鑑定士となり、冒険者ギルド公認の鑑定店を営むブラウザゲームです（β版）。

依頼人の持ち込む品物（宝物から生活品・生活魔法道具まで全36品目）を3Dで回転させて裏側・底面まで確認し、傷・汚れ・模造品の証拠を見つけ、説得材料で言い値を下げて交渉で買い取り、棚で売却価格を決めて売ります。鑑定士ランクFからSへの昇格、鑑定スキルLv1〜10、鑑定のみ依頼、ギルド融資などがあります。

- ブラウザでそのまま遊べます（インストール不要。PWA対応なのでホーム画面への追加もできます）
- セーブは訪問者ごとのブラウザ（localStorage）に保存されます。再読み込みで続きから遊べます。ブラウザのサイトデータを消すとセーブも消えます
- フォント（Shippori Mincho B1 / Zen Kaku Gothic New）は Google Fonts から読み込みます。アクセス解析（GoatCounter・Cookieなし）は公開版（item-appraiser.github.io）でのみ読み込み、画面にはカウンタを表示しません。それ以外の外部依存はありません（ゲーム本体・BGMは `index.html` に同梱し、3Dモデルは品目ごとの `.glb` ファイル36件を必要な品目だけ読み込みます）

## GitHub Pagesへアップロードする

1. GitHubでOrganization（またはユーザー）にリポジトリを作成する（例：`item-appraiser`）
2. このフォルダの中身（`index.html`、`sw.js`、`manifest.webmanifest`、`icon-192.png`、`icon-512.png`、`apple-touch-icon.png`、`ogp.png`、`README.md`、および3Dモデル `*.glb` 全36件）をリポジトリのルートにアップロードする。`.glb` を上げ忘れると3D表示が手続き生成モデルに切り替わります
3. **アップロード前に** `index.html` 内の `https://item-appraiser.github.io/`（canonical／og:url／og:image／twitter:image の4か所）を実際の公開URL `https://<Organization名>.github.io/<リポジトリ名>/` に書き換える（Xのカード表示には絶対URLが必要です）
4. リポジトリの Settings → Pages → Branch を `main` / `(root)` にして保存する
5. 数分後、`https://<Organization名>.github.io/<リポジトリ名>/` で開けるようになる（末尾スラッシュ付きURLで開いてください）

## 更新するとき

- `index.html` と `sw.js` と `manifest.webmanifest` と `*.glb` 全36件は同じコミットで同時に再アップロードする（`sw.js` だけ先に上げると新Service Workerが旧 `index.html` をキャッシュし、旧版が固定されることがあります。`.glb` のファイル名は内容ハッシュ付きで版ごとに変わるため、古い `.glb` はリポジトリから削除する）。アイコンや `ogp.png` は変更した場合のみ
- その際 `sw.js` の `CACHE_NAME` のバージョン番号を必ず上げる（現在：`item-appraiser-pwa-v50`、ゲーム表示は β版 ver.0.70）。上げないと古いキャッシュが表示され続けることがあります。3Dモデルはプリキャッシュせず、鑑定で出た品目だけ取得して実行時キャッシュに残します（版が変わってもモデルキャッシュは消えず、不要な旧ハッシュ分だけ掃除されます）
- 更新が検知されると「新しいバージョンがあります」バナーが表示され、再読み込みで新版になります。「あとで」で閉じたあとは30分間再表示されず、その後に再表示されます
- セーブ形式は本体と共通です。ゲーム側の更新でセーブの移行処理が入っているため、既存の進行はそのまま引き継がれます（壊れたセーブを初期状態で上書きしない作りになっています）

## ファイル構成

- `index.html` … ゲーム本体（JS/CSS/BGM同梱の自己完結ページ。公開版セーブはサーバー actions を localStorage で肩代わりする形でJSバンドル内に差し替えてあり、`PUBLIC-SAVE` のようなHTMLマーカーはありません。検証ギャラリーは公開ビルドで除外されます。PWA用のService Worker登録＋更新バナーの差し込みブロック `<!-- PWA:BEGIN (item-appraiser) -->`〜`<!-- PWA:END (item-appraiser) -->` を含みます）
- `*.glb`（36件） … 品目ごとの3Dモデル（内容ハッシュ付きファイル名。必要な品目だけ分割ロードし、Service Workerが実行時キャッシュします。未取得でオフラインの場合は手続き生成モデルで表示されます）
- `sw.js` … オフライン用Service Worker（CACHE_NAME: `item-appraiser-pwa-v50`。Google Fonts以外のクロスオリジンはキャッシュしません）
- `manifest.webmanifest` … PWAマニフェスト
- `icon-192.png` / `icon-512.png` / `apple-touch-icon.png` … アプリアイコン
- `ogp.png` … OGP／Twitterカード用画像（1200×630）
