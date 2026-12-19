---
toc: true
title: "API エラーとサーバー負荷の比較"
weight: 3
domain: "it"
description: "応答遅延とエラー直前の負荷を比較します。"
linkTitle: "IT・インフラ"
---

**CPU は平常値なのにリクエストが失敗した原因を探る** API_01 のリクエスト 8 件と別のエラーログ 2 件を照合します。
1 行に 1 件の応答時間（ms）、HTTP 状態、CPU・メモリ・ディスク使用率（%）、受信量（MB）が入ります。

[IT・インフラ ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [preview.dsh](/assets/examples/it/preview.dsh) ·
[dashboard.dsh](/assets/examples/it/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

全 8 秒間で CPU の基準を 85% にすると 2 件、95% では 1 件です。HTTP 500 以上は 2 件のままで、エラー率は 25% です。
4～7 秒を選び、4 秒の 610 ms と 7 秒の 48 ms を比較します。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/it/preview.dsh)
   を開きます。[preview.sql](/assets/examples/it/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![API_01 の CPU 使用率が 4 秒時点で 96% に上昇](/images/examples/it.png)

## サンプルをテーブルに保存する {#load}

`RT_HOST` の `NAME` は `API_01`、`TIME` は観測時刻、`VALUE` はCPU 使用率（%）です。

作成する表は `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK` です。`RT_HOST_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/it/setup.sql) 全体を 1 回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/it/schema.sql) だけを実行し、以下のコマンドから 1
  つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/it/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/it/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/it/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_HOST:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/it/verify.sql) の `API_01` の結果は **8 件** です。
HTTP 500 以上の割合（%）が **25** であることを確認します。

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_HOST);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/it/process.tql) を実行します。**85 % 以上**の 2
件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME")
FILTER(value(1) >= 85)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/it/example.js) の配列に同じ条件を適用します。このファイルは DB に接続しません。
両方のしきい値を変更して件数を比較します。

```js
const values = [33, 38, 58, 91, 96, 70, 40, 35];
const matches = values.filter(v => v >= 85);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 96}
```

## 保存データを分析する {#analyze}

`analysis.sql` で CPU のピークとエラーメッセージを照合し、`detail.sql` で 2 台の直近値と応答時間の分布を確認します。

[analysis.sql](/assets/examples/it/analysis.sql) · [detail.sql](/assets/examples/it/detail.sql) ·
[エラー直前の負荷を調べる · DBMS](/ja/dbms/cookbook/it/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/it/dashboard.dsh) を開きプレビューと比較します。`RT_HOST` のCPU 使用率を読みます。
手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/it/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

日本・韓国標準時 · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `it` フォルダーを作り、[api.tql](/assets/examples/it/api.tql) を
`it/api.tql` として保存します。`N` は件数、`METRIC` はHTTP 500 以上の割合（%）です。

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/it/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 8 25
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/it/summary.tql) を `it/summary.tql` に保存し、手動で 1 回実行します。

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
SQL("INSERT INTO RT_HOST_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/it/history.sql) で `SAMPLES=8` と `METRIC=25` を確認します。`RUN_AT` は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_it`、間隔 `@every 1m`、ファイル `it/summary.tql`
   を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_HOST_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/monitoring_statz/) · [ほかの演習](/ja/neo/cookbook/)
