---
type: dbms-v2
title: Standard 설정 키와 기본값
weight: 10
toc: true
original: /kr/dbms/reference/configuration/configuration/
description: 검색창에 PORT_NO처럼 설정명을 입력하거나 캐시, 메모리 같은 용도로 찾아보세요.
---

{{< v2-lookup "설정 키 찾기" "예) PORT_NO, 메모리, CACHE" >}}

값을 변경하기 전 현재 값을 기록합니다. 기본값과 패키지의 예시 설정은 다를 수 있습니다.
Express 라이선스가 고정하는 항목은 [저장소와 자원 설정](/kr/dbms-v2/operations/license/)도 함께 확인하세요.

{{< dbms_since >}}

`$MACHBASE_HOME/conf/machbase.conf` 파일에서 설정하는 Standard Edition 주요 프로퍼티
사전입니다. 별도 표시가 없는 한 서버 재시작이 필요합니다.

## 서버 기본 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | 클라이언트 TCP/IP 연결 포트 |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | 클라이언트 리스너 바인드 IP. `0.0.0.0`은 모든 인터페이스 |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | 원격 접속 허용 여부. 0이면 로컬만 허용 |
| `MAX_SESSION_COUNT` | 4096 | 64~2^64-1 | 동시 세션 최대 개수 |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | 세션당 최대 statement 수 |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | 세션 유휴 타임아웃(초). 0이면 비활성 |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | 쿼리 실행 타임아웃(초). 0이면 비활성 |
| `UNIX_PATH` | machbase-unix | - | Unix domain socket 파일 이름 |
| `DBS_PATH` | ?/dbs | - | 데이터베이스 파일 저장 경로(`?`는 `$MACHBASE_HOME`) |
| `PID_PATH` | ?/conf | - | PID 파일 저장 경로 |

## CPU / 스레드 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `CPU_COUNT` | 1 | 0~2^32-1 | 사용할 CPU 수. 0이면 전체 사용 |
| `CPU_PARALLEL` | 1 | 1~2^32-1 | CPU당 병렬 스레드 수 |
| `CPU_AFFINITY_BEGIN_ID` | 0 | 0~2^32-1 | CPU 친화도 시작 번호 |
| `CPU_AFFINITY_COUNT` | 0 | 0~2^32-1 | CPU 친화도 사용 수. 0이면 전체 |
| `DISK_IO_THREAD_COUNT` | 3 | 1~2^32-1 | 디스크 I/O 스레드 수 |
| `INDEX_BUILD_THREAD_COUNT` | 3 | 0~2^32-1 | 인덱스 빌드 스레드 수. 0이면 인덱스 생성 안 함 |
| `INDEX_LEVEL_PARTITION_BUILD_THREAD_COUNT` | 3 | 1~1024 | LSM 인덱스 병합 스레드 수 |
| `INDEX_LEVEL_PARTITION_AGER_THREAD_COUNT` | 1 | 1~1024 | LSM 인덱스 불필요 파일 삭제 스레드 수 |
| `QUERY_PARALLEL_FACTOR` | 0 | 0~100 | 병렬 질의 실행 스레드 수. Standard 기본값 0, Cluster 기본값 4 |

## 메모리 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 8GB | 1GB~2^64-1 | 서버 프로세스 최대 메모리(바이트). 배포 샘플은 `16GB`로 설정되어 있을 수 있음 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | 로그 테이블 입력 버퍼 상한. 전체 메모리 예산 안에서 조정 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | 서버 시작 시 사전 확보 메모리 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | 컬럼 파티션 메모리 블록 크기 |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | 데이터 일관성/복구용 double write 파일 초기 크기 |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | double write 파일 확장 크기 |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 2GB | 0~2^64-1 | 페이지 캐시 최대 크기(바이트) |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Volatile/Lookup 테이블 전체 메모리 한도 |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | GROUP BY/ORDER BY 등 쿼리 처리기 최대 메모리 |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup 임시 테이블 페이지 크기(바이트) |

