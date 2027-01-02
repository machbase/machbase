---
type: dbms
title: Standard 설정 키와 기본값
weight: 10
toc: true
description: 현재 적용값, 메모리와 접속 한도, 동적 변경 범위와 8.5·8.7에서 9.0으로 이전할 때의 차이를 확인합니다.
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/configuration/configuration/
---

{{< dbms-lookup "설정 키 찾기" "예) PORT_NO, 메모리, CACHE" >}}

연결 수가 부족한지, 쿼리 하나가 메모리를 많이 쓰는지, 디스크 입력이 멈춘 것인지에 따라 확인할 설정이 다릅니다.
위 검색창에 `MAX_SESSION_COUNT`처럼 키를 입력하거나 아래에서 문제에 맞는 표를 찾으세요.

{{< dbms_since >}}

| 관찰한 현상 | 비교할 설정 |
|---|---|
| 연결이 유휴 상태에서 끊김 | [세션별 시간 제한](#timeout-scope)과 `SESSION_IDLE_TIMEOUT_SEC` |
| 연결을 닫을 때 마지막 응답이 누락됨 | [TCP 연결 종료 시 송신 대기 시간](#tcp-linger-timeout) |
| 메모리 설정값이 운영체제 사용량과 다름 | [프로세스·버퍼·쿼리별 상한](#memory-budget)과 [현재 사용량](/kr/dbms/reference/system-catalog/virtual/#vsysmem) |
| 태그 입력이나 과거 행 처리가 예상과 다름 | [TAG 입력](#tag-테이블-설정)과 [LOG 시각 역전](/kr/dbms/tables/log/arrival-time-model/) |
| 설정을 바꿔도 SQL 이력이 기록되지 않음 | [SQL_LOGGING](#sql_logging)과 [연결별 값](/kr/dbms/reference/system-catalog/virtual/#vsession) |
| 이전 서버 설정으로 기동이 안 됨 | [8.7에서 제외한 이름](#removed-properties-870), [9.0에서 제외한 이름](#removed-properties-900) |

표의 **기본값은 9.0 Standard의 서버 내장값**입니다. `machbase.conf`와 라이선스 정책, 실행 중 변경에 따라 실제 값이 달라집니다.
[조회 예제](#프로퍼티-조회-예시)로 `V$PROPERTY.VALUE`와 `DEFLT`를 비교하세요.
크기는 별도 표시가 없으면 바이트로 입력합니다. 1 MiB는 1,048,576바이트입니다.
여기에서 동적 변경을 안내하지 않은 항목은 적용 전에 [변경 방법](#dynamic-keys)을 확인하세요.

## 서버 기본 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | 클라이언트 TCP/IP 연결 포트 |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | 클라이언트 리스너 바인드 IP. `0.0.0.0`은 모든 인터페이스 |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | 원격 접속 허용 여부. 0이면 로컬만 허용 |
| `MAX_SESSION_COUNT` | 1024 | 64~2^64-1 | 동시 세션 수 상한. [9.0 변경 사항](#resource-default-history)과 [기동 시 수용량](#dynamic-keys) 확인 |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | 세션당 최대 statement 수 |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | 세션 유휴 타임아웃(초). 0이면 비활성 |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | 쿼리 실행 타임아웃(초). 0이면 비활성 |
| `TCP_LINGER_TIMEOUT` | 0 | -1~60 | TCP 연결을 닫을 때 [송신 대기 데이터 처리](#tcp-linger-timeout). 초 단위, 재시작 필요 |
| `UNIX_PATH` | machbase-unix | - | Unix domain socket 파일 이름 |
| `DBS_PATH` | ?/dbs | - | 데이터베이스 파일 저장 경로(`?`는 `$MACHBASE_HOME`) |
| `PID_PATH` | ?/conf | - | PID 파일 저장 경로 |

### TCP 연결 종료 시 송신 대기 시간 {#tcp-linger-timeout}

{{< dbms_since "v9.0.0" >}}

서버가 클라이언트와의 TCP 연결을 닫을 때 송신 버퍼에 남은 데이터를 어떻게 처리할지 정합니다.
예를 들어 서버가 마지막 조회 결과를 보냈지만 클라이언트가 아직 읽지 않은 상태에서 연결이 닫힐 수 있습니다.
기존의 즉시 종료 동작을 유지하려면 설정을 생략하거나 `0`을 사용하세요.

{{< dbms-figure "tcp-linger" >}}

| 설정값(초) | 서버의 동작 | 주의할 점 |
|---|---|---|
| `-1` | `SO_LINGER`를 끕니다. | 운영체제가 남은 데이터를 백그라운드에서 계속 전송할 수 있습니다. |
| `0` (기본값) | 연결을 즉시 닫습니다. | 미전송 데이터가 유실되거나 클라이언트에 연결 재설정 오류가 발생할 수 있습니다. |
| `1`~`60` | 남은 데이터를 보내기 위해 지정한 시간까지 기다릴 수 있습니다. | 응답을 읽지 않는 클라이언트가 있으면 세션 정리가 늦어질 수 있습니다. |

**최대 2초까지 기다리도록 설정하는 예**입니다. `$MACHBASE_HOME/conf/machbase.conf`에
다음 값을 지정하고 서버를 재시작하세요. 실행 중에는 `ALTER SYSTEM SET`으로 변경할 수 없습니다.

```ini
TCP_LINGER_TIMEOUT = 2
```

재시작 후 다음 SQL로 적용값을 확인하세요. 8.5·8.7에서는 설정을 추가하기 전에 먼저 조회하세요.
결과가 없으면 해당 설치본에 이 설정을 추가하지 마세요.

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TCP_LINGER_TIMEOUT';
```

위 예제의 조회 결과입니다. 설정 줄을 삭제하고 재시작하면 기본값으로 돌아갑니다.

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TCP_LINGER_TIMEOUT | 2 | SINT32 | 0 | -1 | 60 |

이 설정은 Machbase 클라이언트 통신(CMI)의 TCP 연결에 적용합니다. Unix 도메인 소켓에는 적용하지 않습니다.
로그인 거부 응답이나 일회성 취소 응답을 보낸 연결에서는 응답 유실을 줄이기 위해 종료 직전에 `SO_LINGER`를 끕니다.

조회 중의 지연은 [TCP 데이터 전송](/kr/dbms/connect/concepts-common/#tcp-transfer)에서, 마지막 응답 누락이나 연결 재설정 오류는
[연결 종료 문제 해결](/kr/dbms/troubleshooting/server-connection/#tcp-close)에서 확인하세요.

### DBS_PATH와 디렉터리 링크 {#db-path-links}

`DBS_PATH`나 그 상위 디렉터리는 디렉터리 심볼릭 링크를 경유할 수 있습니다. Windows에서는 디렉터리 연결점(junction)도 사용할 수 있습니다.
서버 계정으로 실제 경로와 마운트 상태를 확인하세요. 저장소 내부 디렉터리나 버전 파일을 개별 링크로 교체하면 기동이나 삭제가 거부될 수 있습니다. STAGE와 READ의 파일 접근 규칙은 별도입니다.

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

<a id="memory-budget"></a>

## 메모리 설정

`PROCESS_MAX_SIZE`가 17,592,186,044,416바이트(16 TiB)로 표시돼도 실제로 16 TiB를 할당한 것은 아닙니다.
장비의 물리 메모리와 운영체제·컨테이너의 한도가 먼저 적용될 수 있습니다.
캐시, 쿼리와 기준표의 상한을 합친 값도 현재 사용량을 뜻하지 않습니다.

```sql
SELECT name, value, deflt, min, max
FROM v$property
WHERE name IN ('MAX_SESSION_COUNT', 'PROCESS_MAX_SIZE', 'TAG_TABLE_META_MAX_SIZE',
               'DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE', 'TX_TABLE_BUFFER_SIZE',
               'TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE',
               'DISK_USED_RATIO_CAP', 'TAG_APPEND_BATCH_ROWS')
ORDER BY name;
```

예를 들어 `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE`가 다음과 같이 보일 수 있습니다.

| 비교할 값 | 바이트 | 의미 |
|---|---:|---|
| `DEFLT` | 33,554,432 | 별도 설정이 없을 때의 32 MiB |
| `VALUE` | 2,147,483,648 | 이 예에서 적용한 2 GiB 상한. Standard 배포 샘플과 같은 값 |
| 기본 Express 적용 시 | 134,217,728 | 기본 Express가 정한 128 MiB 상한 |

실제 사용량은 [시스템 메모리](/kr/dbms/reference/system-catalog/virtual/#vsysmem), [페이지 캐시](/kr/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_pagecache),
[LOOKUP·VOLATILE 공유 공간](/kr/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_volatile_table)에서 확인하세요.
라이선스에 따라 어떤 값이 고정되는지는 [Express](/kr/dbms/operations/license/)에서 구분합니다.

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 16 TiB | 32 MiB~2^64-1 | 서버가 관리하는 프로세스 메모리 상한. 시작할 때 이만큼 확보하지 않음 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | 로그 테이블 입력 버퍼 상한. 전체 메모리 예산 안에서 조정 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | 서버 시작 시 사전 확보 메모리 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | 컬럼 파티션 메모리 블록 크기 |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | 데이터 일관성/복구용 double write 파일 초기 크기 |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | double write 파일 확장 크기 |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 32 MiB | 0~2^64-1 | 디스크 페이지 캐시 상한. Standard 예제 설정은 2 GiB |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Volatile/Lookup 테이블 전체 메모리 한도 |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | GROUP BY/ORDER BY 등 쿼리 처리기 최대 메모리 |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup 임시 테이블 페이지 크기(바이트) |

### 9.0에서 바뀐 내장 기본값 {#resource-default-history}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 설정 이름 | 8.5·8.7 내장 기본값 | 9.0 내장 기본값 | 이전 시 확인 |
|---|---:|---:|---|
| `MAX_SESSION_COUNT` | 4,096 | 1,024 | 동시 연결을 여러 개 유지하는 수집기와 대시보드의 연결 수 합계 |
| `PROCESS_MAX_SIZE` | 8 GiB | 16 TiB | 이전 Standard 샘플은 16 GiB를 별도 지정. 두 버전의 최솟값은 32 MiB |
| `TAG_TABLE_META_MAX_SIZE` | 500 MiB | 16 TiB | 최솟값은 1 MiB 유지. 허용 최댓값은 2^32−1에서 2^64−1바이트로 확대 |

이 표는 기본값을 비교합니다. 업그레이드할 때 기존 설정 파일에 지정한 값과
[라이선스별 한도](/kr/dbms/operations/license/)를 먼저 점검하세요.
페이지 캐시는 8.5·8.7에서도 내장 기본값 32 MiB와 배포 샘플 2 GiB가 달랐습니다.

## 디스크 I/O 설정

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `DISK_USED_RATIO_CAP` | 0 | 0~99 | 저장소 사용률 기준(%). 0은 비활성화. [디스크 사용률](/kr/dbms/reference/system-catalog/virtual/#vstorage_usage)에서 확인 |
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | 디스크 I/O 버퍼 수 |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | 쓰기 Direct I/O 사용 여부. ZFS 등 미지원 파일시스템은 0으로 설정 |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | 읽기 Direct I/O 사용 여부 |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Direct I/O 시 fsync 사용 여부 |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | 동기화 정책. 0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | 파티션 파일 디스크 반영 주기(초) |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | 컬럼 파티션이 가득 찼을 때만 flush할지 여부 |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | 테이블 체크포인트 주기(초) |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | 인덱스 체크포인트 주기(초) |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | LOG 도착 시각 역전. 1(`TRUE`)은 직전 시각에 1ns를 더해 보정, 0(`FALSE`)은 입력 거부 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | 메모리 사용량 임계값(%). 초과 시 입력 속도 저하 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | 임계값 초과 시 레코드당 대기 시간(ms) |

LOG의 `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1`은 명시한 과거 시각을 그대로
저장한다는 뜻이 아닙니다.
직전 `_ARRIVAL_TIME`보다 작은 값은 보정됩니다. 같은 시각은 이 역전 조건에 해당하지
않으므로 모든 행의 시각이 고유해지는 것도 아닙니다.
이관 시에는 [시간 모델](/kr/dbms/tables/log/arrival-time-model/)의 정렬과 대상 상태를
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

`TAG_CACHE_MAX_MEMORY_SIZE`는 **풀 하나의 크기**입니다. 풀 2개와 풀당 512 MiB를 지정하면
합산 상한은 1 GiB입니다. `TAG_TABLE_META_MAX_SIZE`는 메타데이터 한도이므로 따로 확인합니다.
기본 Express는 TAG 메타데이터 한도를 프로세스 한도에 맞춥니다.
TAG 캐시의 풀당 크기는 라이선스와 별도로 조절할 수 있습니다.

| 프로퍼티 | 기본값 | 범위 | 설명 |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAG 캐시 사용 범위(비트 OR). 0=사용 안 함, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | TAG 캐시 풀 1개당 최대 메모리(바이트) |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAG 캐시 풀 개수. 전체 한도 = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | 메모리 인덱스 유형. 0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-Tree 인덱스 차수. `TAG_MEMORY_INDEX_TYPE=1`일 때 적용 |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | TAG_NAME 없을 때 처리. 0=실패, 1=이름만 삽입, 2=메타데이터 포함 삽입 |
| `TAG_TABLE_META_MAX_SIZE` | 16 TiB | 1 MiB~2^64-1 | TAG 메타데이터 메모리 상한. 프로세스 한도와 함께 적용 |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | Tag 테이블 Key Value 파티션 수 |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tag 데이터 파티션 크기(바이트) |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | 롤업 스레드 1회 패치 데이터 수. 0이면 무제한 |

### TAG Append 묶음 크기 {#tag-append-batch}

{{< dbms_since "v8.5.14" >}} {{< dbms_since "v8.7.4" >}}

8.5 계열은 8.5.14부터, 8.7 계열은 8.7.4부터 `TAG_APPEND_BATCH_ROWS`를 제공합니다.
Standard에서 한 Append 패킷 안의 행을 같은 TAG 파티션별로 모을 때 적용합니다.

| 프로퍼티 | 기본값 | 범위 | 의미 |
|---|---:|---|---|
| `TAG_APPEND_BATCH_ROWS` | 64 | 1~128 | 한 파티션에 함께 넣을 최대 행 수. 1이면 행마다 처리 |

마지막 묶음이 덜 차도 다음 패킷을 기다리지 않습니다. 수집기의 전송 배치 크기, 성공 건수와 구분하세요.
일반 `INSERT`, 다른 테이블, `SQLAppendOpenColumns`로 일부 컬럼만 입력하는 방식에는 적용되지 않습니다.
Cluster는 이 키의 설정·변경을 받아들이지만 이 값으로 입력 묶음 크기를 바꾸지 않습니다.
[Append 입력과 오류 확인](/kr/dbms/ingestion/append/)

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
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | {{< dbms_since "v8.7.0" >}} Standard의 DDL 잠금 대기 시간(초). 0이면 즉시 오류 반환 |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | `SELECT *`에서 `_ARRIVAL_TIME` 컬럼 표시 여부 |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | `DURATION` 미지정 SELECT의 기본 시작 오프셋(초) |
| `DURATION_GAP` | 0 | 0~2^31-1 | `DURATION` 미지정 SELECT의 기본 기간(초) |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | Lookup 테이블 Append 시 중복 키 처리. 0=실패, 1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | 내부 선형 해시 초기 버킷 비트 수 |

`machbase.conf`의 `DDL_LOCK_TIMEOUT`은 서버를 재시작한 뒤 새 세션에 복사됩니다. 현재 세션의
값은 `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`로 변경하고 `V$SESSION`에서 확인합니다.
Cluster Edition은 이 프로퍼티를 제공하지 않습니다.

### 세 가지 제한 시간 구별하기 {#timeout-scope}

| 끊기거나 대기하는 시점 | 기동 설정 | 현재 연결에서 변경 | `V$SESSION` 확인 열 |
|---|---|---|---|
| 다음 작업 없이 대기 중인 연결 | `SESSION_IDLE_TIMEOUT_SEC` | [SESSION_IDLE_TIMEOUT_SEC](/kr/dbms/sql/syntax/system-session-alter-syntax/#set-session_idle_timeout_sec) | `IDLE_TIMEOUT` |
| 실행 중인 쿼리와 DML 잠금 대기 | `SESSION_QUERY_TIMEOUT_SEC` | [QUERY_TIMEOUT](/kr/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout) | `QUERY_TIMEOUT` |
| DDL과 충돌하는 잠금 대기 | `DDL_LOCK_TIMEOUT` | [DDL_LOCK_TIMEOUT](/kr/dbms/sql/syntax/system-session-alter-syntax/#set-ddl_lock_timeout) | `DDL_LOCK_TIMEOUT` |

세 값은 초 단위입니다. 0은 유휴 연결과 쿼리에서는 시간 제한 해제를 뜻하고,
DDL 잠금 대기에서는 기다리지 않고 즉시 오류를 반환한다는 뜻입니다.
[서버와 연결별 값 대조](/kr/dbms/reference/system-catalog/virtual/#vsession)로 확인하세요.

### 연결 수와 독립 읽기 커서 한도 {#read-cursors}

한도에 도달하면 `ERR-02031: Resource busy (TRANSACTION read sessions)`가 발생할 수 있습니다.

Standard에서 한 연결이 여러 조회 결과를 열어 두면 각각 별도의 읽기 커서를 사용할 수 있습니다. 예를 들어 연결 A에 3개, B에 2개가 열리면 연결은 2개지만 커서는 5개입니다.

기동 시 `MAX_SESSION_COUNT`를 N으로 두면 모든 연결이 공유하는 독립 읽기 커서 한도는 `N + floor(N / 4)`입니다.

| MAX_SESSION_COUNT | 독립 읽기 커서 한도 |
|---:|---:|
| 65 | 81 |
| 1,024 | 1,280 |
| 4,096 | 5,120 |

새 읽기가 거부되면 사용이 끝난 ResultSet과 커서부터 닫으세요. 실행 중 연결 한도를 조정해도 커서 한도는 바뀌지 않습니다. 늘려야 한다면 `machbase.conf`를 수정하고 재시작한 뒤 [기동 메모리](/kr/dbms/operations/admin/diagnosis-observability/#store-memory)를 확인하세요.

## TRANSACTION 설정

{{< dbms_since "v9.0.0" >}}

[9.0.0부터 지원이 종료된 프로퍼티](#removed-properties-900)

같은 행이나 고유 키의 쓰기 잠금은 상대 트랜잭션이 끝날 때까지 대기할 수 있습니다. 서로 겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도 `QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 별도 `DDL_LOCK_TIMEOUT`(초)을 사용합니다.

[두 연결 실습](/kr/dbms/tables/transaction/locking-conflict-timeout/)

### TRANSACTION 공유 버퍼 크기 {#tx-table-buffer-size}

TRANSACTION 테이블을 읽거나 쓸 때 모든 연결이 같은 버퍼를 사용합니다.
Standard와 Express에서 `TX_TABLE_BUFFER_SIZE`로 서버 기동 시 확보할 크기를 정합니다.

| 프로퍼티 | 기본값 | 최솟값 | 적용 시점 |
|---|---|---|---|
| `TX_TABLE_BUFFER_SIZE` | 134217728바이트(128 MiB) | 1048576바이트(1 MiB) | DB 생성 또는 서버 시작 |

{{< dbms-figure "tx-buffer" >}}

#### 32 MiB로 설정하기

메모리가 제한된 에지 서버에서 공유 버퍼를 줄이는 예입니다. 버퍼가 작아지면 디스크 읽기와 쓰기가 늘 수 있습니다.
변경 전후에 [메모리 사용량과 디스크 I/O](/kr/dbms/operations/tuning/cache-tuning-memory/)를 비교하세요.

`$MACHBASE_HOME/conf/machbase.conf`에서 다음 값을 지정한 뒤 서버를 재시작하세요.
기존 DB를 그대로 사용합니다. `ALTER SYSTEM SET`으로 실행 중에 바꿀 수 없습니다.

```ini
TX_TABLE_BUFFER_SIZE = 32M
```

정수 바이트 또는 한 글자 단위 `K`, `M`, `G`를 사용합니다. 소문자도 허용하며 단위마다 1,024배씩 커집니다.
`1024K`는 1 MiB, `32M`은 33554432바이트, `1G`는 1024 MiB입니다. `32MB`는 사용할 수 없습니다.

#### 설정값과 실제 블록 수 확인하기

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TX_TABLE_BUFFER_SIZE';
```

`32M`으로 재시작한 뒤의 조회 결과입니다. `VALUE`, `DEFLT`, `MIN`, `MAX`의 단위는 바이트입니다.

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TX_TABLE_BUFFER_SIZE | 33554432 | UINT64 | 134217728 | 1048576 | 18446744073709551615 |

`MAX`는 `UINT64`가 표현할 수 있는 최댓값입니다. 실제 크기는 저장소의 블록 수 한도와
`PROCESS_MAX_SIZE`, 사용 가능한 시스템 메모리의 제약을 받습니다.

`VALUE`에는 설정한 바이트 수가 표시됩니다. 실제 버퍼는 **8 KiB(8192바이트) 단위로 내림**합니다.

| 설정 | VALUE | 블록 수 | 실제 버퍼 |
|---|---:|---:|---:|
| `1024K` | 1048576 | 128 | 1 MiB |
| `32M` | 33554432 | 4096 | 32 MiB |
| `33554433` | 33554433 | 4096 | 32 MiB |
| `128M` | 134217728 | 16384 | 128 MiB |
| `256M` | 268435456 | 32768 | 256 MiB |

예를 들어 `33554433`을 지정하면 남는 1바이트는 버퍼에 포함되지 않습니다.
최근 기동 로그에서 다음 기록을 확인하세요. 기본 로그는 `$MACHBASE_HOME/trc/machbase.trc`이며
`TRACE_LOGFILE_PATH`를 변경했다면 해당 디렉터리에서 찾습니다.

```text
TX_TABLE_BUFFER_SIZE=33554433 bytes, shared_buffers=4096 blocks
```

`0`, `-1`, `1048575`는 최솟값보다 작아 사용할 수 없습니다. 크기가 너무 커서 DB 생성이나 기동에
실패하면 [설정 복구 절차](/kr/dbms/troubleshooting/server-connection/#tx-buffer-recovery)를 따르세요.

#### 공유 버퍼와 유휴 읽기 세션 풀 비교

| 구분 | 공유 버퍼 | 유휴 읽기 세션 풀 |
|---|---|---|
| 대상 | 테이블 데이터 | 재사용을 위해 보관한 읽기 세션 |
| Standard 기본값 | 128 MiB | 128 MiB |
| 기본 Express | 128 MiB, 변경 가능 | 64 MiB 고정 |
| `0` 지정 | 허용하지 않음 | 설정 가능한 에디션에서 유휴 풀 비활성화 |

유휴 세션을 줄이려면 아래의 `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE`를 조정하세요.

### 유휴 읽기 세션의 메모리

| 프로퍼티 | 기본값 | 범위 | 의미 |
|---|---|---|---|
| `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE` | 128 MiB | 0~9,223,372,036,854,775,807바이트 | TRANSACTION의 유휴 읽기 세션 풀 한도. 0이면 유휴 풀 비활성화 |

9.0 Standard에서 서버 재시작 후 적용합니다. 보관할 수 있는 유휴 세션 수의 상한 128개도 함께 적용합니다.
이 값은 클라이언트 동시 접속 수 `MAX_SESSION_COUNT`와 용도가 다릅니다.
기본 Express의 풀 한도는 64 MiB이며 EXPRESS-UP은 적용한 라이선스의 값을 따릅니다.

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
[SET SQL_LOGGING](/kr/dbms/sql/syntax/system-session-alter-syntax/#set-sql_logging)을 참고하세요.

```ini
SQL_LOGGING = 11
```

SQL 로그는 `TRACE_LOGFILE_PATH` 아래의 공용 `machbase.trc`에 기록됩니다.
`TRACE_LOG_LEVEL`은 서버 내부 모듈의 진단 로그를 제어합니다. 이 값이 `0`이어도
`SQL_LOGGING`으로 켠 SQL 로그는 기록될 수 있습니다.

## 8.7.0부터 지원이 종료된 프로퍼티 {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

다음 프로퍼티는 8.5 계열에서 사용합니다. 이후 버전의 서버를 시작하기 전에
`machbase.conf`에서 제거하세요. 대체 기능은 [8.7.0에서 제거된 기능](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)을 참고하세요.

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

[9.0.0부터 지원이 종료된 기능](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## 프로퍼티 조회 예시

```sql
-- 현재 적용된 프로퍼티 값 전체 조회
SELECT name, value, type FROM v$property ORDER BY name;

-- 특정 프로퍼티 상세 조회
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

### 실행 중 변경할 수 있는 설정 {#dynamic-keys}

아래는 [ALTER SYSTEM SET](/kr/dbms/sql/syntax/system-session-alter-syntax/)으로 변경할 수 있는 대표 항목입니다.
`V$PROPERTY`에 나온 이름이 모두 동적 변경을 지원하지는 않습니다.
현재 서버는 실행 중 변경한 값을 사용하며 다음 기동에 사용할 값은 설정 파일로 관리합니다.

| 적용 대상 | 변경할 수 있는 예 | 확인할 제약 |
|---|---|---|
| 접속·유휴 세션 | `MAX_SESSION_COUNT`, `SESSION_IDLE_TIMEOUT_SEC` | Standard에서 기동할 때 확보한 수용량을 넘기려면 설정 파일을 바꾸고 재시작 |
| 진단·쿼리 | `TRACE_LOG_LEVEL`, `DUMP_APPEND_ERROR`, `QUERY_PARALLEL_FACTOR`, `DEFAULT_DATE_FORMAT` | 진단 로그와 세션의 SQL 로그 설정을 구분 |
| TAG 입력·집계 | `TAG_APPEND_BATCH_ROWS`, `TAG_CACHE_MAX_MEMORY_SIZE`, `ROLLUP_FETCH_COUNT_LIMIT` | 묶음 크기는 Standard의 다음 Append 패킷부터 적용 |
| 메모리·인덱스 | `PROCESS_MAX_SIZE`, `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE`, `TAG_TABLE_META_MAX_SIZE`, `DEFAULT_LSM_MAX_LEVEL` | Express에서 고정한 값은 실행 중 변경할 수 없음 |
| 기타 | `LOOKUP_APPEND_UPDATE_ON_DUPKEY`, `LIN_HASH_BIT_SIZE`, [PVO 캐시 설정](/kr/dbms/reference/configuration/pvo-cache/) | PVO의 샤드 수 변경은 재시작 필요 |

다음은 **전체 서버의 진단 로그 설정을 바꾸는 예**입니다. 실행 전 권한과 기존 값을 확인하세요.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
```

반면 다음처럼 쿼리 시간 제한의 **기동 설정 이름**을 `ALTER SYSTEM SET`에 쓰면 `ERR-02290`으로 거부됩니다.
정상 변경 절차에 포함하지 마세요.

```text
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

현재 연결만 바꾸려면 [ALTER SESSION SET QUERY_TIMEOUT](/kr/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout)을 사용합니다.
새 연결의 기본값을 바꾸려면 `machbase.conf`에 `SESSION_QUERY_TIMEOUT_SEC`를 지정하고 서버를 재시작합니다.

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

[V$VECTOR_IVF_MEMORY](/kr/dbms/reference/system-catalog/search-indexes/#ivf-memory)에서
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
저장도 포함됩니다. [서버에서 전체 파일을 받는 경우](/kr/dbms/files/read/operations/#full-download)와 [범위 요청](/kr/dbms/files/read/remote-read/ranges/)을 구분하세요.
[인증 파일과 임시 공간 운영](/kr/dbms/files/read/operations/#remote-read-spool)에서 SQL 한 문장이 동시에 사용하는 공간을 점검합니다.

## STAGE {#stage-storage}

{{< dbms_since "v9.0.0" >}} Standard Edition

| 설정 | 기본값 | 설명 |
|---|---|---|
| `STAGE_HOME` | `$MACHBASE_HOME/stage` | DB 경로와 겹치지 않는 전용 절대 경로 |
| `STAGE_USER_QUOTA` | 10737418240 | 소유자당 10 GiB |
| `STAGE_TOTAL_QUOTA` | 107374182400 | 전체 100 GiB |

DISK 백업 경로는 STAGE_HOME과 상하위 관계가 없는 전용 폴더로 분리합니다. [경로 예제](/kr/dbms/backup/disk/) · [S3 인증 설정](/kr/dbms/backup/s3/)

서버 재시작 후 적용합니다. 두 한도는 양의 바이트 수 또는 K, M, G로 지정합니다. [경로 제약과 사용량 확인](/kr/dbms/stage/usage/#settings)
