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
> GRANT MOUNT  ON DATABASE MACHBASEDB TO user_name;
> ```

---

## BACKUP

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### 논리 데이터베이스 백업

{{< dbms_since "v8.7.0" >}}

Standard Edition에서 활성 논리 데이터베이스 한 개를 지정합니다. 예를 들어 공장 A의 이력만
새 데이터베이스에 복원할 때는 원본 `factory_a`를 명시합니다.

```sql
backup_logical_database_stmt ::=
    'BACKUP DATABASE' database_name
    [ 'FROM' datetime_expr 'TO' datetime_expr ]
    'INTO DISK' '=' 'backup_path'
```

```sql
BACKUP DATABASE factory_a INTO DISK = '/backup/factory_a_20260806';
```

여러 활성 데이터베이스가 포함된 인스턴스 전체 이미지는 논리 `MOUNT`나 `RESTORE DATABASE`의
입력으로 사용할 수 없습니다. `BACKUP DATABASE factory_a AFTER ...`처럼 이름 뒤에
`AFTER`를 붙이지 않습니다. 증분 백업에는 아래의 별도 구문을 사용합니다.

### 전체 백업

```sql
backup_database_stmt ::=
    'BACKUP DATABASE INTO DISK' '=' 'backup_path'
```

현재 연결의 대상과 백업 범위를 확인한 후 실행합니다. 서버를 계속 운영하면서 백업할 수 있습니다.
아래는 절대 경로와 상대 경로를 각각 보인 예입니다. 필요한 방법 하나를 선택합니다.

```sql
-- 절대 경로로 전체 백업
BACKUP DATABASE INTO DISK = '/backup/machbase_20240101';

-- 상대 경로 ($MACHBASE_HOME/dbs 기준)
BACKUP DATABASE INTO DISK = 'backup_20240101';
```

- `backup_path`가 이미 존재하면 오류가 발생합니다. 날짜 등을 포함한 고유한 이름을 사용하십시오.
- 백업이 완료될 때까지 명령의 응답을 기다립니다. `IMPORT MODE`를 덧붙이지 않습니다.

### 증분 백업

```sql
backup_incremental_stmt ::=
    'BACKUP DATABASE AFTER' 'previous_backup_path'
    'INTO DISK' '=' 'backup_path'
```

`AFTER`에는 앞선 전체 또는 증분 백업의 디렉터리 경로를 문자열로 지정합니다. LSN 번호를 넣지 않습니다.
복원할 때 필요하므로 이전 백업을 모두 보관합니다.
테이블 타입별 저장 방식은 구분해야 합니다. TRANSACTION 저장소는 증분 이미지에도
해당 백업 시점의 전체 스냅샷으로 포함되므로, 변경 행만의 델타나 변경량만큼의 공간으로
계산하면 안 됩니다. [TRANSACTION 백업 검증](/kr/dbms/tables/transaction/backup-restore-mount/)에서
백업과 현재 데이터의 조회를 비교할 수 있습니다.

```sql
-- 전체 백업 이후 변경분 증분 백업
BACKUP DATABASE AFTER '/backup/machbase_20240101'
INTO DISK = '/backup/incr_20240102';
```

### 기간 백업

```sql
backup_period_stmt ::=
    'BACKUP DATABASE'
    'FROM' datetime_expr 'TO' datetime_expr
    'INTO DISK' '=' 'backup_path'
```

TAG의 `BASETIME`, LOG의 `_ARRIVAL_TIME`을 기준으로 행을 고릅니다.
아래 예제에서 종료 시각인 2월 1일 0시 정각의 행도 범위에 들어갈 수 있으므로, 1월 자료만
필요하다면 끝점의 정밀도와 데이터를 대조합니다. 시작과 종료 시각은 서로 달라야 하며
종료가 더 늦어야 합니다.

```sql
BACKUP DATABASE
FROM TO_DATE('2024-01-01','YYYY-MM-DD')
TO   TO_DATE('2024-02-01','YYYY-MM-DD')
INTO DISK = '/backup/period_jan';
```

{{< dbms_since "v9.0.0" >}}

Standard에서 시작 시각을 1970년 1월 1일 00시 00분 00초 UTC로 지정하면 정확히 이 시각의 행은
제외됩니다. TAG가 포함된 시간 범위 백업이나 그 체인의 증분을 다음 증분의 부모로 지정하면
`ERR-01654`가 발생합니다. [기간 백업과 증분 연결 규칙](/kr/dbms/operations/admin/backup-restore-mount/#backup-period)을
확인하세요.

### 테이블 백업

```sql
backup_table_stmt ::=
    'BACKUP TABLE' table_name
    [ 'FROM' datetime_expr 'TO' datetime_expr | 'AFTER' 'previous_backup_path' ]
    'INTO DISK' '=' 'backup_path'
