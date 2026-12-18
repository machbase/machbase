---
type: dbms-v2
toc: true
title: SELECT · 入力、条件、集計、並べ替え
weight: 1
description: 温度 3 件を読み、必要な行だけを残して平均と最大値を計算します。
---

{{< dbms_since >}}

[最初のセンサー記録](/ja/dbms-v2/getting-started/first-sensor/)で `V2_TEMPS` を作成し、`motor-A` の温度 3 件を入れた後、同じ接続で確認します。すでに 31、35、34°C を入力した場合は再投入しないでください。前の実習の最後に `DROP TABLE` を実行した場合は、作成と入力からやり直します。ここでは時系列共通実習の `TS13_` テーブルは使いません。

## 時間範囲で入力を絞る {#filter-by-time-range}

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
ORDER BY time;
```

開始時刻を含み、終了時刻は除きます。10 時ちょうどの 31°C は開始前です。

| 名前 | 時刻 | 温度 |
|---|---|---:|
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |
次の区間を 10 時 00 分 30 秒から取得すると、境界時刻のデータを二重に数えずに済みます。

## センサーごとに行をまとめる {#summarize-rows-by-sensor}

```sql
SELECT name, COUNT(*) AS n, AVG(value) AS mean_value, MAX(value) AS peak
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
GROUP BY name
ORDER BY name;
```

| name | n | mean_value | peak |
|---|---:|---:|---:|
| motor-A | 2 | 34.5 | 35 |

`GROUP BY name` を使い、同じセンサーの 2 行を 1 行にまとめます。平均は `(35 + 34) ÷ 2 = 34.5`、最高温度は 35 です。`COUNT(*)` は入力行を数え、`AVG` と `MAX` は NULL 以外の測定値を使います。観測を残して各行に平均を付ける場合は[ウィンドウ関数](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)、共通の時間区間で集計する場合は [SAMPLE BY](/ja/dbms-v2/query/sample/) を選びます。

[SELECT の構文全体](/ja/dbms-v2/sql/syntax/select-syntax/)を確認してください。[実習の後片付け用 SQL](/assets/dbms-v2/start/finish-sensor.sql) は `V2_TEMPS` を削除します。温度 3 件を使うほかの実習も終えてから 1 回だけ実行してください。
