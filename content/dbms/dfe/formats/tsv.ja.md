---
type: docs
title: '13.4.2 TSV'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfe/formats/tsv/
---

{{< dbms_since "v9.0.0" >}}

コマンドライン向けのヘッダー付きタブ区切りテキスト.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csvの出力

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.tsv'
FORMAT TSV;
```

```text
"id"	"v"
1	10
2	NULL
3	20
4	0
```

0行 → ヘッダーのみ

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.tsv',
              'format=tsv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

期待値 → `4, 3, 30, 10`

SQL NULLは引用符なしで出力します。
`"NULL"`は文字列NULL、`""`は空文字列です。
引用されたフィールド内の二重引用符は2つ重ねます。
この例の再照会ではheaderとnull_valuesを指定します。

UTF-8テキストの改行はLFです。
DECIMALは固定小数点、DATETIMEは小数部9桁のUTC ISO時刻、バイナリは小文字の16進数で表します。
不正なUTF-8や非有限の浮動小数点値は公開前にエラーになります。

## /srv/exportでPythonを使って確認

```python
import pandas as pd
df = pd.read_csv('out.tsv', sep='\t', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.tsv' FORMAT TSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.tsv', 'format=tsv',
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
"id"	"a"
1	"[1,null,3]"
2	"[]"
3	NULL
4	"[1,2]"
```

[DFQ TSV](/ja/dbms/dfq/formats/tsv/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
