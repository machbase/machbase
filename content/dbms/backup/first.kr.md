---
type: dbms
title: "첫 실습 · SALES 복구"
weight: 10
toc: true
description: "센서 두 행을 백업하고 별칭과 새 DB로 확인합니다."
nextstep: backup/scope
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS로 새 실습 인스턴스에 접속합니다. 운영 DB를 바꾸지 않고 과거의 두 행을 읽고, 별도 DB에서 쓰기까지 확인합니다. `SALES`, `SALES_OLD`, `SALES_COPY`가 없는 환경을 사용하세요.

[실습 파일 전체](/assets/dbms/backup/backup-lab.zip) · 서버 실행 계정으로 빈 백업 폴더를 준비합니다. 경로를 바꾸면 SQL 파일 전체에 같은 경로를 사용합니다.

```bash
mkdir -p /backup/sales /backup/sensor /backup/server /backup/schedules
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-first.sql
```

`machsql -f`에서는 BACKUP 문장을 줄바꿈 없이 세미콜론까지 한 줄로 유지하세요. SYS 계정을 확인하고 이전 단계가 실패하면 다음 파일을 실행하지 마세요.

## 1. 두 행 저장 후 백업 {#create}

스크립트 또는 아래 SQL 중 하나만 실행하세요. 각 단계가 성공했는지 확인한 뒤 진행합니다.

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

결과는 2행, 합계 42입니다. 상세 정보에서 `BACKUP_SCOPE=DATABASE`, `BACKUP_TYPE=FULL`을 확인합니다.

## 2. 마운트와 복원 비교 {#compare}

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

별칭은 읽기 전용입니다. 새 DB에 쓴 한 행은 원본에 영향을 주지 않습니다. SALES와 full을 유지하고 [증분 실습](/kr/dbms/backup/incremental/)을 이어 가세요.
