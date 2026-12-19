---
toc: true
title: "配送経路上の停車と急ブレーキを探す"
weight: 5
domain: "mobility"
description: "GPS 経路から停車と急ブレーキの地点を探します。"
linkTitle: "自動車・物流"
---

**配送車が停車・急ブレーキをかけた場所を探す** 架空の配送車の位置、速度（km/h）、加速度（m/s²）、ヨーレート（°/s）、累積距離（m）を 10 秒間隔で記録しました。
速度は次の記録直前まで続くと仮定します。

[自動車・物流 ZIP](/assets/examples/mobility.zip) · [sample.csv](/assets/examples/mobility/sample.csv) ·
[sample.json](/assets/examples/mobility/sample.json) ·
[preview.dsh](/assets/examples/mobility/preview.dsh) ·
[dashboard.dsh](/assets/examples/mobility/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

再生後、40 秒に合わせると 18 km/h と −3.5 m/s² が表示されます。50 秒と 60 秒は速度が 0 で位置も変わりません。80 秒で累積距離は 550 m です。再生は早送りです。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/mobility/preview.dsh)
   を開きます。[preview.sql](/assets/examples/mobility/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![54 km/h から停車までの減速区間](/images/examples/mobility.png)

## サンプルをテーブルに保存する {#load}

`RT_TRIP` の `NAME` は `VAN_01`、`TIME` は観測時刻、`VALUE` は速度（km/h）です。

作成する表は `RT_TRIP`, `RT_TRIP_CHECK` です。`RT_TRIP_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/mobility/setup.sql) 全体を 1 回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/mobility/schema.sql) だけを実行し、以下のコマンドから 1
  つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/mobility/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_TRIP?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/mobility/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_TRIP?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/mobility/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_TRIP:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/mobility/verify.sql) の `VAN_01` の結果は **9 件** です。走行距離（m）が **550** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_TRIP);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/mobility/process.tql) を実行します。**50 km/h 以上**の 2
件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_TRIP WHERE NAME = 'VAN_01' ORDER BY TIME")
FILTER(value(1) >= 50)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/mobility/example.js) の配列に同じ条件を適用します。
このファイルは DB に接続しません。両方のしきい値を変更して件数を比較します。

```js
const values = [0, 36, 54, 54, 18, 0, 0, 36, 0];
const matches = values.filter(v => v >= 50);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 54}
```

## 保存データを分析する {#analyze}

上の図はブラウザー内で座標を結びます。地図上では [route.tql](/assets/examples/mobility/route.tql) を実行し、`GEOMAP` に緯度、経度の順に渡します。
背景地図は外部接続が必要な場合があります。`detail.sql` の急ブレーキ時刻と座標を照合します。

[analysis.sql](/assets/examples/mobility/analysis.sql) ·
[detail.sql](/assets/examples/mobility/detail.sql) ·
[停車時間と平均速度を求める · DBMS](/ja/dbms/cookbook/mobility/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/mobility/dashboard.dsh) を開きプレビューと比較します。`RT_TRIP` の速度を読みます。
手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/mobility/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_TRIP WHERE NAME = 'VAN_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:01:21 UTC

日本・韓国標準時 · 2026-01-01 09:00:00 – 09:01:21 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `mobility`
フォルダーを作り、[api.tql](/assets/examples/mobility/api.tql) を `mobility/api.tql` として保存します。`N` は件数、`METRIC`
は走行距離（m）です。

```js
SQL("SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/mobility/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 9 550
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/mobility/summary.tql) を `mobility/summary.tql` に保存し、手動で 1 回実行します。

```js
SQL("SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01'")
SQL("INSERT INTO RT_TRIP_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/mobility/history.sql) で `SAMPLES=9` と `METRIC=550` を確認します。`RUN_AT`
   は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_mobility`、間隔 `@every 1m`、ファイル `mobility/summary.tql`
   を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_TRIP_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/driver_behavior/) · [ほかの演習](/ja/neo/cookbook/)
