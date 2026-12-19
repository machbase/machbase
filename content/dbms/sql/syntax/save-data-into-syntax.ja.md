---
type: dbms
title: SAVE DATA INTO
weight: 100
toc: true
description: 既存の CSV 出力スクリプトでヘッダー、区切り文字、引用符、文字コードを指定します。出力ファイルは DB サーバー上に作成されます。
aliases:
  - /dbms/reference/sql/syntax/save-data-into-syntax/
  - /dbms-9.0/reference/sql/syntax/save-data-into-syntax/
---

{{< dbms_since "v8.5.0" >}}

検索結果を出力する前に**どの列をどの順で渡すか**を決めます。レポートで列名が必要なら `HEADER ON` を指定し、値にカンマが含まれるならファイルを読むツールとフィールドの引用規則を合わせてください。別形式や S3 への出力には[9.0 の COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-to)を使います。

## 構文 {#syntax}

```text
SAVE DATA INTO 'file_path'
    [HEADER { ON | OFF }]
    [{ FIELDS | COLUMNS }
        [TERMINATED BY 'char']
        [ENCLOSED BY 'char']
    ]
    [ENCODED BY coding_name]
    AS select_query
```

## オプション {#options}

| オプション | デフォルト値 | 説明 |
|------|--------|------|
| `HEADER { ON \| OFF }` | OFF | 先頭行に列名を出力するかどうか |
| `TERMINATED BY 'char'` | `,` | フィールド区切り文字 |
| `ENCLOSED BY 'char'` | `"` | フィールドの引用文字 |
| `ENCODED BY coding_name` | UTF8 | 出力ファイルのエンコーディング |

対応する文字コードは `UTF8`、`MS949`、`KSC5601`、`EUCJP`、`SHIFTJIS`、`BIG5`、`GB231280` です。

## 例 {#examples}

各例は独立しています。ファイル名、テーブル名、時刻列は実際の環境に合わせ、既存の出力ファイルを確認してください。

```sql
-- 基本的なCSV保存
SAVE DATA INTO '/tmp/result.csv' AS SELECT * FROM sensor_log;

-- ヘッダーを含め、セミコロンで区切る
SAVE DATA INTO '/tmp/output.csv'
    HEADER ON
    FIELDS TERMINATED BY ';'
    AS SELECT name, time, value FROM sensor_log WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- 区切り文字と引用文字を指定
SAVE DATA INTO '/tmp/export.csv'
    HEADER ON
    FIELDS TERMINATED BY ';' ENCLOSED BY '\''
    ENCODED BY MS949
    AS SELECT * FROM t1 WHERE i1 > 100;

-- TAGテーブルのデータをエクスポート
SAVE DATA INTO '/tmp/tag_export.csv'
    HEADER ON
    AS SELECT name, time, value
         FROM sensor_tag
        WHERE name = 'TEMP-01'
          AND time BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
                       AND TO_DATE('2024-01-02', 'YYYY-MM-DD')
        ORDER BY time;
```

## 注意事項 {#notes}

- ファイルパスは Machbase サーバープロセスが書き込める場所を指定してください。
- 出力先にファイルが存在するとエラーになり、既存ファイルは変更しません。別のファイル名を指定するか、既存ファイルを移動してから再実行してください。
- SELECT 結果がない場合、空のファイルやヘッダーのみのファイルが生成される場合があります。
- ファイルパスへのアクセス権がなければエラーを返します。

## 関連ドキュメント {#related-documentation}

- [LOAD DATA INFILE 構文](/ja/dbms/sql/syntax/load-data-infile-syntax/) — ファイルからテーブルへのデータ取り込み

## 用途別 SQL の選択 {#choose-sql-for-each-data-transfer-task}

{{< dbms_since "v9.0.0" >}}

| 目的 | SQL |
| --- | --- |
| 外部ファイルの照会 | [READ](/ja/dbms/sql/syntax/read-syntax/) |
| 選択行の取り込み | `INSERT … SELECT … FROM READ(...)` |
| サーバー上の CSV の入出力 | `SAVE DATA INTO` で出力し、[LOAD DATA INFILE](/ja/dbms/sql/syntax/load-data-infile-syntax/)で入力 |
| テーブルへの直接入力 | [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) |
| 8 形式への出力 | [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/) |
| ファイル変換 | `COPY (SELECT … FROM READ(...)) TO FILE …` |
| DB のバックアップ | [BACKUP](/ja/dbms/sql/syntax/backup-restore-mount-syntax/) |

`COPY TO FILE` は 1 つの SELECT の結果を保存します。サーバーの DB 復旧に使うイメージについては[バックアップと復元のガイド](/ja/dbms/operations/admin/backup-restore-mount/)に従ってください。

[DFE](/ja/dbms/files/export/)
