---
type: dbms
title: "ポンプ振動の変化量と区間統計"
weight: 35
toc: true
description: "8 件を保存し、直前値との差、4 秒平均、最大値を比べます。"
---

{{< dbms_since "v9.0.0" >}}

**単体サーバー**で実行できます。[DBMS をインストール](/ja/dbms/operations/install/)して
[演習用 DB に接続](/ja/dbms/getting-started/quick-start/#connect)します。Neo の導入は不要です。
1 秒ごとの振動速度から変化量と区間統計を求めます。

## 1. 測定値を設計する {#model}

| 列 | 保存内容 | 理由 |
|---|---|---|
| NAME | `PUMP_07` | 同じ設備の測定に同じタグ名を使います。 |
| TIME | `DATETIME BASETIME` | センサーの測定時刻で範囲を絞ります。 |
| VALUE | `DOUBLE SUMMARIZED` | 振動速度（mm/s）を小数で保存します。 |

測定履歴には [TAG](/ja/dbms/tables/tag/)、停止警報などのイベントには [LOG](/ja/dbms/tables/log/) を使います。
[元の CSV](/assets/industrial/pump.csv) は Unix ミリ秒です。SQL では 1,000,000 倍したナノ秒の整数を
[FROM_TIMESTAMP](/ja/dbms/sql/functions/from-timestamp/) に渡します。最初の測定は 2026-01-01 00:00:00 UTC です。

## 2. 入力して件数を確認する {#load}

[準備用 SQL](/assets/industrial/pump.sql) または次の例を空の演習用 DB で 1 回だけ実行します。
`EDGE_PUMP` がある場合は列とタグを確認してください。同じサーバーで [Neo の収集演習](/ja/neo/ingestion/)を済ませた場合は最後のクエリだけを実行します。
同名の別テーブルがある場合は演習用 DB を切り替えます。

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225600000000000), 2.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225601000000000), 2.4);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225602000000000), 2.3);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225603000000000), 7.8);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225604000000000), 4.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225605000000000), 2.5);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225606000000000), 2.2);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225607000000000), 2.6);
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

`N=8`、`LOW_V=2.1`、`PEAK=7.8`、`MEAN_V=3.25` を確認します。
この演習では [TABLE_FLUSH](/ja/dbms/sql/syntax/execute-procedure-syntax/#table_flush) で入力バッファーをフラッシュします。
大量入力は [Append と入力方法](/ja/dbms/ingestion/)を参照してください。

## 3. 急上昇の幅と 4 秒集計を比べる {#compare}

[分析用 SQL](/assets/industrial/pump-check.sql) のサブクエリで [LAG](/ja/dbms/sql/syntax/window-function-over-syntax/) を使って
直前値を取得し、外側のクエリで差を計算します。最初の行には直前値がないため `DELTA` は NULL です。

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE,
       VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
)
ORDER BY TIME;

SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

3 秒時点で 2.3 から 7.8 に **5.5 mm/s 上昇**し、4 秒時点で 4.1 に下がります。
各区間は開始を含み、終了を含みません。

| 経過時間 | 件数 | 平均 | 最大値 |
|---|---:|---:|---:|
| 0 秒以上 4 秒未満 | 4 | 3.65 | 7.8 |
| 4 秒以上 8 秒未満 | 4 | 2.85 | 4.1 |

{{< pump-signal >}}

## 4. 次の作業と後片付け {#finish}

急上昇を見落とさないように平均と最大値を一緒に確認します。繰り返す集計は [ROLLUP](/ja/dbms/tables/rollup/)、
保存期間は[データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/)を確認します。
[バックアップと復元](/ja/dbms/operations/admin/backup-restore-mount/)後には手順 2 の件数と最大値を再確認します。

[Neo ダッシュボード](/ja/neo/visualization/)を作る場合はテーブルを残します。
サーバーが異なる場合は Neo 側の空の演習用 DB にも準備用 SQL を 1 回実行します。
すべての演習終了後、自分が作成した演習用テーブルと確認できた場合だけ `DROP TABLE EDGE_PUMP;` を使います。
