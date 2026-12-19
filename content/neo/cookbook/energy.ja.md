---
toc: true
title: "電力ピークと欠測を探す"
weight: 4
domain: "energy"
description: "電力量を求め、欠測とメーターのリセットを区別します。"
linkTitle: "エネルギー"
---

**電力 0 kW と欠測を見分ける** 7 分間に 1 分平均電力（kW）、電圧（V）、電流（A）、累積指示値（kWh）を 6 件取得しました。各行はその時刻からの 1 分を表します。
欠測した 1 分の消費量は不明です。

[エネルギー ZIP](/assets/examples/energy.zip) · [sample.csv](/assets/examples/energy/sample.csv) ·
[sample.json](/assets/examples/energy/sample.json) ·
[preview.dsh](/assets/examples/energy/preview.dsh) · [dashboard.dsh](/assets/examples/energy/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

7 分を選びます。01:00（UTC）には行がなく、01:01 は実測値 0 です。観測した 6 分の合計が 0.60 kWh、欠測が 1 分です。01:02 の最大 12 kW と累積値の変化を確認します。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/energy/preview.dsh)
   を開きます。[preview.sql](/assets/examples/energy/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![01:01 UTC の 0 kW と次の 1 分の 12 kW](/images/examples/energy.png)

## サンプルをテーブルに保存する {#load}

`RT_POWER` の `NAME` は `METER_01`、`TIME` は観測時刻、`VALUE` は1 分平均電力（kW）です。

作成する表は `RT_POWER`, `RT_POWER_CHECK` です。`RT_POWER_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/energy/setup.sql) 全体を 1 回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/energy/schema.sql) だけを実行し、以下のコマンドから 1
  つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/energy/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_POWER?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/energy/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_POWER?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/energy/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_POWER:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/energy/verify.sql) の `METER_01` の結果は **6 件** です。
観測した電力量（kWh）が **0.6** であることを確認します。

```sql
SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_POWER);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/energy/process.tql) を実行します。**9 kW 以上**の 2
件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_POWER WHERE NAME = 'METER_01' ORDER BY TIME")
FILTER(value(1) >= 9)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/energy/example.js) の配列に同じ条件を適用します。
このファイルは DB に接続しません。両方のしきい値を変更して件数を比較します。

```js
const values = [3, 6, 9, 0, 12, 6];
const matches = values.filter(v => v >= 9);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 12}
```

## 保存データを分析する {#analyze}

折れ線だけでは欠測を見落としがちです。`analysis.sql` の `GAP_S` と `RESET_FLAG` を確かめ、`detail.sql` で時間別・日別の電力量を求めます。

[analysis.sql](/assets/examples/energy/analysis.sql) ·
[detail.sql](/assets/examples/energy/detail.sql) ·
[欠測とメーターのリセットを区別する · DBMS](/ja/dbms/cookbook/energy/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/energy/dashboard.dsh) を開きプレビューと比較します。`RT_POWER` の1 分平均電力を読みます。
手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/energy/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_POWER WHERE NAME = 'METER_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:57:00 – 01:03:01 UTC

日本・韓国標準時 · 2026-01-01 09:57:00 – 10:03:01 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `energy`
フォルダーを作り、[api.tql](/assets/examples/energy/api.tql) を `energy/api.tql` として保存します。`N` は件数、`METRIC`
は観測した電力量（kWh）です。

```js
SQL("SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/energy/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 6 0.6
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/energy/summary.tql) を `energy/summary.tql` に保存し、手動で 1 回実行します。

```js
SQL("SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01'")
SQL("INSERT INTO RT_POWER_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/energy/history.sql) で `SAMPLES=6` と `METRIC=0.6` を確認します。`RUN_AT` は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_energy`、間隔 `@every 1m`、ファイル `energy/summary.tql`
   を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_POWER_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/ess_analysis/) · [ほかの演習](/ja/neo/cookbook/)
