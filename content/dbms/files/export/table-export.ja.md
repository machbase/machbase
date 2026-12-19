---
type: dbms
title: 機器別の集計と元の測定値を出力する
weight: 90
toc: true
description: 機器ごとの平均を Parquet に保存し、元の 3 行と結合して分析用の CSV を作成します。
nextstep: files/export/conversion
aliases:
  - /dbms/dfe/table-export/
  - /dbms-9.0/dfe/table-export/
---

{{< dbms_since "v9.0.0" >}}

[はじめに](/ja/dbms/files/export/getting-started/) · [05-table-export.sql](/assets/dbms-9.0/dfe/sql/05-table-export.sql)

テーブルの作成権限があるテスト DB で、`events.csv` の 3 行を新しい VOLATILE テーブルに取り込みます。FROM_TIMESTAMP でエポックからのナノ秒を DATETIME に変換します。

`dfe_events` は VOLATILE テーブルです。サーバーを再起動した場合はデータが再度取り込まれているか確認してください。下の SQL と上のスクリプトは同じオブジェクトとファイルを作るため、どちらか一方だけを実行してください。

{{< dbms-path "測定ファイルと集計結果の結合" "events.csv" "dfe_events 3 行" "summary.parquet 2 行" "compared.csv 3 行" >}}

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

## 機器別に集計結果を保存する {#export-aggregates-by-device}

```sql
COPY (
    SELECT device_id, COUNT(*) AS samples, MIN(reading) AS min_v,
           MAX(reading) AS max_v, AVG(reading) AS avg_v
    FROM dfe_events GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/summary.parquet'
FORMAT PARQUET;
```

機器ごとに 1 行ずつ保存します。B の 0 も測定件数に含まれます。

| device_id | samples | min_v | max_v | avg_v |
|---|---:|---:|---:|---:|
| A | 2 | 10 | 20 | 15 |
| B | 1 | 0 | 0 | 0 |

## 機器と期間を指定して抽出する {#extract-data-for-a-device-and-time-range}

```sql
COPY (
    SELECT ts, reading AS temperature FROM dfe_events
    WHERE device_id = 'A' AND ts >= FROM_TIMESTAMP(1700000000000000000)
      AND ts < FROM_TIMESTAMP(1700000002000000000) ORDER BY ts
)
TO FILE '/srv/export/device-a.npy'
FORMAT NPY;
```

`device-a.npy` には A の測定値 10 と 20 が入ります。開始を含め終了を除くことで隣り合う期間の重複を防げます。TAG テーブルでは同じ条件にタグ名と基準時刻列を使います。

## 測定値と機器ごとの平均を結合する {#join-readings-with-the-average-for-each-device}

```sql
COPY (
    SELECT e.ts, e.device_id, e.reading, s.avg_v
    FROM dfe_events e JOIN READ('/srv/export/summary.parquet', 'format=parquet') s
    ON e.device_id = s.device_id ORDER BY e.ts
)
TO FILE '/srv/export/compared.csv'
FORMAT CSV;
```

`compared.csv` には元の 3 観測が残ります。機器ごとに 1 件を結合するため A の 2 行には両方とも平均 15 が付きます。結合先に同じ機器が 2 回出ると測定行も増えることがあるので、集計ファイルのキーを先に確認してください。

| device_id | reading | avg_v |
|---|---:|---:|
| A | 10 | 15 |
| A | 20 | 15 |
| B | 0 | 0 |

[S3 へのオブジェクト保存](/ja/dbms/files/export/s3/) · [HTTPS PUT](/ja/dbms/files/export/https/)

## テーブル全体の出力 {#export-the-entire-table}

```sql
COPY (SELECT * FROM dfe_events ORDER BY ts)
TO FILE '/srv/export/all.csv' FORMAT CSV;
```

## 特定のタグを HDF5 に出力 {#export-one-tag-to-hdf5}

別の TAG テーブルを作成します。A に該当する測定値が 1 件だけ保存されます。

```sql
CREATE TAG TABLE dfe_sensor (
    name VARCHAR(40) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO dfe_sensor VALUES ('A', FROM_TIMESTAMP(1700000000000000000), 10);
INSERT INTO dfe_sensor VALUES ('B', FROM_TIMESTAMP(1700000001000000000), 20);
COPY (SELECT name, time, value FROM dfe_sensor WHERE name = 'A' ORDER BY time)
TO FILE '/srv/export/tag-a.h5' FORMAT HDF5;
```

リモートの実習まで `dfe_events` を残しておきます。すべての実習が終わったら、自分が作成したテストテーブルだけを `DROP TABLE dfe_sensor` と `DROP TABLE dfe_events` で削除します。
