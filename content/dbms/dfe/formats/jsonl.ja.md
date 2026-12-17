---
type: docs
title: '13.4.4 JSONL'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfe/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

逐次処理用に1行に1オブジェクト.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csvの出力

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.jsonl'
FORMAT JSONL;
```

```text
{"id":1,"v":10}
{"id":2,"v":null}
{"id":3,"v":20}
{"id":4,"v":0}
```

0行 → 0バイト

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.jsonl',
              'format=jsonl', 'type.id=LONG', 'type.v=LONG');
```

期待値 → `4, 3, 30, 10`

SQL NULLはJSONのnullです。DECIMAL、DATETIME、バイナリはJSON文字列です。キーが各列を識別できるように別名を付けます。

UTF-8テキストの改行はLFです。
DECIMALは固定小数点、DATETIMEは小数部9桁のUTC ISO時刻、バイナリは小文字の16進数で表します。
不正なUTF-8や非有限の浮動小数点値は公開前にエラーになります。

## /srv/exportでPythonを使って確認

```python
import json
with open('out.jsonl', encoding='utf-8') as stream:
    rows = [json.loads(line) for line in stream]
values = [row['v'] for row in rows]
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.jsonl' FORMAT JSONL;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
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

フィールド `a` は数値配列です。`null` は配列全体が NULL、`[1,null,3]` は2番目の要素だけが NULL です。

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

保存したファイルの内容です。

```text
{"id":1,"a":[1,null,3]}
{"id":2,"a":[]}
{"id":3,"a":null}
{"id":4,"a":[1,2]}
```

[DFQ JSONL](/ja/dbms/dfq/formats/jsonl/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
