---
type: dbms-v2
title: CSV に出力する
weight: 10
toc: true
original: /ja/dbms/dfe/formats/csv/
description: 2 列のデータをカンマ区切りで保存し、再度読み込んで NULL、空文字列、数値の 0 を区別します。
nextstep: files/read/formats/csv
---

{{< dbms_since "v9.0.0" >}}

表計算ソフトやテキストエディターとのデータ交換に使います。受け取り側が引用符を無視すると `NULL` と `"NULL"` の扱いが変わります。あらかじめ [NULL の表記](/ja/dbms-v2/files/export/types/#csv--tsv)を決めてください。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms-v2/files/export/getting-started/#prepare-export) | `out.csv` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms-v2/files/export/types/#sensor-example) | `sensor.csv` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.csv` はすでにあります。
COPY を繰り返さず、[読み直し](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.csv'
FORMAT CSV;
```

```text
"id","v"
1,10
2,NULL
3,20
4,0
```

入力が 0 行ならヘッダーだけを保存

## DFQ での再照会 {#read-the-file-with-dfq}

2 行目の `NULL` は引用符がなく欠損値を表します。4 行目の 0 は有効な測定値です。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms-v2/files/export/getting-started/#check-mixed-csv)と照合します。

SQL NULL は引用符で囲みません。`"NULL"` は文字列 NULL、`""` は空文字列です。引用フィールド内の二重引用符は 2 つ重ねます。
この例を読み直すときは header と null_values を指定します。

UTF-8 テキストの改行は LF です。DECIMAL は固定小数点、DATETIME は秒の小数部 9 桁の UTC ISO 時刻、バイナリは小文字の 16 進数で出力します。
不正な UTF-8 や有限でない浮動小数点数は保存前にエラーになります。

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

pandas で分析するファイルは `out.csv` です。下のコードは `NULL` を欠損値として読みます。引用された文字列 `"NULL"` も区別したい場合は、元の引用規則を保持できるツールで照合してください。
[検証用パッケージをインストール](/ja/dbms-v2/files/export/formats/#check-all-eight-files)してから、出力ファイルのあるディレクトリで実行します。

```python
import pandas as pd
df = pd.read_csv('out.csv', sep=',', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms-v2/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms-v2/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

配列は引用符で囲んだ JSON 配列です。配列全体が NULL の場合は引用符なしの `NULL` です。ヘッダーを読み、`null_values=NULL` を指定します。

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

保存したファイルの内容です。

```text
"id","a"
1,"[1,null,3]"
2,"[]"
3,NULL
4,"[1,2]"
```

[CSV の入力オプション](/ja/dbms-v2/files/read/formats/csv/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms-v2/files/export/types/)
