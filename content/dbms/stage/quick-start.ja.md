---
type: dbms
title: "初めてのステージ実習"
weight: 10
toc: true
description: "CSV の 3 行を共有し、センサーごとの平均 2 行を Parquet に出力します。履歴を残す場合は TAG テーブルに取り込みます。"
nextstep: stage/manage
aliases:
  - /dbms/files/stage/quick-start/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "実習の流れ" "SYS が場所を共有" "ANALYST が照会" "M1 · 22.0 / M2 · 25.0" "avg.parquet に出力" >}}

同じ論理 DB に SYS と既存ユーザー ANALYST でそれぞれ接続します。例の名前が未使用の実習用 DB を使ってください。各手順の SQL はダウンロードできます。

## 1. サーバーに元データを用意する {#prepare}

サーバー管理者が [part-01.csv](/assets/dbms/stage/part-01.csv) を **DB サーバー**に保存します。先に 2 つのディレクトリを作り、サーバー実行ユーザーの権限を確認します。別の場所を使う場合は、手順 2 の `LOCATION` の値だけを変更します。

| サーバーのパス | 準備 |
|---|---|
| `/data/factory/plc` | `part-01.csv` を置き、一覧取得と読み取りを許可 |
| `/data/reports` | 空の出力先でファイルの作成と読み取りを許可 |

```csv
NAME,TIME,VALUE
M1,2026-12-20T00:00:00.123456789Z,21.5
M1,2026-12-20T00:01:00.000000001Z,22.5
M2,2026-12-20T00:00:00Z,25.0
```

## 2. SYS で 2 つの場所を共有する {#register}

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

[01-register.sql](/assets/dbms/stage/01-register.sql) · SYS

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
GRANT READ ON STAGE PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE REPORTS TO ANALYST;
```

入力先は読み取り専用です。作成したレポートを読み戻して確認できるように REPORTS には両方の権限を付与します。

## 3. ANALYST で一覧とデータを確認する {#read}

[02-read.sql](/assets/dbms/stage/02-read.sql) · ANALYST

```sql
SHOW STAGES;
DESC STAGE SYS.PLC_DATA;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 100;
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.PLC_DATA/' ORDER BY RELATIVE_PATH;
```

`LIST STAGE` は全階層で接頭辞が一致するファイルを探します。最後の `SELECT` はフォルダーを含め直下だけを表示します。`part-01.csv` の `ENTRY_TYPE` は `FILE` です。[一覧の比較](/ja/dbms/stage/listing/#browse)

`SHOW STAGES` の次の列を確認します。権限の付与だけを受けたユーザーには `DESC` の `LOCATION` と `PROFILE` の値は表示されません。`machsql -f` で LIST の結果が表示されない場合は最後の SELECT の `RELATIVE_PATH` で `part-01.csv` を確認します。

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

```sql
SELECT COLUMN_NAME, SQL_TYPE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'mode=inspect', 'view=columns')
ORDER BY COLUMN_ORDINAL;

SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 10;
```

`header=true` で先頭行を列名として使います。サンプルでは `NAME` が VARCHAR、`TIME` が DATETIME、`VALUE` が DOUBLE です。2 番目の照会は 3 行を返します。

```sql
SELECT NAME, COUNT(*) AS N, AVG(VALUE) AS AVG_VALUE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME
ORDER BY NAME;
```

| NAME | N | AVG_VALUE |
|---|---:|---:|
| M1 | 2 | 22.0 |
| M2 | 1 | 25.0 |

M1 の 21.5 と 22.5 の平均は 22.0 です。**レポートだけが必要なら[手順 5](#export)に進みます。**

## 4. 任意 · 元データを TAG テーブルに保存する {#load}

ANALYST にテーブル作成権限が必要です。[03-validate.sql](/assets/dbms/stage/03-validate.sql) は空のテーブルを作り、列名で照合して入力を検証します。テーブルの作成は 1 回だけです。

```sql
CREATE TAG TABLE PLC_HISTORY (
    NAME VARCHAR(80) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);

VALIDATE COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

