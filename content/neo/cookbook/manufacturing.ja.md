---
toc: true
title: "ポンプ停止前の振動と電流を調べる"
weight: 1
domain: "manufacturing"
description: "ポンプ停止直前の振動と電流を調べます。"
linkTitle: "製造・設備"
---

**ポンプ停止直前の振動はどの程度か** 振動速度、電流、温度は 1 秒間隔、停止信号は 3.5 秒時点です。停止後の値が原因調査に混ざらないように時刻をそろえます。

[製造・設備 ZIP](/assets/examples/manufacturing.zip) ·
[sample.csv](/assets/examples/manufacturing/sample.csv) ·
[sample.json](/assets/examples/manufacturing/sample.json) ·
[preview.dsh](/assets/examples/manufacturing/preview.dsh) ·
[dashboard.dsh](/assets/examples/manufacturing/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

3 秒の点を選びます。2.3 から 7.8 mm/s に上昇します。平均は 4 秒間で 3.65、8 秒間で 3.25 となり、平均だけではピークを見落とします。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/manufacturing/preview.dsh)
   を開きます。[preview.sql](/assets/examples/manufacturing/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![停止直前の 3 秒地点で最大 7.8 mm/s](/images/examples/manufacturing.png)

## サンプルをテーブルに保存する {#load}

`RT_PUMP` の `NAME` は `PUMP_07`、`TIME` は観測時刻、`VALUE` は振動速度（mm/s）です。

作成する表は `RT_PUMP`, `RT_STOP`, `RT_PUMP_CHECK` です。`RT_PUMP_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/manufacturing/setup.sql) 全体を 1
  回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/manufacturing/schema.sql)
  だけを実行し、以下のコマンドから 1 つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/manufacturing/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_PUMP?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/manufacturing/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_PUMP?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/manufacturing/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_PUMP:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/manufacturing/verify.sql) の `PUMP_07` の結果は **8 件** です。
最大振動速度（mm/s）が **7.8** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_PUMP);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/manufacturing/process.tql)
を実行します。**4 mm/s 以上**の 2 件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME")
FILTER(value(1) >= 4)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/manufacturing/example.js) の配列に同じ条件を適用します。
このファイルは DB に接続しません。両方のしきい値を変更して件数を比較します。

```js
const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const matches = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 7.8}
```

## 保存データを分析する {#analyze}

[spectrum.tql](/assets/examples/manufacturing/spectrum.tql) で 5 ms 間隔の合成波形を別途生成し、約 16 Hz と 32 Hz
のピークを確認します。1 秒間隔の 8 件からこの波形は復元できません。[区間分析と FFT](/ja/neo/analysis/) で比較します。

[analysis.sql](/assets/examples/manufacturing/analysis.sql) ·
[detail.sql](/assets/examples/manufacturing/detail.sql) ·
[停止直前のセンサー値を求める · DBMS](/ja/dbms/cookbook/manufacturing/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/manufacturing/dashboard.dsh) を開きプレビューと比較します。`RT_PUMP`
の振動速度を読みます。手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/manufacturing/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

日本・韓国標準時 · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `manufacturing`
フォルダーを作り、[api.tql](/assets/examples/manufacturing/api.tql) を `manufacturing/api.tql` として保存します。`N`
は件数、`METRIC` は最大振動速度（mm/s）です。

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/manufacturing/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 8 7.8
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/manufacturing/summary.tql) を `manufacturing/summary.tql` に保存し、手動で 1
   回実行します。

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07'")
SQL("INSERT INTO RT_PUMP_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/manufacturing/history.sql) で `SAMPLES=8` と `METRIC=7.8`
   を確認します。`RUN_AT` は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_manufacturing`、間隔 `@every 1m`、ファイル
   `manufacturing/summary.tql` を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_PUMP_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/bearing_vib/) · [ほかの演習](/ja/neo/cookbook/)
