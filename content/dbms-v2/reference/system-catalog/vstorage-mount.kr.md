---
type: dbms-v2
title: V$STORAGE_MOUNT_DATABASES · 연결한 백업
weight: 50
toc: true
original: /kr/dbms/reference/system-catalog/vstorage-mount/
description: 읽기 전용으로 연결한 백업의 이름과 위치가 조회하려는 이미지와 같은지 확인합니다.
---

마운트 별칭은 접속할 논리 DB 이름과 구분합니다.
[1월 구간 실습](/kr/dbms-v2/operations/admin/backup-restore-mount/#backup-practice)에서 원본 3행과 제한된 이미지의 2행을 비교하세요.

{{< dbms_since >}}

`V$STORAGE_MOUNT_DATABASES`는 현재 인스턴스에 읽기 전용으로 연결된 backup database를
표시합니다.

## 컬럼

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `NAME` | VARCHAR | backup database 이름 |
| `PATH` | VARCHAR | backup 이미지 원본 경로 |
| `BACKUP_TBSID` | LONG | backup의 tablespace 식별자 |
| `BACKUP_SCN` | LONG | backup SCN |
| `MOUNTDB` | VARCHAR | MOUNT할 때 지정한 database 별칭 |
| `DB_BEGIN_TIME` | VARCHAR | backup 데이터의 시작 시각 |
| `DB_END_TIME` | VARCHAR | backup 데이터의 종료 시각 |
| `BACKUP_BEGIN_TIME` | VARCHAR | backup 작업 시작 시각 |
| `BACKUP_END_TIME` | VARCHAR | backup 작업 종료 시각 |
| `FLAG` | INTEGER | 내부 상태 플래그. 값의 의미를 임의로 해석하지 않음 |

## 조회

```sql
SELECT NAME, PATH, MOUNTDB,
       DB_BEGIN_TIME, DB_END_TIME,
       BACKUP_BEGIN_TIME, BACKUP_END_TIME
  FROM V$STORAGE_MOUNT_DATABASES
 ORDER BY MOUNTDB;
```

## MOUNT와 조회 예제

```sql
MOUNT DATABASE '/data/backup/sc15_snapshot' TO backup_check;

SELECT *
  FROM backup_check.sys.target_table
 LIMIT 10;

UMOUNT DATABASE backup_check;
```

피연산자는 backup 경로, `TO`, 별칭 순서입니다. mounted database의 객체는
`mount_alias.owner.table` 세 부분 이름으로 조회합니다. 전체 권한과 안전 제한은
[BACKUP/RESTORE/MOUNT 문법](/kr/dbms-v2/sql/syntax/backup-restore-mount-syntax/)을
참고하십시오.
