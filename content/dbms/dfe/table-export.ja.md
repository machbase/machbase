---
type: docs
title: '13.9 テーブルデータの抽出と分析結果の保存'
weight: 90
toc: true
aliases:
  - /dbms-8.9/dfe/table-export/
---

{{< dbms_since "v8.9.0" >}}

[13.1 はじめに](../getting-started/) · [05-table-export.sql](/assets/dbms-8.9/dfe/sql/05-table-export.sql)

テーブル作成権限のあるテストDBで`events.csv`の3行を新しいVOLATILEテーブルに取り込みます。FROM_TIMESTAMPでエポックナノ秒をDATETIMEに変換します。

```csv
device_id,t_ns,reading
A,1700000000000000000,10
A,1700000001000000000,20
B,1700000002000000000,0
```

```sql
CREATE VOLATILE TABLE dfe_events (
    device_id VARCHAR(20), ts DATETIME, reading DOUBLE
);

INSERT INTO dfe_events
SELECT device_id, FROM_TIMESTAMP(t_ns), reading
FROM READ('/srv/export/events.csv', 'format=csv', 'header=true',
          'type.device_id=VARCHAR', 'type.t_ns=LONG', 'type.reading=DOUBLE');
```

## 機器別の集計

```sql
COPY (
    SELECT device_id, COUNT(*) AS samples, MIN(reading) AS min_v,
           MAX(reading) AS max_v, AVG(reading) AS avg_v
    FROM dfe_events GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/summary.parquet'
FORMAT PARQUET;
```

2グループを保存します。Aは2件で平均15、Bは0が1件です。

## 機器と期間による抽出

```sql
COPY (
    SELECT ts, reading AS temperature FROM dfe_events
    WHERE device_id = 'A' AND ts >= FROM_TIMESTAMP(1700000000000000000)
      AND ts < FROM_TIMESTAMP(1700000002000000000) ORDER BY ts
)
TO FILE '/srv/export/device-a.npy'
FORMAT NPY;
```

開始を含み終了を除くことで隣接期間の重複を防ぎます。TAGテーブルでは同じ条件にタグ名と基準時刻の列を指定します。

## 測定値と機器平均の結合

```sql
COPY (
    SELECT e.ts, e.device_id, e.reading, s.avg_v
    FROM dfe_events e JOIN READ('/srv/export/summary.parquet', 'format=parquet') s
    ON e.device_id = s.device_id ORDER BY e.ts
)
TO FILE '/srv/export/compared.csv'
FORMAT CSV;
```

測定値と機器平均を並べた3行がCSVに保存されます。

[13.6 S3へのオブジェクト保存](../s3/) · [13.7 HTTPS PUT](../https/)

## テーブル全体の出力

```sql
COPY (SELECT * FROM dfe_events ORDER BY ts)
TO FILE '/srv/export/all.csv' FORMAT CSV;
```

## 特定のタグをHDF5に出力

別のTAGテーブルを作成します。Aの測定値1件だけを保存します。

```sql
CREATE TAG TABLE dfe_sensor (
    name VARCHAR(40) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO dfe_sensor VALUES ('A', FROM_TIMESTAMP(1700000000000000000), 10);
INSERT INTO dfe_sensor VALUES ('B', FROM_TIMESTAMP(1700000001000000000), 20);
COPY (SELECT name, time, value FROM dfe_sensor WHERE name = 'A' ORDER BY time)
TO FILE '/srv/export/tag-a.h5' FORMAT HDF5;
```

リモートの例が終わるまで`dfe_events`を残してください。
実習後は作成したテストテーブルだけを`DROP TABLE dfe_sensor`と`DROP TABLE dfe_events`で削除します。