```

특정 테이블의 백업을 만들어 `MOUNT DATABASE`로 확인합니다. 테이블 단위 이미지는
`machadmin -r`의 입력이 될 수 없습니다. [기간을 지정한 TAG 예제](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)에서
원본 3행 중 2행만 남는 결과를 확인할 수 있습니다.

```sql
BACKUP TABLE sensor_log INTO DISK = '/backup/sensor_log_20240101';
```

---

## RESTORE

{{< sql_syntax name="restore" >}}

{{< dbms_since "v8.7.0" >}} **Standard Edition 논리 복원**

서버가 실행 중인 상태에서 이름을 지정해 논리 데이터베이스를 복원합니다. 새 이름으로
복원하면 기존 데이터를 남긴 채 대조할 수 있습니다. 아래 두 예제는 각각 별도로 실행합니다.

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM DISK' '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'INCLUDING STAGES' ]
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **INCLUDING STAGES**

다른 논리 DB로 복원할 때 STAGE는 기본적으로 비활성입니다. SYS가 외부 경로, 프로필과 계정을 확인한 후에만 `INCLUDING STAGES`를 지정하세요. `REMAP OWNER`가 있으면 모든 매핑 뒤에, `REPLACE`가 있으면 그 앞에 둡니다. [활성 상태 확인](/kr/dbms/files/stage/operations/#restore)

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

`RESTORE DATABASE`는 SYS 전용입니다. 지원되지 않는 객체나 소유자 충돌로 복원 전체가
실패할 수 있습니다. 성공 후에는 데이터베이스와 테이블 권한이 자동 승계되지 않으므로 필요한
권한만 다시 부여하고, 업무 계정으로 조회 결과를 확인합니다.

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

기준 전체 백업과 이어진 증분 백업이 모두 필요합니다. 대상 서버의 종료 상태를 `machadmin -e`로
확인하고, **전체 복원에 사용한 것과 같은 빈 대상 조건**에서 다음 한 문장만 실행합니다.
전체 백업부터 차례로 적용하지 않습니다.

```bash
machadmin -r /backup/incr_20240103
```

종료 코드와 복원 성공을 확인한 다음에만 `machadmin -u`를 실행합니다.
중간 백업이 없거나 오류가 남으면 작업을 멈추고 마지막으로 검증된 체인을 확인하세요.
[전체 → 증분 실습과 결과](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)도 참고하세요.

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

```sql
mount_database_stmt ::=
    'MOUNT DATABASE' 'backup_database_path' 'TO' mount_name
```

서버가 동작하는 동안 단일 카탈로그의 백업을 읽기 전용으로 연결합니다.
마운트한 데이터베이스에는 `USE`로 전환할 수 없습니다. 아래의 절대 경로와 상대 경로는
같은 별칭을 사용하는 두 가지 대안입니다. 한 가지만 실행하세요.

- `backup_database_path`에는 DISK 방식으로 생성한 백업 디렉터리 경로를 넣습니다.
- `mount_name`은 읽기 전용 백업에 붙일 별칭입니다. 활성 데이터베이스 및 다른 마운트와 겹치지 않게 지정합니다.

```sql
-- 절대 경로로 마운트
MOUNT DATABASE '/backup/machbase_20240101' TO backup_db;

-- 상대 경로 ($MACHBASE_HOME/dbs 기준)
MOUNT DATABASE 'machbase_20240101' TO backup_db;
```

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

| 항목 | 설명 |
|------|------|
| 마운트 DB 쓰기 | 불가 (읽기 전용) |
| IBFILE 방식 백업 마운트 | 불가 (DISK 방식만 마운트 가능) |
| 버전 호환성 | 백업 DB와 현재 서버의 메타 버전이 호환되어야 함 |
| TAG 시간 범위 이미지 | 9.0 Standard의 `BACKUP DATABASE FROM … TO` 이미지는 오프라인 복원 가능. `BACKUP TABLE` 이미지는 마운트로 확인 |
| Cluster Edition | 다중 논리 데이터베이스, MOUNT/UMOUNT, `machadmin -r` 미지원 |

---

## 관련 문서

- [백업 이미지 선택 및 복구 검증](/kr/dbms/operations/admin/backup-restore-mount/)
- [GRANT/REVOKE로 백업과 마운트 권한 부여](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke)
