---
type: dbms-v2
title: JSON に出力する
weight: 30
toc: true
original: /ja/dbms/dfe/formats/json/
description: SELECT の結果を 1 つの JSON 配列にまとめ、別のアプリケーションで読み込みます。
nextstep: files/read/formats/json
---

{{< dbms_since "v9.0.0" >}}

1 文書として送る場合や、一覧全体を 1 回の要求で処理する場合に使います。各行が配列内のオブジェクトになります。1 行ずつ処理するなら [JSONL](/ja/dbms-v2/files/export/formats/jsonl/) を選んでください。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms-v2/files/export/getting-started/#prepare-export) | `out.json` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms-v2/files/export/types/#sensor-example) | `sensor.json` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.json` はすでにあります。
COPY を繰り返さず、[ファイルの再読み込み](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.json'
FORMAT JSON;
```

```json
[{"id":1,"v":10},{"id":2,"v":null},{"id":3,"v":20},{"id":4,"v":0}]
```

入力が 0 行なら `[]` の後に LF

## DFQ での再照会 {#read-the-file-with-dfq}

配列内の 2 番目のオブジェクトには `"v":null`、最後のオブジェクトには `"v":0` があり、数値の 0 と NULL を区別できます。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.json',
              'format=json', 'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms-v2/files/export/getting-started/#check-mixed-csv)と照合します。

SQL NULL は JSON の null です。DECIMAL、DATETIME、バイナリは JSON 文字列です。キーが各列を識別できるように別名を付けます。

UTF-8 テキストの改行は LF です。DECIMAL は固定小数点、DATETIME は秒の小数部 9 桁の UTC ISO 時刻、バイナリは小文字の 16 進数で出力します。
不正な UTF-8 や有限でない浮動小数点数は保存前にエラーになります。

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

`json.load` でファイル全体を読み込みます。2 番目の値は Python の `None` に変換されます。[検証用パッケージをインストール](/ja/dbms-v2/files/export/formats/#check-all-eight-files)してから、出力先ディレクトリで実行します。

```python
import json
with open('out.json', encoding='utf-8') as stream:
    rows = json.load(stream)
values = [row['v'] for row in rows]
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms-v2/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms-v2/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.json' FORMAT JSON;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.json', 'format=json',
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

オブジェクトの `a` フィールドには数値配列が入ります。`null` は配列全体が NULL、`[1,null,3]` は 2 番目の要素だけが NULL という意味です。

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

保存したファイルの内容です。

```text
[{"id":1,"a":[1,null,3]},{"id":2,"a":[]},{"id":3,"a":null},{"id":4,"a":[1,2]}]
```

[JSON の入力オプション](/ja/dbms-v2/files/read/formats/json/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms-v2/files/export/types/)
