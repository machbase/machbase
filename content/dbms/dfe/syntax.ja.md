---
type: docs
title: '13.2 COPYの構文と保存モード'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECTを括弧で囲み、サーバーパスまたはURIを1つ単一引用符で指定します。拡張子に関係なくFORMATで形式を決めます。FORMAT、MODE、WITHの順に指定します。εは省略を示します。

| 宛先 | CREATE（既定） | REPLACE |
| --- | --- | --- |
| パスまたはfile URI | 新規作成 | 構文エラー |
| S3 | 条件付き作成 | 作成または置換 |
| HTTPS PUT | `If-None-Match: *` | 無条件PUT |

WITHはS3専用で、`WITH ('target.s3.profile=archive-writer')`のように1つのオプションを指定します。
重複する列名には別名を付け、未対応の型はCASTで変換します。
列順はSELECTリストに従います。
行順を固定するには同値を区別できるキーまでORDER BYに指定します。

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[13.3 ローカルファイルとfile URI](../local/) · [13.4 出力形式別の使い方](../formats/) · [13.6 S3へのオブジェクト保存](../s3/) · [13.7 HTTPS PUT](../https/)

## 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

整数と浮動小数点数の配列に対応します。DECIMAL 配列は対象外です。 [数値配列の保存と復元](../types/#numeric-arrays) ·
[COPY / READ](../formats/#array-formats)
