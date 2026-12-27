---
type: dbms
title: ALTER SYSTEM · ALTER SESSION
weight: 210
toc: true
description: "현재 연결에만 적용할 값과 서버 전역 변경을 구분하고 세션 ID, 설정값, 적재 오류를 같은 연결에서 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/system-session-alter-syntax/
  - /dbms-9.0/reference/sql/syntax/system-session-alter-syntax/
---

{{< dbms_since >}}

서버 전역의 설정을 바꾸거나 다른 세션을 제어할 때 `ALTER SYSTEM`을 사용합니다.
`ALTER SESSION`은 현재 연결에만 적용됩니다. 연결 풀을 사용한다면 반환 전에 설정을 복원하세요.

| 상황 | 확인할 명령 |
|---|---|
| 오래 걸리는 SQL 하나 중지 | [CANCEL SESSION](#kill-session--cancel-session) |
| 스키마 변경 중 잠금 충돌 | [DDL_LOCK_TIMEOUT](#set-ddl_lock_timeout) |
| 쿼리 실행 대기와 유휴 연결 시간 구분 | [QUERY_TIMEOUT](#set-query_timeout) · [SESSION_IDLE_TIMEOUT_SEC](#set-session_idle_timeout_sec) |
| 현재 연결의 시간대와 오류 상세 정보 | [세션 설정 확인](#settings90) |
| 입력 파일에서 거절된 값 확인 | [INSERT_ERROR_PREVIEW와 CLEAR_INSERT_ERRORS](#insert-preview) |

`ALTER SYSTEM`의 일반 관리자 권한은 `SYS` 또는 대상 데이터베이스의 `ALTER`입니다.
권한 부여 예시는 [GRANT](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke)를 확인하세요.
세션 종료와 취소에는 아래 대상별 제한도 적용됩니다.

## ALTER SYSTEM

{{< sql_syntax name="system" >}}

### 명령어 목록

| 명령어 | 설명 |
|--------|------|
| `KILL SESSION n` | 지정한 세션 강제 종료 |
| `CANCEL SESSION n` | 세션은 유지하고 실행 중인 쿼리만 취소 |
| `CHECKPOINT` | 메모리 버퍼를 디스크에 즉시 동기화 |
| `FREEZE` | 모든 DML 일시 중단 (백업 준비용) |
| `UNFREEZE` | FREEZE로 중단된 DML 재개 |
| `FLUSH AGER` | Ager 스레드를 즉시 실행하여 만료 데이터 정리 |
| `FLUSH SYS_STAT` | 쿼리 최적화기용 시스템 통계 정보 갱신 |
| `FLUSH PVO_CACHE` | PVO Statement 캐시 초기화 |
| `FLUSH PAGE_CACHE` | OS 페이지 캐시 강제 해제 |
| `FLUSH TAG_CACHE` | TAG 테이블 메타데이터 캐시 초기화 |
| `INSTALL LICENSE` | 기본 경로에 라이선스 파일 설치 |
| `INSTALL LICENSE = 'path'` | 지정 경로에 라이선스 파일 설치 |
| `CHECK DISK_USAGE` | 로그 테이블 디스크 사용량 재계산 |
| `SET property = value` | 시스템 속성 동적 변경 |

---

### KILL SESSION / CANCEL SESSION

명시적 트랜잭션에서 취소나 시간 초과가 발생하면 연결을 풀에 반환하기 전에 [트랜잭션과 커서 상태](/kr/dbms/tables/transaction/transaction/#cancel-recovery)를 확인하세요.

```text
alter_system_kill_session_stmt   ::= 'ALTER SYSTEM KILL SESSION'   session_id
alter_system_cancel_session_stmt ::= 'ALTER SYSTEM CANCEL SESSION' session_id
```

먼저 대상 연결을 확인합니다. `V$STMT`에서 찾은 문장의 `SESS_ID`를 `V$SESSION.ID`와
대조하세요. 다음 6과 12는 예제 세션 번호입니다. 현재 접속자와 실행 중인 문장을 확인하지 않고
이 번호를 그대로 쓰면 다른 작업을 중단할 수 있습니다.

```sql
-- 현재 세션 목록 확인
SELECT id, user_id, client_type FROM v$session;
```

**현재 문장만 중지**하려면 같은 사용자 또는 SYS가 `CANCEL SESSION`을 사용합니다.
실행 중이던 문장이 끝났는지, 연결을 다시 쓸 수 있는지 확인하세요.

```sql
ALTER SYSTEM CANCEL SESSION 6;
```

**연결을 종료**할 때만 SYS가 `KILL SESSION`을 실행합니다.
종료한 뒤 미확정 트랜잭션과 자동 재접속에 따른 재시도 결과를 확인합니다.

```sql
ALTER SYSTEM KILL SESSION 12;
```

---

### CHECKPOINT

```text
alter_system_checkpoint_stmt ::= 'ALTER SYSTEM CHECKPOINT'
```

메모리에 버퍼링된 데이터를 디스크에 즉시 동기화합니다.

```sql
ALTER SYSTEM CHECKPOINT;
```

---

### FREEZE / UNFREEZE

```text
alter_system_freeze_stmt   ::= 'ALTER SYSTEM FREEZE'
alter_system_unfreeze_stmt ::= 'ALTER SYSTEM UNFREEZE'
```

파일 시스템 스냅샷 등에서 일관성이 필요할 때 DML을 일시 중단합니다.
적용 범위와 쓰기 중단 시간을 먼저 확인하세요. 점검이 실패하더라도 `UNFREEZE`를 실행하고
수집기의 쓰기가 재개됐는지 확인합니다.
[온라인 백업](/kr/dbms/sql/syntax/backup-restore-mount-syntax/)은 목적에 맞는 백업 구문을 사용합니다.

```sql
ALTER SYSTEM FREEZE;
-- (백업 또는 점검 수행)
ALTER SYSTEM UNFREEZE;
```

---

### FLUSH

```text
alter_system_flush_stmt ::=
    'ALTER SYSTEM FLUSH'
    ( 'AGER'
    | 'SYS_STAT'
    | 'PVO_CACHE'
    | 'PAGE_CACHE'
    | 'TAG_CACHE' )
```

```sql
-- Ager 즉시 실행 (만료 데이터 정리)
ALTER SYSTEM FLUSH AGER;

-- 쿼리 최적화기 통계 갱신
ALTER SYSTEM FLUSH SYS_STAT;

-- PVO Statement 캐시 초기화
ALTER SYSTEM FLUSH PVO_CACHE;

-- OS 페이지 캐시 강제 해제
ALTER SYSTEM FLUSH PAGE_CACHE;

-- TAG 메타데이터 캐시 초기화
ALTER SYSTEM FLUSH TAG_CACHE;
```

---

### INSTALL LICENSE

```text
-- 기본 경로 ($MACHBASE_HOME/conf/license.dat)
alter_system_install_license_stmt ::= 'ALTER SYSTEM INSTALL LICENSE'

-- 지정 경로
alter_system_install_license_path_stmt ::= 'ALTER SYSTEM INSTALL LICENSE' '=' "'" path "'"
```

두 명령 중 설치할 파일 위치에 맞는 하나만 실행합니다. 경로는 DB 서버를 기준으로 합니다.
설치 뒤 [라이선스 유형과 사용량](/kr/dbms/operations/license/)을 조회합니다.
이미 조회가 차단된 경우 [오류 3038 확인 절차](/kr/dbms/troubleshooting/express-3038/)를 따르세요.

```sql
-- 기본 경로에서 설치
ALTER SYSTEM INSTALL LICENSE;

-- 지정 경로에서 설치
ALTER SYSTEM INSTALL LICENSE = '/tmp/new_license.dat';
```

---

### CHECK DISK_USAGE

```text
alter_system_check_disk_stmt ::= 'ALTER SYSTEM CHECK DISK_USAGE'
```

`V$STORAGE`의 `DC_TABLE_FILE_SIZE` 값을 파일 시스템에서 재계산합니다. 프로세스 장애나 정전 후 사용량이 부정확할 때 사용합니다.

```sql
ALTER SYSTEM CHECK DISK_USAGE;
```

---

### SET (시스템 속성 동적 변경)

```text
alter_system_set_stmt ::=
    'ALTER SYSTEM SET' property_name '=' value_expr

value_expr ::=
    value
  | property_name '|'  number   -- 비트 OR (플래그 추가)
  | property_name '&' '~' number -- 비트 AND NOT (플래그 제거)
```

다음은 변경 가능한 속성의 예입니다. 기존 값을 기록하고 지원 범위 안에서 한 번에 한 항목을 바꿉니다.

| 속성 | 설명 |
|------|------|
| `QUERY_PARALLEL_FACTOR` | 쿼리 병렬 처리 스레드 수 |
| `DEFAULT_DATE_FORMAT` | 기본 날짜 형식 (예: `'YYYY-MM-DD HH24:MI:SS'`) |
| `TRACE_LOG_LEVEL` | 트레이스 로그 레벨 (비트 플래그) |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 디스크 컬럼형 페이지 캐시 최대 크기 |
| `MAX_SESSION_COUNT` | 최대 세션 수 |
| `SESSION_IDLE_TIMEOUT_SEC` | 세션 유휴 타임아웃 (초) |
| `PROCESS_MAX_SIZE` | 프로세스 최대 메모리 크기 |
| `TAG_CACHE_MAX_MEMORY_SIZE` | TAG 캐시 최대 메모리 크기 |
| `PVO_CACHE_ENABLE` | PVO 캐시 활성화 (0/1) |
| `PVO_CACHE_MAX_MEMORY_SIZE` | PVO 캐시 최대 메모리 크기 |

```sql
-- 직접 값 설정
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
-- 변경 전 현재값 확인
SELECT NAME, VALUE, MIN, MAX
  FROM V$PROPERTY
 WHERE NAME = 'MAX_SESSION_COUNT';

-- 비트 플래그 추가 (OR)
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL | 0x00000004;

-- 비트 플래그 제거 (AND NOT)
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL & ~0x00000001;

-- 16진수로 설정
ALTER SYSTEM SET TRACE_LOG_LEVEL = 0x00000003;
```

---

## ALTER SESSION

{{< sql_syntax name="session" >}}

[INSERT_ERROR_PREVIEW / CLEAR_INSERT_ERRORS](#insert-preview)

세션 단위 파라미터를 변경합니다.

```text
alter_session_stmt ::=
    'ALTER SESSION SET' session_property_name '=' value
```

### 세션 설정 확인 {#settings90}

{{< dbms_since "v9.0.0" >}}

| ALTER SESSION SET | 값 |
|---|---|
| [STANDARD_CONFORMING_STRINGS](/kr/dbms/sql/syntax/string-literals/) | ON, OFF (기본값) |
| [TIMEZONE](/kr/dbms/reference/configuration/configuration-timezone/#zone90) | `'UTC'`, `'+0900'`, `'America/New_York'` |
| [DETAILED_ERRORS](/kr/dbms/reference/error-codes/#sqlstate) | ON, OFF (기본값) |

```sql
SELECT ID, TIMEZONE, TIMEZONE_OFFSET, STANDARD_CONFORMING_STRINGS,
       DETAILED_ERRORS FROM V$SESSION;
```

`TIMEZONE_OFFSET`은 조회 전용이며 초 단위입니다. 연결 풀에 반환하기 전에 세션 설정을 복원하세요.

`ERR-02391`의 상세 진단은 `SQLSTATE=21000`을 표시합니다. `POSITION`은 SQL 원문에서 위치를 확인할 수 있을 때만 제공됩니다. OFF 상태에서도
갱신된 SDK로 SQLSTATE를 확인할 수 있습니다. [동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#compatibility)

### SET SQL_LOGGING {#set-sql_logging}

{{< dbms_since "v8.5.0" >}}

현재 세션의 비트마스크를 `0`부터 `15`까지 십진수로 설정합니다. 변경은 즉시
적용됩니다. 새 세션은 [서버 설정값](/kr/dbms/reference/configuration/configuration/#sql_logging)(기본값 `11`)을 상속합니다.

| 비트값(십진수) | 기록 대상 |
|---|---|
| `1` | 파싱·검증·최적화를 포함한 SQL 준비 단계의 오류 |
| `2` | 직접 실행 모드에서 성공한 DDL |
| `4` | SELECT·INSERT 등 DML로 분류된 성공 문장 |
| `8` | 성공한 DELETE 문장 |

필요한 비트값을 더합니다. `3`은 `1 + 2`, `11`은 `1 + 2 + 8`이며, `15`는 네 비트를 모두 켭니다.
`0`이면 이 SQL 로그를 끕니다. 일반 DELETE는 비트값 `8`에 해당합니다. 일부 ROLLUP DELETE는
DML과 DELETE 분류에 모두 해당합니다.

```sql
ALTER SESSION SET SQL_LOGGING = 15;
SELECT ID, SQL_LOGGING FROM V$SESSION;
ALTER SESSION SET SQL_LOGGING = 0;
```

PREPARE 오류 기록에는 비트값 `1`이 필요합니다. SQL 실행 경로의 EXECUTE 오류는 해당 성공
비트가 꺼져 있어도 비트마스크가 `0`보다 크면 기록됩니다. FETCH 경로의 오류 기록에는
비트값 `2`가 필요합니다. DDL이 PREPARE 단계에서 실패하면 PREPARE 규칙을 따릅니다.
관리 명령의 기록 여부는 문장 분류와 실행 경로에 따라 결정됩니다. 이 설정은 문장 단위
트레이스 로그를 제어합니다. Append 호출과 행별 변경 이력의 감사는 별도로 구성합니다.

### SET DEFAULT_DATE_FORMAT

```sql
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYYMMDD';
```

### SET SHOW_HIDDEN_COLS

`SELECT *` 시 숨김 컬럼(`_arrival_time`)을 함께 출력할지 설정합니다.

```sql
ALTER SESSION SET SHOW_HIDDEN_COLS = 1;  -- 숨김 컬럼 표시
ALTER SESSION SET SHOW_HIDDEN_COLS = 0;  -- 숨김 컬럼 숨김 (기본값)
```

### SET FEEDBACK_APPEND_ERROR

Append API에서 발생한 에러 메시지를 클라이언트로 전달할지 설정합니다.

```sql
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 1;  -- 에러 메시지 전송
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 0;  -- 에러 메시지 미전송 (기본값)
```

### SET MAX_QPX_MEM

단일 SQL이 GROUP BY, DISTINCT, ORDER BY 연산 시 사용할 수 있는 최대 메모리 (바이트 단위)입니다.

```sql
ALTER SESSION SET MAX_QPX_MEM = 1073741824;  -- 1GB
```

### SET DDL_LOCK_TIMEOUT

Standard Edition에서 충돌한 DDL 잠금을 기다릴 시간을 초 단위로 지정합니다. 기본값은 `0`,
설정 범위는 `0`~`1000000`입니다. `0`이면 기다리지 않고 즉시
`ERR-02031: Resource busy (<object>)`를 반환합니다.

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;  -- 최대 10초 대기
```

실행 중인 DDL의 대기 시간은 변경되지 않으며 새 값은 다음 DDL부터 적용됩니다. 현재 세션별
설정값은 `V$SESSION.DDL_LOCK_TIMEOUT`에서 확인합니다.

```sql
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

충돌 범위와 오류 처리 방법은 [DDL 동시성과 잠금](/kr/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)을 참고하십시오.

### SET SESSION_IDLE_TIMEOUT_SEC

세션 유휴 상태 연결 유지 최대 시간 (초 단위)입니다.

```sql
ALTER SESSION SET SESSION_IDLE_TIMEOUT_SEC = 300;  -- 5분
```

### SET QUERY_TIMEOUT

쿼리 실행 대기 최대 시간 (초 단위)입니다. 초과 시 쿼리가 자동 중단됩니다.

```sql
ALTER SESSION SET QUERY_TIMEOUT = 60;  -- 60초
```

---

## 관련 뷰

| 뷰 | 설명 |
|----|------|
| `v$session` | 현재 접속 세션 목록 및 세션별 파라미터 |
| `v$storage` | 디스크 사용량 정보 (`DC_TABLE_FILE_SIZE` 등) |
| `v$license_info` | 설치된 라이선스 정보 |
| `v$property` | 시스템 속성 및 현재 값 |

```sql
-- 세션 목록 조회
SELECT id, user_id, client_type, login_time FROM v$session;

-- 시스템 속성 확인
SELECT name, value FROM v$property WHERE name = 'TRACE_LOG_LEVEL';
```

---

## 관련 문서

- [ALTER SYSTEM 운영 가이드](/kr/dbms/operations/admin/alter-system/) - 상세 운영 절차 및 각 명령별 동작 설명
- [GRANT/REVOKE](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke) - ALTER SYSTEM 권한 부여

## TRANSACTION_BUSY_TIMEOUT_MS

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7에서 현재 연결의 쓰기 충돌 대기 시간을 설정하고 V$SESSION에서 확인합니다. 다음 SQL은 8.7에서만 실행하세요.

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT ID, TRANSACTION_BUSY_TIMEOUT_MS FROM V$SESSION;
```

9.0에서 `QUERY_TIMEOUT`은 DML 잠금 대기를 포함한 쿼리 실행 시간을 제한합니다. Standard Edition의 DDL 잠금 대기에는 `DDL_LOCK_TIMEOUT`을 사용합니다. 두 값 모두 초 단위이므로 이전 밀리초 값을 그대로 옮기지 마세요.

[9.0.0부터 지원이 종료된 프로퍼티](/kr/dbms/reference/configuration/configuration/#removed-properties-900)

## ALTER SYSTEM FLUSH RESULT_CACHE

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5에서는 `ALTER SYSTEM FLUSH RESULT_CACHE`로 캐시된 조회 결과를 비웠습니다. `V$RS_CACHE_LIST`와 `V$RS_CACHE_STAT`으로 상태를 확인합니다. 계속 지원되는 PVO Cache는 실행 계획을 재사용하며 조회 결과를 저장하지 않습니다.

[8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 적재 오류 미리보기와 초기화 {#insert-preview}

{{< dbms_since "v9.0.0" >}}

`INSERT_ERROR_PREVIEW`가 기본값 `OFF`여도 `VALIDATE`와 `ON ERROR IGNORE`는 진단 정보를 수집합니다.
`INSERT ... SELECT`와 `COPY ... FROM FILE`에 모두 적용됩니다. 이 설정은 거부한 **값 일부**를
저장할지 결정합니다. 오류 번호나 사유만 필요하면 꺼 둡니다.

| 확인할 정보 | 같은 연결에서 조회할 뷰 |
|---|---|
| 어떤 작업이었는지, 거부 행과 저장 행이 몇 개인지 | `V$INSERT_RESULT` |
| 각각의 오류에 해당하는 행 수 | `V$INSERT_ERROR_SUMMARY` |
| 어느 입력 행과 열에서 무슨 오류가 났는지 | `V$INSERT_ERRORS` |

[열 매핑 실습](/kr/dbms/sql/syntax/validate/#mapping)의 빈 `ZZ_MAP`과 3행이 든 `ZZ_SOURCE`를 사용합니다.
미리보기를 확인하려면 검사 **전**에 켭니다. 이전 검사에서 저장하지 않은 값은 복원되지 않습니다.

```sql
ALTER SESSION SET INSERT_ERROR_PREVIEW=ON;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ;

SELECT ERROR_NO, REASON, COLUMN_NAME, VALUE_KIND, VALUE_LENGTH,
       VALUE_PREVIEW, TRUNCATED
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;

```

두 번째 행의 키 중복과 세 번째 행의 길이 초과가 보입니다.
진단에 필요한 항목을 확인한 뒤 오류 정보를 지울 때만 다음 문장을 실행합니다.

```sql
ALTER SESSION SET CLEAR_INSERT_ERRORS=ON;
SELECT COUNT(*) FROM V$INSERT_ERRORS;
```

CSV 읽기 오류는 레코드 앞부분, 대상 오류는 확인 가능한 값의 일부를 최대 256바이트까지 보여 줍니다.
이진 값은 16진수로 표시하며 잘리면 `TRUNCATED=1`입니다.
상세 메시지와 값에 민감한 정보가 포함될 수 있습니다.

`CLEAR_INSERT_ERRORS=ON`은 세 진단 뷰와 미리보기 설정을 초기화합니다.
마지막 조회 결과는 0입니다.
연결을 풀에 반환하기 전에 필요한 결과를 보관하고 초기화하세요.

일반 적재 또는 `ON ERROR STOP`만 실행한 뒤 조회하면 이전 진단이 남아 있을 수 있습니다.
`EXECUTION_ID`와 대상 테이블을 같이 확인하세요.
[CSV 검증과 재적재](/kr/dbms/ingestion/validate-load/) · [오류 원인별 조치](/kr/dbms/files/read/troubleshooting/#load-errors) · [세 진단 뷰의 열](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)
