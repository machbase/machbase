---
type: dbms
title: Parquet に出力する
weight: 50
toc: true
description: 欠損値を含む整数列を、分析に必要な型を保ったまま Parquet に保存します。
nextstep: files/read/formats/parquet
aliases:
  - /dbms/dfe/formats/parquet/
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

別の SQL エンジンや分析ツールでも整数列として読みたい場合に適しています。この例では `v` に SQL NULL があっても整数型を維持します。結果は Zstd で圧縮した列指向のファイルです。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms/files/export/getting-started/#prepare-export) | `out.parquet` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms/files/export/types/#sensor-example) | `sensor.parquet` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.parquet` はすでにあります。
COPY を繰り返さず、[ファイルの再読み込み](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.parquet'
FORMAT PARQUET;
```

```text
id: int64    [1, 2, 3, 4]
v: int64     [10, null, 20, 0]
```

入力が 0 行ならスキーマだけを保存

## DFQ での再照会 {#read-the-file-with-dfq}

ファイルに整数型が宣言されているので、再度読み込むときは CSV の `type.v=LONG` や `null_values=NULL` を追加する必要はありません。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms/files/export/getting-started/#check-mixed-csv)と照合します。

Arrow が必要です。SQL NULL、DECIMAL の精度とスケール、UTC のナノ秒時刻を保持します。未対応の式の結果は、出力前に使用できるスカラー型に変換してください。

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

PyArrow から `v` を取り出すと、2 番目が `None` の 4 要素のリストになります。SQL の結果と照合してください。[検証用パッケージをインストール](/ja/dbms/files/export/formats/#check-all-eight-files)してから出力先で実行します。

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Parquet LIST は行と要素の有効性を区別します。PyArrow の `to_pylist()` で空リストと 2 種類の NULL を確認します。
フィールドのメタデータ `machbase.cardinality` は宣言上限です。

Machbase が記録した要素型と上限は READ が自動復元します。

ファイルのあるディレクトリで実行します。

```python
import pyarrow.parquet as pq

table = pq.read_table("sensor.parquet")
print(table.schema.field("a").metadata[b"machbase.cardinality"])
print(table["a"].to_pylist())
```

[Parquet の入力オプション](/ja/dbms/files/read/formats/parquet/) · [出力形式別の使い方](/ja/dbms/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms/files/export/types/)
