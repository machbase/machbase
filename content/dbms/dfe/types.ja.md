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
