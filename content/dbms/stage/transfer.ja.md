---
type: dbms
title: "PC のファイルを送受信する · PUT/GET"
weight: 2
toc: true
description: "machsql で CSV を個人領域に送り、2 行を照会してダウンロードした内容を照合します。"
nextstep: stage/personal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**PC で machsql** を実行します。DB サーバーの OS アカウントや共有フォルダーは不要です。PUT はアップロード、GET はダウンロードで、どちらも元のファイルを残します。

{{< dbms-path "CSV の往復" "PC · sensor.csv" "PUT → @~/inbox/" "SELECT · READ" "GET → sensor-copy.csv" >}}

> [対応するサーバーとクライアント](/ja/dbms/stage/transfer-errors/#support)を使います。プログラムでは [SDK 転送 API](/ja/dbms/connect/stage-transfer/) を使います。**既存の宛先は上書きしません。**

## 1. PC に CSV を用意する {#prepare}

[sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

```csv
DEVICE,TEMP_C
pump01,21.5
pump02,23.0
```

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip)

新しい作業フォルダーに ZIP を展開し、`sensor.csv` の場所で端末を開きます。個人領域の `inbox/sensor.csv` と PC の `sensor-copy.csv` が未使用であることを確認します。

## 2. アップロード・照会・ダウンロード {#roundtrip}

端末から次のコマンドで実行するか、接続した machsql でその下の文を実行します。**片方だけ**を選び、接続先と利用者を変更します。

`MACHBASE_CONNECTION_STRING` が設定されていれば接続アカウントを確認します。この資料で `.msql` は machsql 専用コマンドを含むファイルです。

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 01-put-get.msql
```

[01-put-get.msql](/assets/dbms/stage/transfer/01-put-get.msql)

```text
ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';
PUT ./sensor.csv @~/inbox/sensor.csv;

SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@~/inbox/' ORDER BY RELATIVE_PATH;

SELECT DEVICE, TEMP_C
FROM READ('@~/inbox/sensor.csv', 'header=true', 'type.TEMP_C=DOUBLE')
ORDER BY DEVICE;

GET @~/inbox/sensor.csv ./sensor-copy.csv;
```

`@~` は接続中の利用者の個人領域です。PUT はフォルダーを作らないため、先に inbox を用意します。一覧には 1 ファイル、READ では 2 行が返ります。

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| inbox/sensor.csv | FILE | 38 |

| DEVICE | TEMP_C |
|---|---:|
| pump01 | 21.5 |
| pump02 | 23.0 |

## 3. 転送結果を確認する {#verify}

```text
38 bytes uploaded successfully.
38 bytes downloaded successfully.
```

サンプルは BOM なし UTF-8 で最終行も LF 付きの 38 バイトです。改行によりサイズは変わります。PC の端末で内容を比較します。

```bash
# Linux / macOS
cmp sensor.csv sensor-copy.csv
```

```bat
fc.exe /b sensor.csv sensor-copy.csv
```

## 4. テーブルへの取り込み（任意） {#load}

PUT はファイルだけを保存します。作成と入力の権限があれば同じアカウントで新しいテーブルを作り検証します。STAGE_READINGS があれば全箇所で未使用の名前に変えます。

[02-validate.sql](/assets/dbms/stage/transfer/02-validate.sql)

```sql
CREATE LOG TABLE STAGE_READINGS (DEVICE VARCHAR(32), TEMP_C DOUBLE);

VALIDATE COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;
SELECT COUNT(*) AS LOADED FROM STAGE_READINGS;
```

エラーがなく LOADED が 0 であることを確認してから、次を **1 回だけ**実行します。COPY を繰り返すと 2 行が重複します。

[02-load.sql](/assets/dbms/stage/transfer/02-load.sql)

```sql
COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;

EXEC TABLE_FLUSH(STAGE_READINGS);
SELECT DEVICE, TEMP_C FROM STAGE_READINGS ORDER BY DEVICE;
```

結果は先ほどの pump01、pump02 の 2 行です。テーブルなしで [CSV を Parquet に変換して取得](/ja/dbms/cookbook/stage-transfer/)することもできます。

## 5. SYS から ALICE へ共有する {#share}

別の実習です。既存の ALICE と未使用の SYS.MYSTAGE を使います。SYS で共有用の Internal を作ります。個人領域は共有できません。

> WRITE にはパスが分かるファイルの削除も含まれ、権限はステージ全体に適用されます。

[04-share.sql](/assets/dbms/stage/transfer/04-share.sql)

```sql
CREATE STAGE MYSTAGE;
GRANT READ, WRITE ON STAGE MYSTAGE TO ALICE;
```

ALICE の PC で同じ CSV を用意して実行します。両方の権限が 1 であることを確認します。

[05-shared.msql](/assets/dbms/stage/transfer/05-shared.msql)

```text
SELECT OWNER_NAME, NAME, STAGE_TYPE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' AND NAME = 'MYSTAGE';
PUT ./sensor.csv @SYS.MYSTAGE/sensor.csv;
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.MYSTAGE/';
GET @SYS.MYSTAGE/sensor.csv ./shared-copy.csv;
```

SYS で権限を取り消すと ALICE は取得できなくなります。ファイルは残ります。[権限別の取り消し](/ja/dbms/stage/privileges/#share)

```sql
REVOKE READ, WRITE ON STAGE MYSTAGE FROM ALICE;
```

SYS で `@SYS.MYSTAGE/` を確認し、今回のファイルだけを `ALTER STAGE SYS.MYSTAGE DROP FILE 'sensor.csv';` で削除します。今回作成した空のステージだけ `DROP STAGE SYS.MYSTAGE;` で削除します。

### 2 台の PC で受け渡す {#other-pc}

[USER1 の REPORTS を USER2 と共有](/ja/dbms/stage/internal/#create)してから、各 PC で個別に実行します。USER2 は READ だけで取得できます。

```text
-- USER1
PUT ./sensor.csv @REPORTS/team.csv;
-- USER2
GET @USER1.REPORTS/team.csv ./team-copy.csv;
```

USER1 が `REVOKE READ ON STAGE REPORTS FROM USER2;` を実行すると USER2 の次の GET は拒否されます。実習の team.csv を削除してから空のステージを削除します。

## 6. 後片付け {#cleanup}

実習したアカウントで `ALTER STAGE @~ DROP FILE 'inbox/sensor.csv';` を実行するとステージのコピーだけが消えます。PC のファイルとテーブルの行は残ります。実習で作ったものだけ削除します。

[06-cleanup.sql](/assets/dbms/stage/transfer/06-cleanup.sql) · [machsql](/ja/dbms/reference/command-line-tools/machsql/#put) · [SDK](/ja/dbms/stage/sdk/) · [COMPLETION_UNKNOWN](/ja/dbms/stage/transfer-errors/#unknown)