## 디스크 I/O 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | 디스크 I/O 버퍼 수 |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | 쓰기 Direct I/O 사용 여부. ZFS 등 미지원 파일시스템은 0으로 설정 |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | 읽기 Direct I/O 사용 여부 |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Direct I/O 시 fsync 사용 여부 |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | 동기화 정책. 0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | 파티션 파일 디스크 반영 주기(초) |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | 컬럼 파티션이 가득 찼을 때만 flush할지 여부 |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | 테이블 체크포인트 주기(초) |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | 인덱스 체크포인트 주기(초) |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | LOG 시각 역전 시 1=직전 시각+1ns로 보정, 0=입력 거부 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | 메모리 사용량 임계값(%). 초과 시 입력 속도 저하 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | 임계값 초과 시 레코드당 대기 시간(ms) |

LOG의 `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1`은 명시한 과거 시각을 그대로
저장한다는 뜻이 아닙니다.
직전 `_ARRIVAL_TIME`보다 작은 값은 보정됩니다. 같은 시각은 이 역전 조건에 해당하지
않으므로 모든 행의 시각이 고유해지는 것도 아닙니다.
이관 시에는 [시간 모델](/kr/dbms-v2/tables/log/arrival-time-model/)의 정렬과 대상 상태를
함께 확인하세요.

## 인덱스 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `DEFAULT_LSM_MAX_LEVEL` | 2 | 0~3 | LSM 인덱스 기본 최대 레벨 |
| `INDEX_BUILD_MAX_ROW_COUNT_PER_THREAD` | 100000 | 1~2^32-1 | 인덱스 빌드 시작 기준 미인덱싱 레코드 수 |
| `INDEX_FLUSH_MAX_REQUEST_COUNT_PER_INDEX` | 3 | 1~2^32-1 | 인덱스당 최대 flush 요청 수 |
| `INDEX_LEVEL_PARTITION_BUILD_MEMORY_HIGH_LIMIT_PCT` | 70 | 0~100 | LSM 인덱스 생성 최대 메모리 사용 비율(%) |
| `DISK_COLUMNAR_INDEX_SHUTDOWN_BUILD_FINISH` | 0 | 0~1 | 종료 시 인덱스를 디스크에 모두 반영할지 여부 |
| `DISK_COLUMNAR_INDEX_FDCACHE_COUNT` | 0 | 0~2^32-1 | 오픈 인덱스 파티션 파일 디스크립터 수 |
| `DISK_COLUMNAR_TABLE_COLUMN_FDCACHE_COUNT` | 0 | 0~2^32-1 | 오픈 컬럼 파일 디스크립터 수 |
| `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 100MB | 0~2^64-1 | `_ARRIVAL_TIME` 컬럼 MINMAX 캐시 크기(바이트) |

## TAG 테이블 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAG 캐시 사용 범위(비트 OR). 0=사용 안 함, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | TAG 캐시 풀 1개당 최대 메모리(바이트) |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAG 캐시 풀 개수. 전체 한도 = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | 메모리 인덱스 유형. 0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-Tree 인덱스 차수. `TAG_MEMORY_INDEX_TYPE=1`일 때 적용 |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | TAG_NAME 없을 때 처리. 0=실패, 1=이름만 삽입, 2=메타데이터 포함 삽입 |
| `TAG_TABLE_META_MAX_SIZE` | 524288000 | 1MB~2^32-1 | TAGDATA 테이블 메타데이터 최대 메모리(바이트) |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | Tag 테이블 Key Value 파티션 수 |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tag 데이터 파티션 크기(바이트) |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | 롤업 스레드 1회 패치 데이터 수. 0이면 무제한 |

## 보안 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `ENABLE_CASE_SENSITIVE_PASSWORD` | 0 | 0~1 | 비밀번호 대소문자 구분 여부. 0이면 대문자로 변환 |

## 세션 / 쿼리 설정

`TABLE_SCAN_DIRECTION`은 TAG 전용 설정이 아닙니다. LOG 등 스캔 방향을 사용하는
쿼리에도 영향을 줄 수 있으며, 최종 출력 정렬을 보장하는 설정도 아닙니다.
출력 순서는 ORDER BY로 지정하고 실제 접근 경로는 EXPLAIN으로 확인하세요.

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `TABLE_SCAN_DIRECTION` | 0 | -1~1 | -1=역방향, 0=테이블 유형 기본값, 1=정방향 |
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | Standard Edition DDL 잠금 대기 시간(초). 0이면 즉시 오류 반환 |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | `SELECT *`에서 `_ARRIVAL_TIME` 컬럼 표시 여부 |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | `DURATION` 미지정 SELECT의 기본 시작 오프셋(초) |
| `DURATION_GAP` | 0 | 0~2^31-1 | `DURATION` 미지정 SELECT의 기본 기간(초) |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | Lookup 테이블 Append 시 중복 키 처리. 0=실패, 1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | 내부 선형 해시 초기 버킷 비트 수 |

`machbase.conf`의 `DDL_LOCK_TIMEOUT`은 서버를 재시작한 뒤 새 세션에 복사됩니다. 현재 세션의
값은 `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`로 변경하고 `V$SESSION`에서 확인합니다.
Cluster Edition은 이 프로퍼티를 제공하지 않습니다.

## TRANSACTION 설정

{{< dbms_since "v9.0.0" >}}

[9.0.0부터 지원이 종료된 프로퍼티](#removed-properties-900)

같은 행이나 고유 키의 쓰기 잠금은 상대 트랜잭션이 끝날 때까지 대기할 수 있습니다. 서로 겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도 `QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 별도 `DDL_LOCK_TIMEOUT`(초)을 사용합니다.

