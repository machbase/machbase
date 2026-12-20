---
type: dbms
title: COPY TO FILE の構文と書き込みモード
weight: 20
toc: true
description: パス、形式、書き込みモードを指定する順序を確認し、ローカルファイルとリモートオブジェクトの上書き規則を比較します。
nextstep: files/export/formats
aliases:
  - /dbms/dfe/syntax/
  - /dbms-9.0/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

`COPY (SELECT …) TO FILE` は SELECT の結果をサーバーがアクセスできる 1 つのパスに書き込みます。テーブルに取り込む場合は [`COPY … FROM FILE`](/ja/dbms/sql/syntax/copy-syntax/#copy-from) を選びます。

{{< dbms-path "COPY TO FILE の記述順" "COPY (SELECT …)" "TO FILE 'パス'" "FORMAT" "必要なら MODE" "S3 の WITH" >}}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECT を括弧で囲み、サーバーパスまたは URI を 1 つだけ単一引用符で指定します。拡張子に関係なく FORMAT が出力形式を決めます。FORMAT、MODE、WITH の順に記述します。ε は省略可能な箇所です。

## 既存ファイルを残すか決める {#create-or-replace}

同じ名前のローカルファイルに繰り返し出力する場合は、バッチ番号や実行番号を付けて新しいパスにします。オブジェクトストレージで既存のバージョンを置き換える場合にだけ `MODE REPLACE` を検討してください。

| 宛先 | CREATE（既定） | REPLACE |
| --- | --- | --- |
| パスまたは file URI | 新規ファイルを作成 | 構文エラー |
| S3 URI | 条件付き作成 | 作成または置換 |
| HTTPS PUT | `If-None-Match: *` | 無条件 PUT |
| [ステージ](/ja/dbms/files/stage/quick-start/#export) | 新規作成のみ | 使用不可 |

`TO FILE '@SYS.REPORTS/avg.parquet'` には、書き込み可能なステージへの `WRITE` 権限が必要です。S3 ステージは登録したプロファイルを使用し、`WITH` では変更できません。次のオプションは S3 URI を直接指定した場合のものです。

WITH は S3 専用で、`WITH ('target.s3.profile=archive-writer')` のようにオプションを 1 つ指定します。
重複する列名は別名で区別し、未対応の型は CAST で変換します。列順は SELECT リストに従います。行順を固定する場合は ORDER BY に同順位を区別するキーも含めます。

## 1 行で出力を確認する {#single-row}

次の例は `id` 列だけを持つ `single.csv` を作成します。ヘッダーとデータ 1 行が保存されます。

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[ローカルファイルと file URI](/ja/dbms/files/export/local/) · [出力形式別の使い方](/ja/dbms/files/export/formats/) · [S3 へのオブジェクト保存](/ja/dbms/files/export/s3/) · [HTTPS PUT](/ja/dbms/files/export/https/)

## 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

整数と浮動小数点数の配列に対応します。DECIMAL 配列は対象外です。 [数値配列の保存と復元](/ja/dbms/files/export/types/#numeric-arrays) · [COPY / READ](/ja/dbms/files/export/formats/#array-formats)
