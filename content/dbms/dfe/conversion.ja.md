---
type: docs
title: '13.8 DFQとDFEによるファイル変換'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfe/conversion/
---

{{< dbms_since "v9.0.0" >}}

13.1の`mixed.csv`から始めます。DFQで入力を読み、COPYで選択した列を新しいファイルに保存します。テーブルを作らずに次の順で実行します。

[13.1 はじめに](../getting-started/) · [04-conversion.sql](/assets/dbms-9.0/dfe/sql/04-conversion.sql)

| DFQ → READ | DFE → COPY |
| --- | --- |
| CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5, MCAP, LeRobot | CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5 |

MCAPとLeRobotでは対応するスカラー項目を選びます。CSVを絞り込んでTSVに保存する例はこちらです。[13.3 ローカルファイルとfile URI](../local/)

## CSV → Parquet → JSON / JSONL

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

## Parquet → NPZ → HDF5 → NPY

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

最終結果は4、3、30、10です。`arrays_as_columns`でNPZの同じ位置の値を結合します。vをLONGに戻す前にNaNをNULLとして読み取ります。

## S3 → CSV / CSV → S3

[13.6 S3へのオブジェクト保存](../s3/) · [06-s3.sql](/assets/dbms-9.0/dfe/sql/06-s3.sql)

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

## 日時の精度

{{< dbms_since "v9.0.0" >}}

Parquet の TIME は time64[ns]、現地日時は型と精度を持つ ISO 文字列です。

[形式別の対応](../types/#file90)

## 数値配列の保存と復元 {#convert-array}

[配列の実習](../#array-lab)の `10-array-export.sql` で入力ファイルを用意します。いずれも ID 順に長さは 3、0、NULL、2 です。

### CSV → Parquet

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

### HDF5 → NPZ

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

### Parquet → CSV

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
