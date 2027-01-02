---
type: dbms
title: BACKUP / RESTORE / MOUNT
weight: 170
toc: true
description: "백업을 읽기 전용으로 확인할 때는 MOUNT, 논리 데이터베이스를 복원할 때는 RESTORE, 인스턴스를 복구할 때는 machadmin을 사용합니다."
aliases:
  - /dbms/reference/sql/syntax/backup-restore-mount-syntax/
  - /dbms-9.0/reference/sql/syntax/backup-restore-mount-syntax/
---

{{< dbms_since >}}

## 목적에 맞는 명령 선택 {#choose-backup}

| 하려는 작업 | 명령 | 시작 전 확인 |
|---|---|---|
| 전체 또는 변경분을 보관 | [BACKUP DATABASE](#backup) | 백업 대상과 부모 경로, 새 출력 경로 |
| 특정 테이블만 보관 | [BACKUP TABLE](#테이블-백업) | 백업 뒤 읽기 전용 마운트로 확인 |
| 운영 데이터와 백업을 비교 | [MOUNT DATABASE](#mount-database) | 지원되는 단일 카탈로그 이미지와 고유한 별칭 |
| 논리 데이터베이스를 추가하거나 교체 | [RESTORE DATABASE](#restore) | SYS 권한, 대상의 참조 상태와 소유자 |
| 인스턴스 단위로 복구 | [machadmin -r](#기존-인스턴스-오프라인-복원-machadmin--r) | 서버가 중지되고 물리 DB가 없는 **별도 복원 홈** |

사용 중인 에디션에 따라 지원 경로가 다릅니다. [백업·마운트 지원표](/kr/dbms/reference/support-scope-constraints/backup-mount/)를
먼저 확인합니다. 예시 경로는 데이터베이스 서버 기준이며 각 백업의 출력 디렉터리는 아직
존재하지 않아야 합니다.

> 일반 계정은 작업별 권한이 필요합니다. 아래 `database_name`과 `user_name`을 실제 대상에 맞게 바꾸세요.
> ```sql
> GRANT BACKUP ON DATABASE database_name TO user_name;
> GRANT MOUNT ON MACHBASEDB TO user_name;
> ```

---

## BACKUP

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### 논리 데이터베이스 백업

```text
BACKUP {DATABASE [db_name] | TABLE [owner.]table_name}
  [AFTER 'base' | FROM start_time TO end_time]
  INTO {DISK | S3} = 'path'
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
```

[DISK](/kr/dbms/backup/disk/) · [S3](/kr/dbms/backup/s3/) · [STAGE](/kr/dbms/backup/stage/) · [LZ4 / PARALLEL](/kr/dbms/backup/options/)

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';
BACKUP DATABASE SALES INTO S3 = '@SYS.VAULT/sales/full' WITH (COMPRESSION = LZ4, PARALLEL = 4);
```

{{< dbms_since "v8.7.0" >}}

### 전체 백업

[백업 범위 선택](/kr/dbms/backup/scope/) · 기본 DB에서 이름 생략은 인스턴스 전체입니다. 마운트나 온라인 복원이 목적이면 DB 이름을 명시합니다.

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
```

### 증분 백업

[증분 백업](/kr/dbms/backup/incremental/)은 같은 부모의 공유 객체를 참조합니다. 복원 시 최종 시점만 지정합니다. 복사는 [COPY_PATH](/kr/dbms/backup/transfer/) 전체를 대상으로 하고 삭제는 [DROP BACKUP](/kr/dbms/backup/cleanup/)을 사용합니다.

```sql
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
```

### 기간 백업

[기간 백업](/kr/dbms/backup/range/)은 시작과 끝을 포함합니다. 모든 테이블 유형에서 기간 시점은 증분 기준으로 사용할 수 없습니다.

```sql
BACKUP DATABASE SALES FROM TO_DATE('2026-01-01') TO TO_DATE('2026-01-02') INTO DISK = '/backup/sales/jan';
```

{{< dbms_since "v9.0.0" >}}

### 테이블 백업

{{< sql_syntax name="backup-table" >}}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

[MOUNT DATABASE](/kr/dbms/backup/mount/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/) · 개별 DB 또는 테이블 이미지에만 사용합니다.

## RESTORE

{{< sql_syntax name="restore" >}}

[온라인 복원 가능 조건과 REPLACE 주의 사항](/kr/dbms/backup/online/#limits) · [오프라인 S3 복원](/kr/dbms/backup/offline/)

{{< dbms_since "v8.7.0" >}} **Standard Edition 논리 복원**

서버가 실행 중인 상태에서 이름을 지정해 논리 데이터베이스를 복원합니다. 새 이름으로
복원하면 기존 데이터를 남긴 채 대조할 수 있습니다. 아래 두 예제는 각각 별도로 실행합니다.

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM' { 'DISK' | 'S3' } '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **STAGE**

논리 DB 복원은 현재 인스턴스의 STAGE와 권한을 유지합니다. 전체 복원은 개인·Internal 공간을 비우고 External을 비활성화합니다. 파일은 별도로 보관하세요. 마운트에서는 파일 접근이 차단됩니다. [복원 후 점검](/kr/dbms/stage/restore/#verify)

```sql
RESTORE DATABASE factory_a_copy
  FROM DISK = '/backup/factory_a_20260806'
  REMAP OWNER APP_A TO APP_ARCHIVE;
```

**기존 논리 데이터베이스 교체**는 다음과 같이 따로 진행합니다. 먼저 대상에 읽기 전용을
설정하고 모든 참조를 정리합니다. 기존 내용과 권한을 확인하고 복구 사본을 보존한 경우에만
`REPLACE`를 사용하세요.

```sql
RESTORE DATABASE factory_a
  FROM DISK = '/backup/factory_a_20260806'
  REPLACE;
```

SYS가 온라인 복원합니다. 사용자 DB의 DB·객체 권한은 복원 대상에 연결됩니다. 기본 DB를 사용자 DB로 복원하면 객체 권한은 보존되지만 MACHBASEDB의 서버 관리 권한은 따라가지 않습니다. 애플리케이션 계정으로 실제 접근을 확인하세요.

### 기존 인스턴스 오프라인 복원 (`machadmin -r`)

Standard Edition에서 물리 DB 전체를 백업 시점으로 복원하는 절차입니다.
**복원 시험은 원본과 다른 설치 홈 및 데이터 경로, 사용하지 않는 포트에서 진행합니다.**
기존 서비스의 단순 복구 시험에 원본 DB를 삭제할 이유가 없습니다.

1. 원본에서 백업과 복구할 시점, 테이블별 예상 건수와 시간 범위를 확인합니다.
2. 복원 대상의 `MACHBASE_HOME`, `DBS_PATH`와 실제 명령이 실행될 홈을 대조합니다.
   원본과 같은 데이터 경로를 가리키면 중단합니다.
3. 대상 서버가 중지된 상태인지 확인합니다. 물리 DB를 미리 생성하지 않습니다.

대상 홈에서 다음 명령으로 복원합니다. 증분 복원이라면 아래 [최종 증분 경로](#증분-백업-복원)를 대신 사용합니다.

```bash
machadmin -r /backup/machbase_20240101
```

{{< callout type="warning" >}}
복원의 종료 코드와 성공 메시지를 확인하세요. 실패하거나 성공 여부를 알 수 없으면 기동하지 말고
[복원 로그와 백업 체인 확인](/kr/dbms/troubleshooting/recovery-backup/#restore-failed)으로 이동합니다.
`machadmin -c`로 초기화하면 원래 데이터의 복구 여부를 확인할 수 없습니다.
{{< /callout >}}

복원 성공을 확인한 홈에서만 다음 단계를 실행합니다.

```bash
machadmin -u
machadmin -e
```

실제 접속 주소와 포트를 확인하고, 백업 시점의 테이블·행 수·시간 범위·NULL과 응용 프로그램
조회 결과를 대조한 뒤에만 연결 대상을 전환합니다.
[복구 검증표](/kr/dbms/operations/admin/backup-restore-mount/#복구-검증표)를 참고하세요.

#### 같은 인스턴스를 교체해야 하는 경우

이 절의 명령을 한 번에 붙여넣지 마세요. **현재 데이터의 별도 백업과 복원 검증**이 선행되어야 합니다.
원본을 여전히 읽을 수 있으면 작업 전 상태를 다음과 같이 보관할 수 있습니다.
`/backup/before_restore`는 교체하는 데이터 경로 밖의 새 디렉터리로 지정합니다.

```sql
-- /secure/path/pre_restore_backup.sql
BACKUP DATABASE INTO DISK = '/backup/before_restore';
```

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS \
  -f /secure/path/pre_restore_backup.sql
```

1. 종료 코드, 출력의 오류 여부와 백업 완료 상태를 확인합니다. 별도 홈에서 복원할 수 있는지 검증합니다.
2. 교체 대상과 되돌림 경로를 확인한 뒤 서비스를 정리하고 `machadmin -s`로 서버를 정상 종료합니다.
3. **`machadmin -d`는 인스턴스의 기존 물리 DB를 삭제합니다.** 이 경로를 선택한 운영 교체에서
   기존 데이터 보존과 명시적 승인이 확인된 경우에만 실행합니다.
4. 대상에 DB가 남아 있거나 경로가 불확실하면 중단합니다. 확인 후 위의 `machadmin -r` 단계부터 진행합니다.

### 증분 백업 복원

[증분 백업](/kr/dbms/backup/incremental/)은 같은 부모의 공유 객체를 참조합니다. 복원 시 최종 시점만 지정합니다. 복사는 [COPY_PATH](/kr/dbms/backup/transfer/) 전체를 대상으로 하고 삭제는 [DROP BACKUP](/kr/dbms/backup/cleanup/)을 사용합니다.

[인스턴스 복원 전용](/kr/dbms/backup/offline/) · 중지한 별도 홈과 빈 DB 경로에서 실행합니다.

```bash
machadmin -r /backup/server/inc1
```

### machadmin 주요 옵션

| 옵션 | 설명 |
|------|------|
| `-s` (`--shutdown`) | 서버 정상 종료 |
| `-k` (`--kill`) | 서버 강제 종료 |
| `-u` (`--startup`) | 서버 시작 |
| `-d` (`--destroydb`) | 현재 데이터베이스 삭제 |
| `-r path` (`--restore`) | 지정한 백업 경로로 복원 |

---

## MOUNT DATABASE

{{< sql_syntax name="mount" >}}

[MOUNT DATABASE](/kr/dbms/backup/mount/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/) · 개별 DB 또는 테이블 이미지에만 사용합니다.

이 절은 SYS.SENSOR_LOG가 들어 있는 별도 DB 이미지를 사용합니다.

```sql
MOUNT DATABASE '/backup/logs/full' TO backup_db;
```

경로에는 시점 폴더 또는 S3 경로를 지정합니다. 활성 DB와 다른 별칭을 선택하세요.

### 마운트된 DB 조회

마운트된 데이터베이스의 테이블은 `mount_name.user_name.table_name` 형식으로 접근합니다.
일반 사용자는 마운트된 데이터베이스의 `USAGE`와 대상 테이블의 `SELECT`가 모두 필요합니다.
아래 조인은 `name`이 행을 구분하는 경우를 가정합니다. 같은 이름으로 여러 시각에 측정했다면
이름만 비교할 때 행 수가 늘어날 수 있습니다. 실제 데이터의 고유 키와 시각도 함께 비교하세요.

```sql
-- 마운트 DB의 테이블 조회
SELECT * FROM backup_db.sys.sensor_log
 WHERE _arrival_time > TO_DATE('2024-01-01','YYYY-MM-DD');

-- 현재 DB와 마운트 DB를 함께 조회 (JOIN)
SELECT a.name, a.value AS current_val, b.value AS backup_val
  FROM sensor_log a
  JOIN backup_db.sys.sensor_log b ON a.name = b.name;
```

---

## UMOUNT DATABASE

{{< sql_syntax name="umount" >}}

```sql
umount_database_stmt ::=
    'UMOUNT DATABASE' mount_name
```

마운트된 데이터베이스를 해제합니다.

```sql
UMOUNT DATABASE backup_db;
```

참조 중인 커서나 쿼리가 있으면 해제에 실패할 수 있습니다. 사용하는 주체를 확인한 뒤
해당 커서와 쿼리를 정리하고 다시 시도합니다. [마운트 목록 확인](/kr/dbms/troubleshooting/recovery-backup/#failure-mount)으로
별칭이 사라졌는지 확인하세요.

---

## 제약 및 주의 사항

{{< dbms_version_status "changed" "v9.0.0" >}}

[백업 범위 선택](/kr/dbms/backup/scope/) · 기본 DB에서 이름 생략은 인스턴스 전체입니다. 마운트나 온라인 복원이 목적이면 DB 이름을 명시합니다.

[기간 백업](/kr/dbms/backup/range/)은 시작과 끝을 포함합니다. 모든 테이블 유형에서 기간 시점은 증분 기준으로 사용할 수 없습니다.

[MOUNT DATABASE](/kr/dbms/backup/mount/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/) · 개별 DB 또는 테이블 이미지에만 사용합니다.

[Standard · DISK / S3](/kr/dbms/backup/) · [Cluster](/kr/dbms/reference/support-scope-constraints/backup-mount/) · [호환성](/kr/dbms/backup/migration/)

## 관련 문서

- [백업 이미지 선택 및 복구 검증](/kr/dbms/operations/admin/backup-restore-mount/)
- [GRANT/REVOKE로 백업과 마운트 권한 부여](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke)

## SHOW BACKUP {#show-backup}

{{< sql_syntax name="backup-show" >}}

[SHOW BACKUP](/kr/dbms/backup/show/) · [V$BACKUP_HISTORY](/kr/dbms/reference/system-catalog/backup/#history)

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

## VERIFY / DROP / RECLAIM {#manage-backup}

{{< sql_syntax name="backup-manage" >}}

[VERIFY](/kr/dbms/backup/verify/) · [DROP / RECLAIM](/kr/dbms/backup/cleanup/) · SYS

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
-- RECLAIM BACKUP '/backup/sales';
```

## MOUNT / UMOUNT TABLE {#mount-table}

{{< sql_syntax name="mount-table" >}}

{{< sql_syntax name="umount-table" >}}

```text
MOUNT TABLE [owner.]table_name [AS alias] IN DATABASE 'path';
UMOUNT TABLE alias IN DATABASE 'path';
```

[테이블 마운트와 조회 권한](/kr/dbms/backup/mount-table/)

## BACKUP POLICY {#policy}

{{< sql_syntax name="backup-policy" >}}

{{< sql_syntax name="backup-policy-actions" >}}

```text
CREATE BACKUP POLICY name
  ON {DATABASE [db_name] | TABLE [[db_name.]owner.]table_name}
  INTO {DISK | S3} = 'parent_path'
  {EVERY n unit [AT 'HH:MM:SS'] | CRON 'minute hour day month weekday'}
  [FULL EVERY n RUNS] [RETAIN n DAYS] [KEEP LAST n]
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
ALTER BACKUP POLICY name {ENABLE | DISABLE};
EXECUTE BACKUP POLICY name;
DROP BACKUP POLICY name;
```

[자동 정책 실습과 보존 규칙](/kr/dbms/backup/policy/) · SYS
