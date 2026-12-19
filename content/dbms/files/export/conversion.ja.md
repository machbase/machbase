---
type: dbms
title: READ と COPY でファイル形式を変換する
weight: 80
toc: true
description: テーブルを作らずに必要な列を選択して分析用の形式に変換し、欠損値と時刻の精度を比較します。
nextstep: files/export/types
aliases:
  - /dbms/dfe/conversion/
  - /dbms-9.0/dfe/conversion/
---

{{< dbms_since "v9.0.0" >}}

サーバーの `/srv/export/mixed.csv` から始めます。テーブルを作らずに `READ` で入力を解析し、`COPY TO FILE` で必要な列を新しいファイルに保存します。
2 回目以降の変換では直前に作成したファイルを使います。

{{< dbms-path "スカラーデータの変換" "mixed.csv" "mixed.parquet" "mixed.npz" "mixed.h5" "mixed.npy" >}}

各段階で 4 行が返っても、NULL が数値 0 に変わると有効件数と平均が変わります。変換のたびに[全 4 行、有効測定値 3 件、合計 30、平均 10](/ja/dbms/files/export/getting-started/#check-mixed-csv)を確認します。

[はじめに](/ja/dbms/files/export/getting-started/) · [04-conversion.sql](/assets/dbms-9.0/dfe/sql/04-conversion.sql)

| DFQ → READ | DFE → COPY |
| --- | --- |
| CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5, MCAP, LeRobot | CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5 |

MCAP と LeRobot では、対応するスカラーフィールドを先に選びます。[CSV を絞り込んで TSV に保存](/ja/dbms/files/export/local/)することもできます。

## CSV → Parquet → JSON / JSONL {#csv--parquet--json--jsonl}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/mixed.parquet'
FORMAT PARQUET;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.json'
FORMAT JSON;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.jsonl'
FORMAT JSONL;
```

どちらのテキスト出力にも同じ 4 レコードが入っています。`mixed.json` は 1 個の配列、`mixed.jsonl` は 1 行ごとに 1 個のオブジェクトとして読み込みます。

## Parquet → NPZ → HDF5 → NPY {#parquet--npz--hdf5--npy}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npz'
FORMAT NPZ;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.npz',
                  'format=npz', 'arrays_as_columns=true',
                  'nan_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.h5'
FORMAT HDF5;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.h5',
                  'format=hdf5', 'group=/', 'nan_as_null=true',
                  'fill_value_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npy'
FORMAT NPY;

SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

最終結果は 4、3、30、10 です。`arrays_as_columns`で NPZ の同じ位置の値を結合します。v を LONG に戻す前に NaN を NULL として読み取ります。

## S3 → CSV / CSV → S3 {#s3--csv--csv--s3}

[S3 へのオブジェクト保存](/ja/dbms/files/export/s3/) · [06-s3.sql](/assets/dbms-9.0/dfe/sql/06-s3.sql)

最初の文は S3 の `events.parquet` を読み、機器別の平均をローカル CSV に保存します。[S3 保存実習](/ja/dbms/files/export/s3/#write-and-verify)を完了していれば結果は A と B の 2 行です。
2 番目の文はローカルの `mixed.csv` の 4 行を S3 に保存します。入力用は `source.s3.profile`、出力用は `target.s3.profile` です。
バケットとプロファイルは実習環境に合わせて変更してください。

```sql
COPY (
    SELECT device_id, AVG(reading) AS avg_v
    FROM READ('s3://sensor-archive/daily/events.parquet',
              'format=parquet', 'source.s3.profile=archive-writer')
    GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/remote-summary.csv'
FORMAT CSV;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE 's3://sensor-archive/daily/mixed.parquet'
FORMAT PARQUET
WITH ('target.s3.profile=archive-writer');
```

## 日時の精度 {#date-and-time-precision}

{{< dbms_since "v9.0.0" >}}

Parquet の TIME は time64[ns] です。タイムゾーンなしの TIMESTAMP は型と精度の情報を持つ ISO 文字列です。

[形式別の対応](/ja/dbms/files/export/types/#file90)

## 数値配列の保存と復元 {#convert-array}

[配列の実習](/ja/dbms/files/export/#array-lab)の `10-array-export.sql` で入力ファイルを用意します。
いずれも ID 順に長さは 3、0、NULL、2 です。

### CSV → Parquet {#csv--parquet}

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
        'header=true', 'null_values=NULL',
        'project.id=id', 'project.a=a',
        'type.a=DOUBLE[3]')
    ORDER BY id
)
TO FILE '/srv/export/from_csv.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_csv.parquet', 'format=parquet')
ORDER BY id;
```

### HDF5 → NPZ {#hdf5--npz}

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.h5', 'format=hdf5',
        'group=/')
    ORDER BY id
)
TO FILE '/srv/export/from_hdf5.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_hdf5.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

```python
from verify_arrays import numpy_rows
from pathlib import Path

print(list(numpy_rows(Path("/srv/export/from_hdf5.npz"))))
```

Python の例は [verify_arrays.py](/assets/dbms-9.0/dfe/python/verify_arrays.py) のあるディレクトリで実行します。

### Parquet → CSV {#parquet--csv}

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.parquet', 'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/from_parquet.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_parquet.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```
