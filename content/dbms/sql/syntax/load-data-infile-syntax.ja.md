---
type: dbms
title: LOAD DATA INFILE
weight: 130
toc: true
description: DB サーバー上の CSV を既存の文字列型の列に取り込むか、先頭行を基にテーブルを作成します。
aliases:
  - /dbms/reference/sql/syntax/load-data-infile-syntax/
  - /dbms-9.0/reference/sql/syntax/load-data-infile-syntax/
---

{{< dbms_since "v8.5.0" >}}

| ファイルと目的 | 適した方法 |
|---|---|
| サーバー上のテキストファイルを 1 行ずつ入力 | このページの `LOAD DATA INFILE` |
| ローダーの実行ホストにファイルがある | [machloader](/ja/dbms/reference/command-line-tools/machloader/) |
| 形式と対象を指定して入力前に検証 | 9.0 Standard の[VALIDATE COPY](/ja/dbms/sql/syntax/validate/) |
| ヘッダーで列を対応付けてテーブルに取り込む | 9.0 Standard の[COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) |

## 構文 {#syntax}

{{< sql_syntax name="load" >}}

```text
LOAD DATA INFILE 'file_path' INTO TABLE table_name
    [TABLESPACE tablespace_name]
    [AUTO { BULKLOAD | HEADUSE | HEADUSE_ESCAPE }]
    [{ FIELDS | COLUMNS } [TERMINATED BY 'char'] [ENCLOSED BY 'char']]
    [LINES TERMINATED BY 'char']
    [TRIM { ON | OFF }]
    [IGNORE number LINES]
    [MAX_LINE_LENGTH number]
    [ENCODED BY coding_name]
    [ON ERROR { STOP | IGNORE }]
```

## オプション {#options}

| オプション | 説明 |
|------|------|
| `AUTO BULKLOAD` | 1 行全体を 1 つの列に入力 |
| `AUTO HEADUSE` | 最初の行の列名でテーブルを自動作成して入力 |
| `AUTO HEADUSE_ESCAPE` | `HEADUSE` と同じ。ただし予約語・特殊文字を `_` に置換 |
| `TERMINATED BY 'char'` | フィールド区切り文字（デフォルト `,`） |
| `ENCLOSED BY 'char'` | フィールド引用符（デフォルト `"`） |
| `LINES TERMINATED BY 'char'` | レコード区切り文字 |
| `TRIM { ON \| OFF }` | 列の前後の空白を除去するか（デフォルト ON） |
| `IGNORE number LINES` | 最初の N 行を無視（ヘッダーのスキップなど） |
| `MAX_LINE_LENGTH number` | 1 行の最大長（既定値 512 KB） |
| `ENCODED BY coding_name` | ファイルのエンコーディング（デフォルト UTF8） |
| `ON ERROR STOP\|IGNORE` | エラー時に停止または無視（デフォルト STOP） |

対応する文字コードは `UTF8`、`MS949`、`KSC5601`、`EUCJP`、`SHIFTJIS`、`BIG5`、`GB231280` です。

## 例 {#examples}

各文は異なる入力ファイルを使う独立した例です。対象が準備できている文だけを選びます。ヘッダーを飛ばすには `IGNORE 1 LINES`、入力エラーを飛ばすには文末に `ON ERROR IGNORE` を指定します。

```sql
-- 基本のCSVファイル入力（区切り: ,  引用符: "）
LOAD DATA INFILE '/tmp/sensor_data.csv' INTO TABLE sensor_log;

-- ヘッダー1行を無視し、;区切りのファイルを入力
LOAD DATA INFILE '/tmp/data.csv' INTO TABLE sample_data
    FIELDS TERMINATED BY ';' ENCLOSED BY '\''
    IGNORE 1 LINES
    ON ERROR IGNORE;

-- AUTO BULKLOAD: 各行を単一列に入力（テーブルを自動作成）
LOAD DATA INFILE '/tmp/raw.txt' INTO TABLE raw_table AUTO BULKLOAD;

-- AUTO HEADUSE: 最初の行を列名としてテーブルを自動作成し、入力
LOAD DATA INFILE '/tmp/data_with_header.csv' INTO TABLE auto_table AUTO HEADUSE;

-- エンコーディングの指定
LOAD DATA INFILE '/tmp/korean_data.csv' INTO TABLE Korean_table ENCODED BY MS949;
```

## 注意事項 {#considerations}

- `AUTO` オプションを使用しない場合、対象テーブルのすべての列は `VARCHAR` または `TEXT` 型である必要があります。
- ファイルパスは、Machbase サーバープロセスがアクセスできるパスである必要があります。
- 取り込み中にエラーが発生しても、入力済みの行はロールバックされません。
- 大きなファイルでは並列入力やエラー行ファイルが必要かを検討し、[machloader の失敗行の処理](/ja/dbms/troubleshooting/item/#failure-csv-import)と比較します。
- この文の `ON ERROR IGNORE` に[VALIDATE と INSERT SELECT の診断ビュー](/ja/dbms/sql/syntax/validate/#apply)の動作をそのまま当てはめないでください。

## machloader との比較 {#comparison-with-machloader}

| 項目 | LOAD DATA INFILE | machloader |
|------|-----------------|------------|
| 並列処理 | 未対応 | サポート |
| 実行方法 | SQL 文 | コマンドラインツール |
| 用途 | 少量データ、スクリプト内での使用 | 大量の一括取り込み |

## 関連文書 {#related-documentation}

- [SAVE DATA INTO 構文](/ja/dbms/sql/syntax/save-data-into-syntax/) — SELECT 結果をファイルに保存

## DFQ / DFE {#dfq--dfe}

{{< dbms_since "v9.0.0" >}}

行を絞って取り込むには、対応するテーブルで `INSERT … SELECT … FROM READ(...)` を使います。ファイルへの出力には `COPY (SELECT ...) TO FILE` を使います。

[DFQ](/ja/dbms/files/read/analysis-load/)・[DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)

## 時差付きの入力 {#input-with-offsets}

{{< dbms_since "v9.0.0" >}}

まず Z と明示した時差を確認します。時差のない DATETIME は入力セッションの地域に従います。自動認識で .1 は 100 ミリ秒です。

[ISO 8601](/ja/dbms/sql/functions/datetime/#iso90)
