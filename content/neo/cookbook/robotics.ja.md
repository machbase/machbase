---
toc: true
title: "ロボットアームの 2 周期を比較する"
weight: 6
domain: "robotics"
description: "関節信号をそろえ、2 周期の動きを再生します。"
linkTitle: "ロボット・フィジカル AI"
---

**ロボットの 2 周期目で姿勢が変わった工程を探す** 4 秒の作業を 2 回再現します。関節角度 J1・J2（°）、角速度（°/s）、トルク（N·m）は 1 秒間隔、力（N）は 0.5 秒間隔です。
周期と工程番号を記録し、同じ動作を比較します。

[ロボット・フィジカル AI ZIP](/assets/examples/robotics.zip) ·
[sample.csv](/assets/examples/robotics/sample.csv) ·
[sample.json](/assets/examples/robotics/sample.json) ·
[preview.dsh](/assets/examples/robotics/preview.dsh) ·
[dashboard.dsh](/assets/examples/robotics/dashboard.dsh)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを操作する {#sample}

{{< sector-lab >}}

再生後、2 秒と 6 秒を選びます。工程 2 の J1 は 60° から 85° に変化します。J2 に替えると 50° と 65°、トルクは 3 から 6 N·m です。図は相対関節角から計算した平面モデルです。

## Neo でプレビューを開く {#open}

1. [Neo をインストールして起動](/ja/neo/getting-started/)し、[Web UI](/ja/neo/getting-started/webui/) にログインします。
2. 新しいタブの **Open a file** から [preview.dsh](/assets/examples/robotics/preview.dsh)
   を開きます。[preview.sql](/assets/examples/robotics/preview.sql) の固定値を使うので表は不要です。
3. 線の上にポインターを移動して値を確認します。更新しても同じデータが表示されます。

![2 周期の J1 角度と 2 周期目の最大値 85°](/images/examples/robotics.png)

## サンプルをテーブルに保存する {#load}

`RT_ARM` の `NAME` は `ARM_01`、`TIME` は観測時刻、`VALUE` は関節 J1 角度（°）です。

作成する表は `RT_ARM`, `RT_FORCE`, `RT_POSE`, `RT_ARM_CHECK` です。`RT_ARM_CHECK` は Neo の自動化演習でのみ使います。

**投入方法を 1 つだけ選びます。** 同じ DB に投入済みの場合は[確認](#verify)へ進みます。

- **SQL タブのみ** — 空の演習用 DB で [setup.sql](/assets/examples/robotics/setup.sql) 全体を 1 回実行し、[確認](#verify)へ進みます。
- **HTTP または MQTT** — 空の演習用 DB で [schema.sql](/assets/examples/robotics/schema.sql) だけを実行し、以下のコマンドから 1
  つ選びます。関連データもこのファイルで準備します。

ローカルサーバー用の[トークン](/ja/neo/security/)を環境変数 `NEO_TOKEN` に設定し、展開先の分野別フォルダーで Bash を実行します。
HTTP 応答の `success` と件数を確認し、エラー時は再送前に保存済みの行を確認します。

### HTTP · ヘッダー付き CSV、ミリ秒 {#csv}

[sample.csv](/assets/examples/robotics/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_ARM?timeformat=ms&header=skip"
```

### HTTP · 列を指定した JSON、ミリ秒 {#json}

[sample.json](/assets/examples/robotics/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_ARM?timeformat=ms"
```

### MQTT · ヘッダーなし CSV、ナノ秒 {#mqtt}

[mqtt.csv](/assets/examples/robotics/mqtt.csv) · `mosquitto_pub` のユーザー名にトークンを指定します。送信後に SQL で保存を確認します。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_ARM:csv -q 1 -f mqtt.csv
```

### 保存された値を確認する {#verify}

[verify.sql](/assets/examples/robotics/verify.sql) の `ARM_01` の結果は **8 件** です。最大トルク（N·m）が **6** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_ARM);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

## TQL と JSH でしきい値を比較する {#process}

[TQL](/ja/neo/tql/) タブで [process.tql](/assets/examples/robotics/process.tql) を実行します。**70 ° 以上**の 1
件の時刻（ns）と値が CSV で出力されます。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_ARM WHERE NAME = 'ARM_01' ORDER BY TIME")
FILTER(value(1) >= 70)
CSV()
```

[JSH](/ja/neo/jsh/) で [example.js](/assets/examples/robotics/example.js) の配列に同じ条件を適用します。
このファイルは DB に接続しません。両方のしきい値を変更して件数を比較します。

```js
const values = [0, 30, 60, 20, 0, 30, 85, 20];
const matches = values.filter(v => v >= 70);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 1, "peak": 85}
```

## 保存データを分析する {#analyze}

2 周期を比較し、[training.tql](/assets/examples/robotics/training.tql) で時刻（ns）、周期、工程、J1、J2、トルク、力の順に CSV 8
行を出力します。学習用と評価用には周期単位で分割します。

[analysis.sql](/assets/examples/robotics/analysis.sql) ·
[detail.sql](/assets/examples/robotics/detail.sql) ·
[関節角と力の時刻をそろえる · DBMS](/ja/dbms/cookbook/robotics/#analyze)

## 保存した値でダッシュボードを作る {#dashboard}

新しいタブで [dashboard.dsh](/assets/examples/robotics/dashboard.dsh) を開きプレビューと比較します。`RT_ARM` の関節 J1
角度を読みます。手動では **Dashboard → + → Line → Series → Switch to typing** に
[dashboard.sql](/assets/examples/robotics/dashboard.sql) を貼り付け、**Apply → Save** を選びます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_ARM WHERE NAME = 'ARM_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

日本・韓国標準時 · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

先頭列はミリ秒です。空の場合は表示タイムゾーン（日本は UTC+9）と固定範囲を確認します。リアルタイム表示では直近の区間を選び、SQL にも同じ時刻条件を加えます。

## アプリから結果を読み取る {#api}

[Web UI](/ja/neo/getting-started/webui/) に `robotics`
フォルダーを作り、[api.tql](/assets/examples/robotics/api.tql) を `robotics/api.tql` として保存します。`N` は件数、`METRIC`
は最大トルク（N·m）です。

```js
SQL("SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01'")
JSON()
```

`NEO_TOKEN` を設定した端末で [client.py](/assets/examples/robotics/client.py) を実行します。
接続先は既定で `http://127.0.0.1:5654` です。変更には `NEO_URL` を使います。認証エラー時はトークンと権限、404 では保存先を確認します。

```bash
python3 client.py
# 8 6
```

## 定期記録と停止 {#timer}

1. [summary.tql](/assets/examples/robotics/summary.tql) を `robotics/summary.tql` に保存し、手動で 1 回実行します。

```js
SQL("SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01'")
SQL("INSERT INTO RT_ARM_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/robotics/history.sql) で `SAMPLES=8` と `METRIC=6` を確認します。`RUN_AT` は実行時刻です。
3. 定期実行には [Timer](/ja/neo/timer/) で ID `check_robotics`、間隔 `@every 1m`、ファイル `robotics/summary.tql`
   を指定します。**自動起動をオフ**にして手動で開始します。
4. 2 周期後に次の SQL で実行時刻を確認し、タイマーを**停止**します。次の 1 分間に行が増えないことを確認し、作成したタイマーだけを削除します。

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_ARM_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

毎回サンプル全体を読み直すため、同じ値が続きます。停止後も履歴は残ります。運用前に検索範囲と履歴の保存期間を決めます。

[関連ショーケース](/ja/neo/showcases/robot_arm_digital_twin/) · [ほかの演習](/ja/neo/cookbook/)
