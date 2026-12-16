---
type: docs
title: '13.5 データ型とNULLの処理'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfe/types/
---

{{< dbms_since "v9.0.0" >}}

NULLを含む列やDECIMALの精度を保持するにはParquetを選びます。テキストで交換するときはNULL表現、タイムゾーン、バイナリの符号化を確認します。

UTF-8テキストの改行はLFです。
DECIMALは固定小数点、DATETIMEは小数部9桁のUTC ISO時刻、バイナリは小文字の16進数で表します。
不正なUTF-8や非有限の浮動小数点値は公開前にエラーになります。

## CSV / TSV

SQL NULLは引用符なしで出力します。
`"NULL"`は文字列NULL、`""`は空文字列です。
引用されたフィールド内の二重引用符は2つ重ねます。
この例の再照会ではheaderとnull_valuesを指定します。

## JSON / JSONL

SQL NULLはJSONのnullです。DECIMAL、DATETIME、バイナリはJSON文字列です。キーが各列を識別できるように別名を付けます。

## NPY, NPZ, HDF5

[mixed.csv](../getting-started/) · vにNULLがあるためfloat64に昇格します。nan_as_null=trueでNULLを復元します。通常のNaNも欠損扱いになります。NULLを含む文字列にはParquetを使用してください。

| SQL型 | 保存規則 |
| --- | --- |
| 整数 | NULLがなければ幅と符号を保持します。NULLがあれば全有効値をfloat64で正確に表せる必要があります。 |
| FLOAT, DOUBLE | 幅を保持します。NaNとSQL NULLの混在はエラーです。 |
| DATETIME | NumPy → `datetime64[ns]`, NaT / HDF5 → UTC epoch INT64 ns, `units`, `_FillValue` |
| VARCHAR, TEXT, DECIMAL | NumPyは固定幅Unicode、HDF5は可変長UTF-8です。DECIMALは固定小数点文字列で、NULLはエラーです。 |
| BINARY | NumPyは固定長、HDF5は可変長バイト配列です。NULLはエラーです。 |

NULLと同じ列にある場合、`9007199254740993`は正確に変換できず失敗し、`9007199254740994`は成功します。
最終行で初めてNULLが現れても先行する値を検査します。
行を除外してよいときだけWHERE v IS NOT NULLを使用します。

[READ](/ja/dbms/dfq/read-options/) · [13.4 出力形式別の使い方](../formats/) · [13.8 DFQとDFEによるファイル変換](../conversion/)

### 配列の要素を HDF5 の別々の列に保存する {#hdf5-array}

[READ](../../dfq/read-options/#typed-numeric-array) は HDF5 の数値配列を SQL ARRAY として読み取れます。
COPY で `DOUBLE[3]` 列全体を HDF5 に直接保存すると `ERR-02849` が発生します。

3軸の測定値を個別に保存するには、`A[0]` のように配列名の後ろに0始まりの添字を指定します。
各行を識別するために `ID` も保存します。未使用のテーブル名とサーバーが書き込める新規ファイルのパスを指定してください。

```sql
CREATE LOG TABLE DOC_AXES (ID INTEGER, A DOUBLE[3]);
INSERT INTO DOC_AXES VALUES (1, [1,10,100]);
INSERT INTO DOC_AXES VALUES (2, [2,20,200]);
INSERT INTO DOC_AXES VALUES (3, [3,30,300]);

COPY (
    SELECT ID, A[0], A[1], A[2]
    FROM DOC_AXES
)
TO FILE '/tmp/doc_axes.h5' FORMAT HDF5;
```

ファイルには `ID` と3つの DOUBLE 列が作成されます。別名を省略したため、`A[0]` がそのまま列名になります。
読み戻すときは `"A[0]"` のように列名全体を二重引用符で囲みます。

```sql
SELECT ID, "A[0]", "A[1]", "A[2]"
FROM READ('/tmp/doc_axes.h5', 'format=hdf5', 'group=/')
ORDER BY ID;

DROP TABLE DOC_AXES;
```

| ID | `A[0]` | `A[1]` | `A[2]` |
|---:|---:|---:|---:|
| 1 | 1 | 10 | 100 |
| 2 | 2 | 20 | 200 |
| 3 | 3 | 30 | 300 |

選択した要素の値は保持されますが、元の配列の構造と長さはファイルに残りません。
要素が2つの行では `A[2]` は NULL です。行ごとに長さが異なる場合は出力する位置を事前に確認してください。

## ファイルでの型の保持 {#file90}

{{< dbms_since "v9.0.0" >}}

| SQL | CSV, TSV, JSON, JSONL | Parquet | NPY, NPZ | HDF5 |
|---|---|---|---|---|
| BOOLEAN | true / false | bool | bool | enum |
| DATE | YYYY-MM-DD | date32 | datetime64[D] | ISO |
| TIME | HH:mm:ss.fffffffff | time64[ns] | timedelta64[ns] | ISO |
| TIMESTAMP WITHOUT TIME ZONE | YYYY-MM-DD HH:mm:ss.fffffffff | ISO + metadata | Unicode | ISO + metadata |

Standard Edition で Parquet に保存して読み戻します。サーバーで書き込み可能な未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at,
             CAST('2024-02-29 09:30:00' AS TIMESTAMP WITHOUT TIME ZONE) AS booked)
TO FILE '/tmp/doc90_schedule.parquet' FORMAT PARQUET;
SELECT * FROM READ('file:///tmp/doc90_schedule.parquet');
```

結果は `true`、`2024-02-29`、`09:30:00.123456789`、`2024-02-29 09:30:00.000000000` です。予約日時には時差が付きません。NULL
を含む BOOLEAN は NumPy と HDF5 で 0、1、NaN として保存します。
