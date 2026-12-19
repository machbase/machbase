---
title: "データに合わせて最初のダッシュボードを作る"
linkTitle: "最初のダッシュボード"
weight: 17
toc: true
---

分野を選ぶとサンプルと完成済みダッシュボードを取得できます。`preview.dsh` は表を作らずに開けます。`dashboard.dsh` は保存後に使います。時間範囲とパネル SQL は分野ごとに異なります。

{{< sector-cards >}}

## パネルの作成手順 · ポンプ振動 {#pump}

1 秒間隔の振動速度 8 件を表示し、最大値とその時刻を探します。
[インストール](/ja/neo/getting-started/installation/)して[サーバーを起動](/ja/neo/getting-started/start-stop/)し、
[Web UI にログイン](/ja/neo/getting-started/webui/)します。どちらの手順も読み取り専用の SQL を使います。

[全サンプル (.zip)](/assets/industrial/field-guide.zip) · [元の CSV](/assets/industrial/pump.csv)

## 完成した画面を開く {#open}

1. [ポンプのダッシュボード](/assets/industrial/pump-preview.dsh)をダウンロードします。内容がブラウザーに表示される場合はリンク先をファイルに保存します。
2. Neo の新しいタブにファイルをドロップするか、**Open a file** を選びます。以前の画面では **Drop & Open** です。
3. 一番高い点にポインターを合わせます。**開始から 3 秒後に 7.800 mm/s** と表示されます。

![8 件の振動速度と 00:00:03 UTC の最大値](/images/neo/pump-board.png)

SQL に固定値を含むので、再読み込みしても値は変わりません。実際の入力は [HTTP と MQTT の演習](/ja/neo/ingestion/)で試します。

## 自分で作成する {#build}

1. 新しいタブで **Dashboard** を開きます。
2. 上部の **TIME** で次の範囲を入力し、**Apply** を押します。
3. **+** で新しいパネルを作成し、**Line** を選びます。**Series** で鉛筆アイコンの **Switch to typing** を押します。
4. [プレビュー用 SQL](/assets/industrial/pump-preview.sql) をすべて貼り付けます。タイトルを `PUMP_07 · Vibration (mm/s)` にして **Apply** を押します。
5. **Save** でパネルを追加し、ダッシュボードに新しい名前を付けて保存します。保存した `.dsh` は **Explorer** から開けます。

| 表示のタイムゾーン | From | To |
|---|---|---|
| UTC | 2026-01-01 00:00:00 | 2026-01-01 00:00:08 |
| 日本・韓国標準時 (UTC+9) | 2026-01-01 09:00:00 | 2026-01-01 09:00:08 |

![UTC で入力した TIME の範囲](/images/neo/pump-time.png)

パネルの SQL の 1 列目には Unix エポックからの**ミリ秒**、2 列目には振動速度を指定します。
最後の測定は開始 7 秒後です。終了時刻にはもう 1 秒余裕を持たせます。

```sql
SELECT * FROM (
SELECT 1767225600000 AS TIME, 2.1 AS VIBRATION
UNION ALL SELECT 1767225601000 AS TIME, 2.4 AS VIBRATION
UNION ALL SELECT 1767225602000 AS TIME, 2.3 AS VIBRATION
UNION ALL SELECT 1767225603000 AS TIME, 7.8 AS VIBRATION
UNION ALL SELECT 1767225604000 AS TIME, 4.1 AS VIBRATION
UNION ALL SELECT 1767225605000 AS TIME, 2.5 AS VIBRATION
UNION ALL SELECT 1767225606000 AS TIME, 2.2 AS VIBRATION
UNION ALL SELECT 1767225607000 AS TIME, 2.6 AS VIBRATION
) ORDER BY 1;
```

![Apply で確認した Line パネルと最大値](/images/neo/pump-panel.png)

## グラフと測定値を照合する {#verify}

下の 3 秒の点を選び、4 秒間の平均と比べます。平均を取るとピークが見えにくくなります。

{{< pump-signal >}}

- **点が表示されない場合**は、`now-1h` を上記の固定範囲に変更し、タイムゾーンを確認します。
- **日付がずれる場合**は、パネルのミリ秒と DBMS のナノ秒を混同していないか確認します。
- **保存したデータを使う場合**は [TAG テーブルの準備](/ja/neo/storage/)から[系列の設定](/ja/neo/visualization/)に進みます。
