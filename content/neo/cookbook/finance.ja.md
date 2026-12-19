---
toc: true
title: "約定と気配値から分足を読む"
weight: 2
domain: "finance"
description: "約定と直前の気配値を照合し、分足と VWAP を求めます。"
linkTitle: "金融・市場データ"
---

**約定直前の気配値と分足の終値を求める** 架空銘柄 DEMO_A の 3 分間の約定 12 件と気配値 11 件です。価格は米ドル、数量は株数です。実際の相場ではありません。

[金融・市場データ ZIP](/assets/examples/finance.zip) · [sample.csv](/assets/examples/finance/sample.csv) ·
[sample.json](/assets/examples/finance/sample.json) ·
[preview.dsh](/assets/examples/finance/preview.dsh) ·
[dashboard.dsh](/assets/examples/finance/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

1 分を選び最初の約定に合わせます。最初の足は **100 · 104 · 98 · 102**、出来高 6、青の破線で示す出来高加重平均価格（VWAP）は 101 です。
3 分では出来高 18、VWAP 102.2222 です。MA3 は選択した約定までの最大 3 件の単純平均です。18 秒の 2 件は連番で区別します。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/finance/preview.dsh)
   を開きます。[preview.sql](/assets/examples/finance/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![3 分間の約定価格と 77 秒時点の最高値 108 米ドル](/images/examples/finance.png)

## サンプルをテーブルに保存する {#load}

`RT_TRADE` の `NAME` は `DEMO_A`、`TIME` は観測時刻、`VALUE` は約定価格（USD）です。

作成する表は `RT_TRADE`, `RT_QUOTE`, `RT_TRADE_CHECK` です。`RT_TRADE_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/finance/setup.sql) 全体を 1 回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/finance/schema.sql) だけを実行し、以下のコマンドから 1
  つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/finance/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_TRADE?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/finance/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_TRADE?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/finance/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_TRADE:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/finance/verify.sql) の `DEMO_A` の結果は **12 件** です。
全約定の VWAP（USD）が **102.222222** であることを確認します。

```sql
SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_TRADE);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/finance/process.tql) を実行します。**105 USD 以上**の 1
件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_TRADE WHERE NAME = 'DEMO_A' ORDER BY TIME, SEQ")
FILTER(value(1) >= 105)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/finance/example.js) の配列に同じ条件を適用します。
このファイルは DB に接続しません。両方のしきい値を変更して件数を比較します。

```js
const values = [100, 104, 98, 102, 103, 108, 101, 104, 104, 99, 100, 103];
const matches = values.filter(v => v >= 105);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 1, "peak": 108}
```

## 保存データを分析する {#analyze}

折れ線で 18 秒の 2 価格を確認し、`analysis.sql` の分足と出来高を照合します。`detail.sql` で気配値、移動平均、変動性を調べます。
長期の集計には [Go と ROLLUP](/ja/neo/tutorials/stock-rollup/) を参照します。

[analysis.sql](/assets/examples/finance/analysis.sql) ·
[detail.sql](/assets/examples/finance/detail.sql) ·
[1 分足と出来高加重平均価格（VWAP）を求める · DBMS](/ja/dbms/cookbook/finance/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/finance/dashboard.dsh) を開きプレビューと比較します。`RT_TRADE` の約定価格を読みます。
手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/finance/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_TRADE WHERE NAME = 'DEMO_A' ORDER BY TIME, SEQ;
```

**TIME** · 2026-01-01 00:00:00 – 00:02:56 UTC

日本・韓国標準時 · 2026-01-01 09:00:00 – 09:02:56 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `finance`
フォルダーを作り、[api.tql](/assets/examples/finance/api.tql) を `finance/api.tql` として保存します。`N` は件数、`METRIC`
は全約定の VWAP（USD）です。

```js
SQL("SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/finance/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 12 102.222222
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/finance/summary.tql) を `finance/summary.tql` に保存し、手動で 1 回実行します。

```js
SQL("SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A'")
SQL("INSERT INTO RT_TRADE_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/finance/history.sql) で `SAMPLES=12` と `METRIC=102.222222`
   を確認します。`RUN_AT` は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_finance`、間隔 `@every 1m`、ファイル `finance/summary.tql`
   を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_TRADE_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/binance/) · [ほかの演習](/ja/neo/cookbook/)
