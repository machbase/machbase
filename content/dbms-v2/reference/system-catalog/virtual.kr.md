---
type: dbms-v2
title: V$ · 상태별 뷰 선택
weight: 20
toc: true
original: /kr/dbms/reference/system-catalog/virtual/
description: 세션과 실행 문장을 연결하고 서버 적용값, 디스크 사용률, 라이선스 점검 시점을 비교합니다.
nextstep: reference/system-catalog/virtual-table-full
---

{{< v2-lookup "작업에 맞는 뷰 찾기" "예) 스토리지, 세션, V$INSERT" >}}

연결은 현재 열려 있지만 쿼리는 이미 끝났을 수 있고, 방금 저장한 값이 마지막 용량 점검에는 반영되지 않았을 수 있습니다.
**어느 연결의 어느 시점**을 보고 있는지 먼저 정하세요.

{{< dbms_since >}}

| 궁금한 시점 | 첫 번째 확인 | 이어서 비교 |
|---|---|---|
| 지금 열려 있는 연결 | [V$SESSION](#vsession)의 `ID`, `CLOSED` | [V$STMT](#vstmt)의 `SESS_ID`와 문장 상태 |
| 마지막 검사나 오류 수집 적재 | 같은 연결의 [V$INSERT_RESULT](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) | `STATUS`와 `APPLY_STATUS`, 원본과 대상 건수 |
| 서버 기동과 현재 연결의 설정 | [V$PROPERTY](#vproperty)의 `VALUE`·`DEFLT` | 연결별 `QUERY_TIMEOUT`, `SQL_LOGGING` |
| 마지막 용량 점검 | [V$LICENSE_INFO](#vlicense_info) | [파일시스템 사용률](#vstorage_usage)과 목적 구분 |
| 보존 정책이 처리한 시점 | [V$RETENTION_JOB](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vretention_job) | 예정 시각과 마지막 삭제 기준 시각 |

가상 테이블은 읽기 전용입니다. 결과가 0행이면 대상 데이터베이스와 조회 계정,
계속 같은 연결을 쓰고 있는지, 지금도 해당 작업이 실행 중인지 확인하세요.

## 가상 테이블 목록

| 카테고리 | 테이블 이름 | 설명 |
|---------|------------|------|
| 세션/시스템 | `V$VERSION` | 서버 버전 정보 |
| 세션/시스템 | `V$SESSION` | 현재 접속 세션 목록 |
| 적재 | [`V$INSERT_RESULT`](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) | 검증 및 적재 결과 |
| 적재 | [`V$INSERT_ERRORS`](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-errors) | 거부 행 상세 |
| 적재 | [`V$INSERT_ERROR_SUMMARY`](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-error-summary) | 원인별 거부 건수 |
| 데이터베이스 | `V$DATABASES` | active/mounted 데이터베이스 상태 |
| 데이터베이스 | `V$DATABASE_OPERATIONS` | database lifecycle 작업 이력 |
| 세션/시스템 | `V$STMT` | 실행 중인 SQL 문장 |
| 세션/시스템 | `V$PROPERTY` | 현재 서버 설정값 |
| 세션/시스템 | `V$SYSMEM` | 시스템 메모리 사용량 |
| 세션/시스템 | `V$SYSSTAT` | 시스템 통계 정보 |
| 세션/시스템 | `V$SYSTIME` | 시스템 시간 통계 |
| 스토리지 | `V$STORAGE` | 스토리지 파일 크기 요약 |
| 스토리지 | `V$STORAGE_USAGE` | 디스크 사용량과 한계 비율 |
| 스토리지 | `V$STORAGE_TABLES` | 테이블별 스토리지 사용량 |
| 스토리지 | `V$STORAGE_MOUNT_DATABASES` | 마운트된 백업 데이터베이스 |
| 태그 Rollup | `V$ROLLUP` | Rollup 작업 상태 |
| TAG 테이블 | `V$<TABLE>_STAT` | 테이블별 tag와 축 통계. 실제 이름은 TAG 테이블 이름에 따라 생성 |
| 라이선스 | `V$LICENSE_INFO` | 라이선스 정보 |
| 내부 동기화 | [V$MUTEX](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vmutex) | 서버 내부 뮤텍스 상태. 특정 업무 행을 잠근 연결 목록으로 사용하지 않음 |
| 캐시 | [V$PVO_CACHE_STAT](/kr/dbms-v2/reference/configuration/pvo-cache/#캐시-상태-확인) | Standard의 실행 계획 재사용·메모리 현황 |
| 검색 | [V$TEXT_INDEXES](/kr/dbms-v2/reference/system-catalog/search-indexes/#vtext_indexes), [V$VECTOR_INDEXES](/kr/dbms-v2/reference/system-catalog/search-indexes/#vvector_indexes) | BM25, HNSW와 IVF의 상태 및 미반영 자료 |
| 검색 | [V$VECTOR_IVF_MEMORY](/kr/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory) | 전역 IVF 메모리의 예약·사용·잔존량 |

`V$<TABLE>_STAT`은 TAG 테이블마다 동적으로 생성되므로 고정된 전역 가상 테이블 목록과
구분합니다. 시간축 및 거리축별 컬럼 이름과 타입은
[TAG별 통계 뷰](/kr/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema)를 참고하십시오.

## V$VERSION

서버 버전 정보를 조회합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `BINARY_SIGNATURE` | 서버 버전 문자열 |

```sql
SELECT binary_signature FROM v$version;
```

9.0에서 저장점을 사용할 수 있는지도 같이 확인하려면 다음 세 열을 읽습니다.

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`TX_SAVEPOINTS`는 [저장점 기능](/kr/dbms-v2/tables/transaction/transaction/#transaction-savepoints)의 지원 표시입니다.
Standard에서 1, Cluster에서 0입니다. 현재 열려 있는 저장점의 수와 구분하세요.
`EDITION`은 서버 에디션이고 구체적인 라이선스 유형은 [V$LICENSE_INFO](#vlicense_info)에서 확인합니다.

## V$DATABASES

활성 데이터베이스와 읽기 전용으로 연결한 백업을 구분합니다.
`DATABASE_ID`는 논리 데이터베이스를 가리키고 `TABLESPACE_ID`는 저장 공간을 가리킵니다.

| 컬럼 | 설명 |
|------|------|
| `DATABASE_ID` | 논리 데이터베이스 식별자 |
| `SOURCE_DATABASE_ID` | mounted backup의 원본 database 식별자 |
| `NAME` | database 이름 또는 mounted alias |
| `KIND` | `ACTIVE` 또는 `MOUNTED` |
| `ACCESS_MODE` | `READ_WRITE` 또는 `READ_ONLY` |
| `CAN_USE` | `USE`로 선택할 수 있는지 여부 |
| `STATE` | lifecycle 상태 |
| `IS_DEFAULT` | 기본 `MACHBASEDB` 여부 |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

`KIND`가 `MOUNTED`라면 [연결한 백업의 경로와 데이터 범위](/kr/dbms-v2/reference/system-catalog/vstorage-mount/)를 확인하세요.
읽기 전용 별칭에서 원본 데이터 변경을 기대하면 안 됩니다.
사용할 DB가 보이지 않으면 연결 계정, [다중 DB 권한](/kr/dbms-v2/operations/admin/multi-database/)과 현재 DB를 대조합니다.

## V$DATABASE_OPERATIONS

`CREATE`, `ALTER`, `DROP`, `BACKUP`, `RESTORE`, `MOUNT`, `UMOUNT` 작업의 상태와 오류를
조회합니다. `FAILED_NEEDS_ACTION`이면 실제 `V$DATABASES` 상태와 서버 로그를 함께 확인하세요.

| 컬럼 | 설명 |
|------|------|
| `OPERATION_ID` | operation 식별자 |
| `DATABASE_ID` | 대상 logical database 식별자 |
| `DATABASE_NAME` | 대상 database 이름 |
| `STATE` | operation 상태 |
| `LAST_ERROR` | 실패 원인 |
| `CREATED_AT` | 생성 시각 |
| `UPDATED_AT` | 마지막 변경 시각 |

```sql
SELECT operation_id, database_name, state, last_error
  FROM v$database_operations
 ORDER BY operation_id DESC;
```

최근 작업이 없는 경우 0행일 수 있습니다. 현재 연결 상태는 위 `V$DATABASES`에서, 작업별 원인은
여기의 `OPERATION_ID`와 `LAST_ERROR`에서 확인하세요. 같은 작업을 반복하기 전에 두 결과를 먼저 비교합니다.

## V$SESSION

현재 접속 세션의 목록과 상태를 표시합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `ID` | 세션 식별자 |
| `CLOSED` | 연결이 닫혀있는지 여부 (0: 활성) |
| `USER_ID` | 사용자 식별자 |
| `LOGIN_TIME` | 접속 시각 |
| `CLIENT_TYPE` | 접속 클라이언트 타입 |
| `USER_NAME` | 사용자 이름 |
| `USER_IP` | 사용자 IP 주소 |
| `SQL_LOGGING` | 세션별 SQL 트레이스 로그 비트마스크. 초기값은 서버 설정값(기본값 `11`)을 상속합니다. [SET SQL_LOGGING](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging)을 참고하세요. |
| `IDLE_TIMEOUT` | 유휴 상태 세션 종료 시간 (초) |
| `QUERY_TIMEOUT` | 쿼리 실행 및 응답 대기 제한(초). 9.0에서는 DML 잠금 대기 포함 |
| `DDL_LOCK_TIMEOUT` | Standard 전용 DDL 잠금 대기 시간(초). 0이면 즉시 오류 |
| `CURRENT_DB_ID`, `CURRENT_DB_NAME` | 현재 연결이 사용하는 논리 DB의 식별자와 이름 |
| `TIMEZONE`, `TIMEZONE_OFFSET` | 연결 시간대와 현재 UTC 시차(초) |

```sql
-- 현재 활성 세션 목록
SELECT id, user_name, user_ip, client_type, login_time
  FROM v$session
 WHERE closed = 0
 ORDER BY login_time;
```

`V$PROPERTY.VALUE`에서 현재 적용 중인 서버 설정값을 확인합니다. `V$SESSION`의 각 행은 해당 세션의 비트마스크를 표시합니다.

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'SQL_LOGGING';
SELECT ID, SQL_LOGGING FROM V$SESSION;
```

### 서버 기본값과 기존 연결 비교

서버 설정을 바꿨더라도 연결 풀이 기존 연결을 유지하고 있거나 앱이 세션 설정을 바꿨을 수 있습니다.
다음은 9.0 Standard에서 서버와 연결의 값을 나란히 확인하는 절차입니다.

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('SQL_LOGGING', 'SESSION_QUERY_TIMEOUT_SEC',
               'SESSION_IDLE_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT')
ORDER BY name;

SELECT id, current_db_name, sql_logging, query_timeout, idle_timeout, ddl_lock_timeout
FROM v$session WHERE closed = 0 ORDER BY id;
```

예를 들어 서버 기본값 `SQL_LOGGING=11`이고 기존 연결만 다른 값이면
[세션 SQL 로그](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging) 설정을 확인하세요.
`QUERY_TIMEOUT`과 `IDLE_TIMEOUT`이 0이면 두 시간 제한이 해제된 상태이고,
`DDL_LOCK_TIMEOUT`이 0이면 충돌한 DDL은 기다리지 않습니다.
Cluster에서는 `DDL_LOCK_TIMEOUT`을 제외하고 확인하세요.

## V$STMT

현재 실행 중이거나 대기 중인 SQL 문의 정보를 표시합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `ID` | 쿼리 식별자 |
| `SESS_ID` | 쿼리를 실행한 세션 식별자 |
| `STATE` | 쿼리 상태 |
| `RECORD_SIZE` | SELECT 수행 시 결과 레코드 크기 |
| `QUERY` | 쿼리 구문 |

```sql
-- 실행 중인 쿼리 확인
SELECT id, sess_id, state, query
  FROM v$stmt
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%'
    OR state LIKE 'Append in progress%';
```

위 조건은 실행·결과 수신·Append **진행 중**인 경우만 선택합니다.
예를 들어 `Fetch prepared` 상태의 문장은 빠집니다. 0행을 접속자가 없다는 뜻으로 해석하지 마세요.
아래 예제는 SQL 본문을 출력하지 않고 활성 세션과 문장을 연결합니다.

```sql
SELECT s.id AS session_id, s.current_db_name, q.id AS stmt_id, q.state
FROM v$session s JOIN v$stmt q ON q.sess_id = s.id
WHERE s.closed = 0
ORDER BY s.id, q.id LIMIT 10;
```

`SESSION_ID`가 같은 행이 여러 개면 같은 연결에서 열어 둔 문장을 각각 확인하세요.
문장이 없는 연결은 이 내부 조인 결과에서 빠집니다. 접속 자체는 `V$SESSION`에서 확인합니다.
Cluster에서는 노드 이름도 대조합니다. 외부에 결과를 공유할 때는 사용자 주소, 문장 원문과 입력값을 가리세요.

## V$PROPERTY

`VALUE`는 서버에 적용한 값이고 `DEFLT`는 내장 기본값입니다.
개별 연결에서 바꾼 시간 제한은 `V$SESSION`에서 확인하세요.
같은 이름이 표시돼도 [호환성 때문에 값만 보존하는 설정](/kr/dbms-v2/reference/configuration/configuration/#collector_timeout_sec)이 있습니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `NAME` | 프로퍼티 이름 |
| `VALUE` | 현재 설정값 |
| `TYPE` | 데이터 타입 |
| `DEFLT` | 기본값 |
| `MIN` | 최솟값 |
| `MAX` | 최댓값 |

```sql
-- 특정 설정값 확인
SELECT name, value, deflt
  FROM v$property
 WHERE name IN ('PORT_NO', 'TRACE_LOG_LEVEL', 'MAX_SESSION_COUNT');

-- 기본값과 다른 설정만 조회
SELECT name, value, deflt
  FROM v$property
 WHERE value <> deflt
 ORDER BY name;
```

두 번째 조회는 `<>`로 현재 값과 기본값이 다른 항목을 찾습니다.
서버가 기본값으로 동작하는 항목은 이 결과에 나오지 않습니다. 특정 설정을 찾을 때는
첫 번째 조회처럼 이름을 지정해 현재 값과 기본값을 함께 보세요.

## 8.7.0부터 지원이 종료된 카탈로그 {#removed-catalogs-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

다음 카탈로그는 8.5 계열에서 사용합니다. 대체 기능과 업그레이드 후 확인 절차는
[8.7.0에서 제거된 기능](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)을 참고하세요.

| 기능 | 카탈로그 | 지원 상태 |
|---|---|---|
| DB HTTP/REST | `V$HTTP_STATUS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| Result Cache | `V$RS_CACHE_LIST`, `V$RS_CACHE_STAT` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| STREAM SQL | `SYS_STREAM_STMTS`, `V$STREAMS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

기존 컬럼과 조회 예제는 [시스템 카탈로그](/kr/dbms-8.5/configuration/virtual-table/)에서 확인하세요.

## V$STORAGE_USAGE

`DBS_PATH`가 위치한 파일시스템의 사용 상태입니다. 같은 파일시스템에 다른 응용프로그램이
남긴 자료도 포함될 수 있습니다. Express에서 조회를 제한할 때 사용하는 DBS 파일 합계는
[별도 기준](/kr/dbms-v2/operations/license/#thresholds)으로 집계합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `TOTAL_SPACE` | 데이터 디렉터리가 위치한 파일시스템의 총 용량(MiB) |
| `USED_SPACE` | 해당 파일시스템의 사용량(MiB) |
| `USED_RATIO` | 사용량 비율 (%) |
| `RATIO_CAP` | 사용률 한계(%). `DISK_USED_RATIO_CAP=0`이면 100으로 표시 |

```sql
SELECT total_space, used_space, used_ratio, ratio_cap
  FROM v$storage_usage;
```

### RATIO_CAP이 100으로 보일 때

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('DISK_USED_RATIO_CAP', 'DBS_PATH') ORDER BY name;
```

`DISK_USED_RATIO_CAP`의 기본값 0은 설정에 의한 사용률 제한을 적용하지 않는다는 뜻입니다.
이때 `RATIO_CAP`에는 100이 나옵니다. 실제로 디스크에 여유 공간이 있다는 보장은 없습니다.
Standard에서 1~99를 지정하면 `USED_RATIO`가 그 비율에 도달할 때 입력과 인덱스 구축에 영향을 줍니다.
Cluster에서는 이 설정에 0만 허용됩니다.

| 증상 | 대조할 값 |
|---|---|
| 입력·인덱스 구축이 멈춤 | `USED_RATIO`와 설정한 `DISK_USED_RATIO_CAP`, 실제 여유 공간과 로그 |
| 기본 Express에서 새 SELECT가 차단됨 | [오류 3038과 최근 성공한 점검 로그](/kr/dbms-v2/troubleshooting/express-3038/). 차단 중에는 이 조회도 실행되지 않음 |
| 특정 테이블이 차지하는 공간을 찾음 | [V$STORAGE_TABLES](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vstorage_tables)의 ID·테이블스페이스와 [M$SYS_TABLES](/kr/dbms-v2/reference/system-catalog/meta/#msys_tables) 비교 |

## V$SYSMEM

시스템 메모리 사용량을 조회합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `ID` | 메모리 매니저 식별자 |
| `NAME` | 메모리 매니저 이름 |
| `USAGE` | 현재 사용량 |
| `MAX_USAGE` | 기록된 최대 사용량 |

```sql
SELECT name, usage, max_usage
  FROM v$sysmem
 ORDER BY usage DESC;
```

`USAGE`는 해당 관리 항목이 현재 사용 중인 바이트 수입니다. `MAX_USAGE`는 관측한 최고값입니다.
시점이 다른 최고값을 합쳐 서버 전체 최대 사용량으로 표시하지 마세요.
[서버의 메모리 상한](/kr/dbms-v2/reference/configuration/configuration/#memory-budget)과 운영체제에서 보이는 프로세스 메모리도 각각 구분합니다.

## V$LICENSE_INFO

서버 라이선스 정보를 조회합니다.

| 컬럼 이름 | 설명 |
|----------|------|
| `ID` | 라이선스 ID |
| `ISSUE_DATE` | 발행일 |
| `TYPE` | 라이선스 유형 |
| `CUSTOMER` | 고객사 이름 |
| `PROJECT` | 프로젝트 이름 |
| `INSTALL_DATE` | 설치일 |
| `VIOLATE_STATUS` | 라이선스 위반 상태 |
| `VIOLATE_MSG` | 라이선스 위반 메시지 |

```sql
SELECT id, type, customer, issue_date,
       install_date, violate_status, violate_msg
  FROM v$license_info;
```

Express에서 `VIOLATE_STATUS`가 0이어도 사용량 경고 구간일 수 있습니다.
`VIOLATE_MSG`에 표시되는 DBS 사용량은 마지막 성공 점검 시점의 값입니다.
[용량별 경고와 제한](/kr/dbms-v2/operations/license/#thresholds)에서 기준과 차단 경계를 대조합니다.
진단을 공유할 때는 고객명, 라이선스 ID와 프로젝트 이름을 제외하세요.

## 전체 가상 테이블 목록 확인

```sql
-- 현재 서버에서 조회 가능한 V$ 가상 테이블 전체 목록
SELECT name
  FROM v$tables
 WHERE name LIKE 'V$%'
 ORDER BY name;
```

> 가상 테이블은 읽기 전용입니다. 클러스터 에디션에서만 제공되는 테이블(V$NODE_STATUS, V$REPLICATION 등)은 Standard 에디션에서 조회되지 않습니다.

## 9.0.0의 카탈로그 변경 {#removed-catalogs-900}

| 카탈로그 항목 | 이전 용도 | 지원 상태 |
| --- | --- | --- |
| `SYS_COLLECTORS` | 등록된 Collector | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SYS_COLLECTORMANAGERS` | Collector 관리자와 접속 주소 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `V$SESSION.TRANSACTION_BUSY_TIMEOUT_MS` | 8.7 세션의 쓰기 대기 시간(밀리초) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

[9.0.0부터 지원이 종료된 기능](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900)