SELECT STATUS, APPLY_STATUS, VALID_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS
FROM V$INSERT_RESULT;
```

| 確認する列 | 値 | 意味 |
|---|---|---|
| `STATUS` | `VALID` | 検証に成功 |
| `APPLY_STATUS` | `NOT_APPLIED` | 検証のみ実行 |
| `VALID_ROWS` | 3 | 有効行 |
| `READ_REJECTED` | 0 | 読み取りで拒否された行 |
| `TARGET_REJECTED` | 0 | 取り込み先で拒否された行 |
| `INSERTED_ROWS` | 0 | 実際の挿入行 |

検証だけなので挿入は 0 行です。拒否された行があれば**同じ接続**で原因を調べ、[修正して再検証](/ja/dbms/ingestion/validate-load/)します。

```sql
SELECT ERROR_STAGE, SELECT_ROW, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

検証に成功したら [04-load.sql](/assets/dbms/stage/04-load.sql) を **1 回だけ**実行します。取り込み時にファイルと権限を再確認します。再実行すると行が重複したりキーが競合したりすることがあります。

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

EXEC TABLE_FLUSH(PLC_HISTORY);
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE
FROM PLC_HISTORY ORDER BY NAME, TIME;
```

| NAME | NS | VALUE |
|---|---:|---:|
| M1 | 1797724800123456789 | 21.5 |
| M1 | 1797724860000000001 | 22.5 |
| M2 | 1797724800000000000 | 25.0 |

M1 の 2 行目の末尾の 1 は、分の境界から 1 ナノ秒後であることを示します。

## 5. 平均を Parquet に出力して読み戻す {#export}

[05-export.sql](/assets/dbms/stage/05-export.sql) · ANALYST

```sql
COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.PLC_DATA/part-01.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

`/data/reports/avg.parquet` から M1 の 22.0 と M2 の 25.0 の 2 行が返ります。既存ファイルは上書きされません。再実行するときは両方のパスを同じ新しい名前に変更します。

Parquet に対応していないビルドでは、両方のパスを `@SYS.REPORTS/avg.csv` に変更し、`FORMAT CSV` を指定します。

## 6. 応用 · 取り込みの取り消しと確定 {#transaction}

ANALYST の同じ接続で実行します。`part-01.csv` の 3 つの時刻は異なるため、ここでは TIME を主キーにできます。複数のセンサーが同時刻に記録する場合は別のキーを選びます。

```sql
CREATE TRANSACTION TABLE PLC_TX (
    TIME DATETIME PRIMARY KEY, NAME VARCHAR(80), VALUE DOUBLE
);

BEGIN;
SAVEPOINT before_copy;
VALIDATE COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT COUNT(*) FROM PLC_TX;
```

検証直後は 0 行です。次の 2 文を実行すると現在の接続で 3 行が見えます。

```sql
COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE FROM PLC_TX ORDER BY TIME;
```

| 目的 | 次に実行する文 |
|---|---|
| 3 行を確定し、他の接続にも公開 | `COMMIT;` |
| 今回の取り込みだけを取り消し、0 行を確認 | `ROLLBACK TO SAVEPOINT before_copy;` の後に `SELECT COUNT(*) FROM PLC_TX;` |
| トランザクション全体を取り消す | `ROLLBACK;` |

セーブポイントに戻った場合は `ROLLBACK;` でトランザクションを終了します。主キーまたは UNIQUE 制約に違反すると、既定では同じ COPY が先に挿入した行も取り消されます。`ON ERROR IGNORE` で取り込んだ正常行もコミット前なら取り消せます。確認中は暗黙にコミットする DDL を実行しないでください。

## 7. 実習の後片付け {#cleanup}

[複数ファイルの実習](/ja/dbms/stage/listing/#pages)を続ける場合は登録を残します。すべて終わったら、SYS で**今回作成したステージだけ**を削除します。

```sql
DROP STAGE IF EXISTS REPORTS;
DROP STAGE IF EXISTS PLC_DATA;
```

元の CSV、レポート、作成した `PLC_HISTORY` と `PLC_TX` は残ります。不要になった実習用のテーブルとファイルは所有者が別途削除します。
