---
type: dbms
title: V$STORAGE_MOUNT_DATABASES · 백업 연결 확인
weight: 50
toc: true
description: 원본 DB와 백업 별칭을 구분하고 데이터 기간과 백업 작업 시각, 조회 권한을 확인합니다.
nextstep: operations/admin/backup-restore-mount
aliases:
  - /dbms-9.0/reference/system-catalog/vstorage-mount/
---

[V$BACKUP_*](/kr/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/kr/dbms/backup/show/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/)

1월 자료로 만든 백업에서 2월 기록까지 나온다면 원본을 읽고 있을 수 있습니다.
먼저 **마운트 별칭**, 백업 경로, 데이터 기간을 대조하세요.
[기간 백업 실습](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)에서는 같은 이름의 테이블이
원본에는 3행, 1월 이미지에는 2행입니다.

{{< dbms_since >}}

`V$STORAGE_MOUNT_DATABASES`는 **현재 연결된 읽기 전용 백업**의 목록입니다.
디스크에 파일이 남아 있어도 마운트하지 않았다면 여기서 보이지 않습니다.

| 찾는 정보 | 확인할 곳 |
|---|---|
| 어느 백업을 열었나? | `MOUNTDB`와 `PATH`를 함께 비교 |
| 백업에 들어 있는 측정 기간 | `DB_BEGIN_TIME`, `DB_END_TIME`에서 범위를 확인하고 실제 행을 조회 |
| 백업 작업을 수행한 시각 | `BACKUP_BEGIN_TIME`, `BACKUP_END_TIME` |
| 원본 DB와 연결한 이미지의 구분 | [V$DATABASES](/kr/dbms/reference/system-catalog/virtual/#vdatabases)의 `KIND`, `ACCESS_MODE` |
| 마운트가 실패한 이유 | [V$DATABASE_OPERATIONS](/kr/dbms/reference/system-catalog/virtual/#vdatabase_operations)의 작업 상태와 오류, 서버 로그 |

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

9.0 Standard에서 현재 조회할 수 있는 마운트의 논리 DB 정보를 따로 확인하려면 다음과 같이 조건을 지정합니다.

```sql
SELECT database_id, source_database_id, name, kind, access_mode, can_use, state
FROM v$databases
WHERE kind = 'MOUNTED'
ORDER BY database_id;
```

연결한 이미지가 없으면 0행입니다. 마운트된 객체는 `별칭.소유자.테이블`로 읽습니다.
일반 사용자는 마운트된 DB의 `USAGE`와 대상 테이블의 `SELECT`가 모두 필요합니다.
마운트를 생성하는 권한과 이미 연결된 테이블을 읽는 권한을 구분하세요.
[작업별 권한](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database)을 확인합니다.

## MOUNT와 조회 예제

서버 호스트에 복구 가능한 백업 이미지가 있고, 백업 안에 `SYS` 소유의 `TARGET_TABLE`이
있어야 하는 예시입니다. 경로와 소유자·테이블명은 실제 백업에 맞게 바꾸세요.
먼저 [현재 마운트 목록](#조회)에 `BACKUP_CHECK`가 없는지 확인합니다.
이미 사용 중이면 다른 이름을 고르고 아래 세 문장에서 동일한 별칭을 사용하세요.

```sql
MOUNT DATABASE '/data/backup/sc15_snapshot' TO backup_check;
```

명령이 성공하면 위 목록에서 `MOUNTDB`와 `PATH`를 대조합니다. 마운트가 실패하면
이후 단계는 중지합니다. `ERR-02839`는 현재 사용하는 별칭을 찾을 수 없다는 뜻입니다.

```sql
SELECT *
  FROM backup_check.sys.target_table
 LIMIT 10;
```

위 조회는 최대 10행의 표본을 보여 줍니다. 전체 건수와 기간이 맞는지는 [백업 검증](/kr/dbms/cookbook/check-restore/)에서 따로 대조하세요. 결과를 모두 읽은 뒤 이번에 연결한 이미지만 해제하고
목록에서 별칭이 사라졌는지 확인합니다.

```sql
UMOUNT DATABASE backup_check;
```

마운트를 해제해도 백업 파일은 남습니다. 전체 권한과 사용 조건은
[BACKUP/RESTORE/MOUNT 문법](/kr/dbms/sql/syntax/backup-restore-mount-syntax/)을
참고하십시오.
