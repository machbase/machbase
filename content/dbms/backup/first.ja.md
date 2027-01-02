---
type: dbms
title: "最初の実習 · SALES の復元"
weight: 10
toc: true
description: "2 行をバックアップし、マウントと復元先で照合します。"
nextstep: backup/scope
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SALES、SALES_OLD、SALES_COPY がない新規実習環境に SYS で接続します。過去の 2 行を読み、別の DB で書き込みを確認します。

[実習一式](/assets/dbms/backup/backup-lab.zip)を取得し、サーバー実行アカウントで空の親を用意します。パスの変更は全スクリプトに適用します。

```bash
mkdir -p /backup/sales /backup/sensor /backup/server /backup/schedules
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-first.sql
```

machsql -f では BACKUP 文をセミコロンまで 1 行で記述します。SYS 接続を確認し失敗したら次のファイルを実行しません。

## 1. 2 行を保存してバックアップ {#create}

スクリプトか以下の SQL の片方だけを実行し、各段階の成功を確認します。

[01-first.sql](/assets/dbms/backup/01-first.sql)

```sql
USE MACHBASEDB;
CREATE DATABASE SALES;
USE SALES;
CREATE LOG TABLE SENSOR (DEVICE VARCHAR(20), TEMP_C DOUBLE);
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-01 00:00:00'), 'pump01', 20);
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-02 00:00:00'), 'pump02', 22);
EXEC TABLE_FLUSH(SENSOR);
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR;
USE MACHBASEDB;
BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';
SHOW BACKUP '/backup/sales/full';
VERIFY BACKUP '/backup/sales/full';
```

2 行、合計 42 です。詳細の `BACKUP_SCOPE=DATABASE` と `BACKUP_TYPE=FULL` を確認します。

## 2. マウントと復元を比較 {#compare}

[02-restore.sql](/assets/dbms/backup/02-restore.sql)

```sql
USE MACHBASEDB;
MOUNT DATABASE '/backup/sales/full' TO SALES_OLD;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_OLD.SYS.SENSOR;
UMOUNT DATABASE SALES_OLD;
RESTORE DATABASE SALES_COPY FROM DISK = '/backup/sales/full';
USE SALES_COPY;
INSERT INTO SENSOR VALUES ('test', 1);
EXEC TABLE_FLUSH(SENSOR);
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR;
USE MACHBASEDB;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES.SYS.SENSOR;
```

| DB | N | TOTAL |
|---|---:|---:|
| SALES_OLD | 2 | 42 |
| SALES_COPY | 3 | 43 |
| SALES | 2 | 42 |

別名は読み取り専用です。復元先への入力は原本に影響しません。SALES と full を残して[増分実習](/ja/dbms/backup/incremental/)へ進みます。