[두 연결 실습](/kr/dbms-v2/tables/transaction/locking-conflict-timeout/)

## 로그 / 진단 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| [`SQL_LOGGING`](#sql_logging) | 11 | 0~15 | SQL 트레이스 로그의 서버 기본 비트마스크. 새 세션이 이 값을 상속합니다. |
| `TRACE_LOG_LEVEL` | 277 | 0~2^32-1 | 서버 내부 모듈 진단 로그를 선택하는 비트마스크 |
| `TRACE_LOGFILE_PATH` | ?/trc | - | 트레이스 로그 파일 저장 경로 |
| `TRACE_LOGFILE_SIZE` | 10MB | 1MB~2^32-1 | 트레이스 로그 파일 최대 크기(바이트) |
| `TRACE_LOGFILE_COUNT` | 1000 | 1~2^32-1 | 트레이스 로그 파일 최대 개수 |
| `DUMP_TRACE_INFO` | 300 | 0~2^32-1 | DBMS 상태를 trc에 기록하는 주기(초). 0이면 비활성 |
| `DUMP_APPEND_ERROR` | 0 | 0~1 | Append API 오류 시 trc에 기록 여부. 테스트 목적으로만 사용 권장 |
| `FEEDBACK_APPEND_ERROR` | 1 | 0~1 | Append 오류 데이터를 클라이언트에 전송할지 여부 |
| `GEN_CORE_FILE` | 1 | 0~1 | 비정상 종료 시 core 파일 생성 여부 |
| `GEN_CALLSTACK_FOR_ABORT_ERROR` | 0 | 0~1 | 비정상 종료 시 call stack 기록 여부 |

### SQL_LOGGING {#sql_logging}

{{< dbms_since "v8.5.0" >}}

`machbase.conf`에서 `SQL_LOGGING`을 설정하고 서버를 재시작하면 새 기본값이 적용됩니다.
새 세션은 서버값을 상속합니다. 이 프로퍼티는 재시작이 필요하므로
`ALTER SYSTEM SET SQL_LOGGING`은 `ERR-02290`을 반환합니다. 현재 세션의 변경 방법과 비트 정의는
[SET SQL_LOGGING](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging)을 참고하세요.

