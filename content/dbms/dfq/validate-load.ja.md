---
type: docs
title: '12.13 ロード前の検証とエラー行の再処理'
weight: 130
toc: true
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では `VALIDATE COPY` でロード前にファイルを検査できます。
5 件のうち正常な 2 件を先に登録し、誤りのある 2 件だけを修正して追加します。
重複 1 件は除きます。

空の実習用スキーマで同じ接続を使います。CSV をサーバーが読める場所に置き、`/srv/dfq/` をそのパスに変更します。検証にもファイル読み取り権限と対象の INSERT 権限が必要です。

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) · [sensors-fixed.csv](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) · [validate.sql](/assets/dbms-9.0/dfq/validation/validate.sql) · [load.sql](/assets/dbms-9.0/dfq/validation/load.sql)

## 1. 入力ファイルの準備 {#prepare}

`validate.sql` でテーブルを作成して検証し、手順 4 から `load.sql` を 1 文ずつ実行します。ファイルの内容は下記 SQL と同じなので重複実行を避けます。

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

ファイルの列順は LABEL、ID、テーブルは ID、LABEL です。
`BY NAME` でヘッダーに合わせます。
自動推論では `bad` により ID が文字列になる場合があるため LONG を指定します。

```sql
CREATE TRANSACTION TABLE ZZ_SENSOR (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(4)
);
```

## 2. 書き込まずに検証 {#validate}

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT COUNT(*) FROM ZZ_SENSOR;
```

結果の 1 行で次の項目を確認します。対象テーブルは 0 行のままです。

| STATUS | APPLY_STATUS | READ_REJECTED | SELECT_ROWS | TARGET_REJECTED | VALID_ROWS | REJECTED_ROWS | INSERTED_ROWS |
|---|---|---:|---:|---:|---:|---:|---:|
| INVALID | NOT_APPLIED | 1 | 4 | 2 | 2 | 3 | 0 |

## 3. 修正する行を探す {#locate}

```sql
SELECT ERROR_NO, ERROR_STAGE, SOURCE_ROW, START_LINE, SELECT_ROW,
       COLUMN_NAME, REASON, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
ORDER BY ERROR_NO;
```

| START_LINE | SOURCE_ROW | SELECT_ROW | ERROR_STAGE | REASON |
|---:|---:|---:|---|---|
| 3 | 1 | 2 | CONVERT | VALUE_TOO_LONG |
| 4 | 2 | NULL | READ | INVALID_NUMBER |
| 5 | 3 | 3 | INSERT | DUPLICATE_KEY |

- 3 行目の `longer` は 6 バイトです。LABEL の上限は 4 バイトです。
- 4 行目の `bad` は LONG として読めないため SELECT の結果に入りません。
- 5 行目の ID 1 は 2 行目と重複します。`DUPLICATE_SOURCE=INPUT`、`CONFLICT_SELECT_ROW=1` は最初の正常な入力との衝突です。`TARGET` は対象に既存のキーがある場合です。

原因別の件数も確認します。次の検証やエラー収集付きロードの前に必要な詳細を保存します。

```sql
SELECT ERROR_STAGE, COLUMN_NAME, REASON, ERROR_COUNT
FROM V$INSERT_ERROR_SUMMARY
ORDER BY ERROR_COUNT DESC, REASON;
```

## 4. 正常な行を先にロード {#load}

**ここから実際に書き込みます。
** 部分ロードを許可する場合だけ実行します。
`on_error=skip` は CSV の読み取りエラー、`ON ERROR IGNORE` は対象行のエラーをスキップします。

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR', 'on_error=skip')
BY NAME ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, SELECT_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

自動コミットでは `PARTIAL_SUCCESS`、`COMMITTED` です。ID 1 と 3 だけが保存され、3 件が拒否されます。

## 5. 修正した 2 行を再検証 {#retry}

元データで正しい ID が 4 と確認できたとします。ID 2 の値も修正し、重複行を除いた `sensors-fixed.csv` を用意します。

```csv
label,id
long,2
abc,4
```

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

`STATUS=VALID`、`VALID_ROWS=2`、`REJECTED_ROWS=0` を確認してから進みます。

## 6. 修正ファイルをロードして確認 {#verify}

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

| ID | LABEL |
|---:|---|
| 1 | ok |
| 2 | long |
| 3 | z |
| 4 | abc |

最後は既定のロードなので `V$INSERT_RESULT` には手順 5 の結果が残ります。
挿入件数と対象の照会で確認します。
LOG や TAG に元ファイルを再投入すると観測値が重複する場合があります。

[VALIDATE](../../reference/sql/syntax/validate/) · [COPY FROM](../../reference/sql/syntax/copy-syntax/#copy-from) · [V$INSERT_ERRORS](../../reference/system-catalog/virtual-table-full/#insert-errors) · [CSV](../formats/csv/#empty-load)
