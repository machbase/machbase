---
type: dbms
title: 取込前の検証とエラー行の再処理
weight: 60
toc: true
description: 入力ファイルの 5 行のうち 2 行を先に保存し、誤りのある 2 行を修正して、重複する 1 行を除きます。
aliases:
  - /dbms/dfq/validate-load/
---

{{< dbms_since "v9.0.0" >}}

共有ファイルでも `VALIDATE COPY` の直後に同じ接続で `V$INSERT_RESULT` と `V$INSERT_ERRORS` を確認します。[ステージの 3 行を検証する実習](/ja/dbms/files/stage/quick-start/#load)で有効行と挿入行を比較できます。

下の図で検証と取込を順に選択してください。同じファイルを読んでも実際に書き込む件数は変わります。

{{< dbms-lab "validate" "エラーの段階別に件数を比較" >}}

> 実習では 1 つの接続を維持します。別の接続から `V$INSERT_ERRORS` を照会しても、直前の検証で起きたエラーは表示されません。
> 個別の `machsql -f` 呼び出しを繰り返さず、診断まで同じセッションで完了してください。

空の実習用スキーマで同じ接続を使います。CSV をサーバーが読める場所に置き、`/srv/dfq/` をそのパスに変更します。検証にもファイル読み取り権限と対象の INSERT 権限が必要です。

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) · [sensors-fixed.csv](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) · [validate.sql](/assets/dbms-9.0/dfq/validation/validate.sql) · [load.sql](/assets/dbms-9.0/dfq/validation/load.sql)

## 1. 入力ファイルの準備 {#prepare}

[CSV エラーの特定](/ja/dbms/cookbook/validate-csv/)で検査済みなら、手順 1～3 を飛ばし、同じ接続で[手順 4](#load)に進みます。

初めての場合は `validate.sql` で実習テーブルを作成し、検査します。`load.sql` は手順 4 から 1 文ずつ実行します。どちらも以下の SQL をまとめたものなので、同じ手順を 2 回実行しないでください。

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

ファイルの列順は LABEL、ID、テーブルは ID、LABEL です。 `BY NAME` でヘッダーに合わせます。自動推論では `bad` により ID が文字列になる場合があるため LONG を指定します。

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

検証結果の 1 行で次の項目を確認します。格納先テーブルはまだ 0 行です。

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

**ここから実際に書き込みます。 ** 部分ロードを許可する場合だけ実行します。 `on_error=skip` は CSV の読み取りエラー、`ON ERROR IGNORE` は対象行のエラーをスキップします。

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

## 5. 修正した 2 行を再検査する {#retry}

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

最後は既定のロードなので `V$INSERT_RESULT` には手順 5 の結果が残ります。挿入件数と対象の照会で確認します。LOG や TAG に元ファイルを再投入すると観測値が重複する場合があります。

## 実習を終えたら {#cleanup}

結果を照合してから、自分がこの実習で作成したテーブルだけを削除します。ファイルが残っていれば、テーブルを作り直して取り込むことで再び実習を始められます。

```sql
DROP TABLE ZZ_SENSOR;
```

[VALIDATE](/ja/dbms/sql/syntax/validate/) · [COPY FROM](/ja/dbms/sql/syntax/copy-syntax/#copy-from) · [V$INSERT_ERRORS](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors) · [CSV](/ja/dbms/files/read/formats/csv/#empty-load)