```ini
SQL_LOGGING = 11
```

SQL 로그는 `TRACE_LOGFILE_PATH` 아래의 공용 `machbase.trc`에 기록됩니다.
`TRACE_LOG_LEVEL`은 서버 내부 모듈의 진단 로그를 제어합니다. 이 값이 `0`이어도
`SQL_LOGGING`으로 켠 SQL 로그는 기록될 수 있습니다.

## 8.7.0부터 지원이 종료된 프로퍼티 {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

다음 프로퍼티는 8.5 계열에서 사용합니다. 이후 버전의 서버를 시작하기 전에
`machbase.conf`에서 제거하세요. 대체 기능은 [8.7.0에서 제거된 기능](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)을 참고하세요.

아래는 8.5 서버 내장 기본값입니다. 배포 설정 파일의 값은 다를 수 있습니다. Cluster 관리용 `HTTP_ADMIN_PORT` 등은 유지합니다.

| 프로퍼티 | 이전 기본값 | 이전 용도 | 지원 상태 |
| --- | --- | --- | --- |
| `HTTP_AUTH` | 0 | DB HTTP 인증 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_ENABLE` | 1 | DB HTTP 서비스 활성화 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_MAX_MEM` | 512 MiB | HTTP 메모리 한도 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_PORT_NO` | 5657 | DB HTTP 수신 포트 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_APPROXIMATE_RESULT_ENABLE` | 0 | 근사 결과 캐시 사용 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_ENABLE` | 1 | 결과 캐시 활성화 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_PER_QUERY` | 16 MiB | 쿼리별 캐시 메모리 한도 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_SIZE` | 512 MiB | 전체 캐시 메모리 한도 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_RECORD_PER_QUERY` | 10,000 | 쿼리별 결과 행 수 한도 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_TIME_BOUND_MSEC` | 1,000 ms | 캐시 대상 쿼리의 실행 시간 기준 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_THREAD_COUNT` | 4 | STREAM 작업 스레드 수 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_WAIT_MS` | 10 ms | STREAM 대기 간격 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

## 9.0.0부터 지원이 종료된 프로퍼티 {#removed-properties-900}

9.0 서버를 시작하기 전에 `machbase.conf`에서 다음 7개 키를 제거합니다. 이전 서버용 설정 파일은 따로 보관합니다.

| 프로퍼티 | 이전 기본값 | 이전 용도 | 지원 상태 |
| --- | --- | --- | --- |
| `TRANSACTION_BUSY_TIMEOUT_MS` | 30,000 → 0 ms | 8.7에서 재시도 가능한 쓰기 충돌의 대기 시간입니다. -1은 해제 또는 취소까지 대기하고 0은 즉시 반환합니다. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_SYNCHRONOUS` | 2 | 8.7 TRANSACTION 내구성 수준입니다. 1 = NORMAL, 2 = FULL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_JOURNAL_MODE` | 4 | 8.7 TRANSACTION 저널 모드(0~4)입니다. 0 = DELETE, 4 = WAL. | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_SYNCHRONOUS` | Standard 2 / Cluster 1 | 메타데이터 동기화 수준(0~3) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_JOURNAL_MODE` | Standard 0 / Cluster 4 | 메타데이터 저널 모드(0~5) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_TRACE_FAILURE` | 1 | SQLite 실패 추적 설정(0 또는 1) | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_LONG_TERM_INTERVAL` | 1,000,000 | SQLite 장시간 작업 기준 간격 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

`TRANSACTION_BUSY_TIMEOUT_MS` 기본값은 8.7.0~8.7.2에서 30,000ms였으며 8.7.3부터 0ms로 변경되었습니다.

9.0에서 `QUERY_TIMEOUT`은 DML 잠금 대기를 포함한 쿼리 실행 시간을 제한합니다. Standard Edition의 DDL 잠금 대기에는 `DDL_LOCK_TIMEOUT`을 사용합니다. 두 값 모두 초 단위이므로 이전 밀리초 값을 그대로 옮기지 마세요.

### COLLECTOR_TIMEOUT_SEC

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5와 8.7에서 `COLLECTOR_TIMEOUT_SEC`는 Collector의 제한 시간(기본 30초)을 설정했습니다. 9.0에서도 설정 파일 호환을 위해 키를 허용하며 `V$PROPERTY`에 표시하지만 값은 사용하지 않습니다.

[9.0.0부터 지원이 종료된 기능](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## 프로퍼티 조회 예시

```sql
-- 현재 적용된 프로퍼티 값 전체 조회
SELECT name, value, type FROM v$property ORDER BY name;

-- 특정 프로퍼티 상세 조회
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

동적 변경 가능한 프로퍼티는 서버 재시작 없이 `ALTER SYSTEM SET`으로 변경할 수 있습니다.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

## VECTOR_IVF_MEMORY_LIMIT

{{< dbms_since "v9.0.0" >}}

| 항목 | 값 |
|---|---|
| 대상 | Standard Edition의 IVF 인덱스 |
| 단위 | 바이트 |
| 기본값 | 1073741824 (1 GiB) |
| 최솟값 | 1048576 (1 MiB) |
| 최댓값 | 9223372036854775807 |
| 동적 변경 | 지원하지 않음. 설정 파일 변경 후 서버 재시작 |

```ini
VECTOR_IVF_MEMORY_LIMIT=1073741824
```

IVF의 구축, 캐시, 검색에 사용하는 서버 전체 메모리 예산입니다.
기본 1 GiB에서 BUILD는 512 MiB, CACHE와 SEARCH는 각각 256 MiB입니다.
HNSW, 일반 SQL 메모리, DB 버퍼, OS 파일 캐시나 프로세스 RSS 전체 상한은 아닙니다.

SEARCH는 작업당 검색 예산의 1/8을 예약하고 최대 8개 작업을 접수합니다.
작업이 끝나도 잔존 메모리가 있으면 새 예약의 여유가 줄 수 있습니다.
예산 부족으로 대기할 때는 열린 cursor와 트랜잭션의 수명도 확인합니다.
수치를 올리기 전에는 OS와 다른 서버 메모리 사용량을 함께 확인합니다.

[V$VECTOR_IVF_MEMORY](/kr/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory)에서
예약량, 실사용량, 잔존량을 구분해 확인합니다.

## 원격 READ 설정 {#read-remote-properties}

{{< dbms_since "v9.0.0" >}}

다음 항목은 Standard Edition의 서버 `machbase.conf`에 지정합니다.

| 프로퍼티 | 기본값 | 의미 |
|---|---|---|
| `READ_REMOTE_CA_FILE` | 플랫폼 기본 CA | READ 및 COPY의 TLS 인증서 검증용 서버 PEM 파일. Windows 기본 파일은 `MACHBASE_HOME/conf/read-remote-ca.pem` |
| `READ_REMOTE_NETRC_FILE` | 미지정 | FTP와 FTPS에 사용하는 서버 측 .netrc 파일 |
| `READ_REMOTE_MAX_SPOOL_BYTES` | `1000000000000` | 문장별 원격 READ 입력, 배열 변환, HTTPS PUT 임시 파일의 동시 사용량 합계 한도. 범위는 1~9,223,372,036,854,775,807 |

임시 저장에는 원격 파일, 중첩 SQL 입력과 같은 문에서 사용하는 다른 READ 임시
저장도 포함됩니다. [인증 파일과 임시 공간 운영](/kr/dbms-v2/files/read/operations/#remote-read-spool)을 참고하십시오.
