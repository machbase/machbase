---
type: dbms
title: 버전별 동작과 지원 종료 이력
weight: 100
toc: true
description: 원래 사용하던 기능의 이름으로 이전 경로를 찾습니다. 종료 시점과 동작 변경을 구분하세요.
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-version/
---

전환을 계획할 때는 **기존 서버에서만 할 수 있는 작업**을 먼저 찾으세요.
예를 들어 8.5의 STREAM 정의를 보존하거나 8.7의 물리 DB에서 데이터를 반출하려면
기존 환경이 필요합니다. 원래 설치 홈과 설정, 복구할 수 있는 백업을 유지한 채
[현재 서버의 빌드·에디션과 파일 형식](/kr/dbms/operations/install/validation-checklist/#version)을 기록합니다.

| 설치본 | 먼저 확인할 내용 |
|---|---|
| 8.5 | [8.7부터 지원이 끝난 항목](#removed-features-870) 확인. 9.0으로 바로 옮기면 [9.0 종료 항목](#removed-features-900)도 확인 |
| 8.7 | [SQL과 SDK 동작 변경](#upgrade90) 및 [저장소 형식](#dbms-90-array-meta) |
| 9.0 | [재설정이 필요한 항목과 종료된 기능](#removed-features-900) |

> **8.5·8.7에서 9.0으로 이전할 때** 물리 DB 파일과 백업 이미지의 META가 다릅니다.
> 기존 백업을 9.0에서 바로 마운트하거나 복원하지 마세요.
> [기존 서버에서 반출 → 별도 DB에 적재 → 결과 대조](/kr/dbms/operations/install/upgrade/#storage-format-migration) 순으로 진행합니다.

[실제 설치와 데이터 이관 순서](/kr/dbms/operations/install/upgrade/)에서 전환 전후의 점검 절차를 확인합니다.

{{< dbms_since >}}

8.5 또는 8.7에서 이전하기 전에 버전별 호환성을 확인하세요. 미지원 표시는 해당 기능을 처음으로 지원하지 않는 버전을 뜻합니다.

## 9.0 SQL과 애플리케이션 이전 {#upgrade90}

{{< dbms_version_status "changed" "v9.0.0" >}}

8.5 또는 8.7에서 이전하기 전에 데이터 변경 작업과 입력 파일을 먼저 점검하세요. 다음 항목은 기존 프로그램의 결과에 영향을 줄 수 있습니다.

| 항목 | 이전 동작 또는 의존성 | 9.0에서 확인할 사항 |
|---|---|---|
| [DDL](/kr/dbms/tables/transaction/transaction/#ddl90) | 8.7의 명시적 트랜잭션에서 제한되던 DDL | 실행 전 선행 변경이 커밋될 수 있음. DML과 분리하고 실패한 단계 확인 |
| [TRUNCATE](/kr/dbms/tables/transaction/transaction/#truncate와-롤백) | 8.7 TRANSACTION에서 전체 행 삭제 취소 가능 | 9.0에서는 확정됨. 취소가 필요하면 명시적 트랜잭션 안에서 DELETE 사용 |
| [SQL](/kr/dbms/sql/syntax/#one-statement) | 여러 문장을 한 요청에 전송 | 2850 발생 전에 문장별로 분리 |
| [DATETIME](/kr/dbms/sql/functions/datetime/#iso90) | `.1`을 1밀리초로 사용 | 자동 인식은 100밀리초이므로 기존 서식 명시 |
| ISO | 현지 시각 뒤에 문자 Z | UTC로 해석되므로 현지 시각이면 Z 제거 |
| [READ](/kr/dbms/files/read/read-options/#file90) | INTEGER, DATETIME, LONG | BOOLEAN, DATE, TIME 매핑 확인 |
| [SQLSTATE](/kr/dbms/reference/error-codes/#sqlstate) | 42000, 23000만 비교 | 세부 코드 또는 앞 두 자리로 분류 |
| [다중 INNER JOIN](/kr/dbms/sql/syntax/select-syntax/#inner-join-errors) | 연결 조건 오류를 하나의 번호로 처리 | 뒤에서 등장할 테이블을 먼저 참조한 경우 [ERR-02393](/kr/dbms/reference/error-codes/#join-future)을 확인. 필요한 입력이 빠진 ERR-02101과 구분 |

새 타입을 사용하려면 [서버와 SDK 양쪽의 Native 4.0.5 지원](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)을 확인하세요. 8.7의 4.0.4 연결에서는 새 날짜·시각 타입을 ISO 문자열로 교환하세요. TRUE, FALSE를
컬럼 이름으로 썼다면 `"TRUE"`처럼 인용합니다. Cluster에서는 Broker와 Warehouse를 같은 버전으로 맞추고 신규 타입을 저장한 DB를 구버전으로 열지 마세요.

## 8.7.0 버전 하위 호환성

{{< dbms_since "v8.7.0" >}}

### 클라이언트 드라이버 호환

| 서버 버전 | 8.5 클라이언트 드라이버 | 8.7.0 클라이언트 드라이버 |
|-----------|:---------------------:|:---------------------:|
| 8.7.0 서버 | 제한적 호환 | 완전 호환 |
| 8.5 서버 | 완전 호환 | 하위 호환 |

- 8.7.0 서버에 8.5 클라이언트 드라이버를 사용하면 일부 신규 기능이 동작하지 않을 수 있습니다.
- 구버전 서버 또는 드라이버 조합에서는 Nullable 메타데이터가 기존 값이나 판정 불가
  값으로 반환될 수 있습니다. 이 값에 의존하는 애플리케이션은 서버와 SDK를 모두
  8.7.0으로 업그레이드하십시오.
- 8.7.0에서 제공하는 CAST 대상 타입과 길이·정밀도 옵션은 8.7.0 서버에서 사용합니다.
  같은 cardinality의 숫자 ARRAY 전체를 `CAST(array_expression AS TYPE[N])`로 변환하는
  문법도 이 버전부터 사용할 수 있습니다. Cluster Edition에서는 모든 cluster node를
  CAST와 ARRAY를 지원하는 동일 버전으로 구성해야 합니다. 자세한 문법과 변환 규칙은
  [CAST 함수](/kr/dbms/sql/functions/functions-full/#cast)를 참고하십시오.
- 8.7.0 서버는 `CREATE INDEX IF NOT EXISTS`를 지원합니다. 같은 DB와 소유자의 인덱스 이름이
  일치하면 기존 정의를 유지합니다. 재배포 뒤에는 실제 열과 인덱스 유형을 다시 확인하세요.
  이전 서버에서는 이 문법을 사용할 수 없습니다. 자세한 동작은
  [INDEX 문법](/kr/dbms/sql/syntax/index-syntax/#create-index-if-not-exists)을
  참고하십시오.
- 8.7.0 Standard Edition 서버는 TAG data UPDATE의 NAME과 BASETIME 조건 값에 positional
  또는 named bind parameter를 사용할 수 있습니다. 구버전 서버에서는 같은 prepared
  UPDATE가 `ERR-02190`으로 거부될 수 있습니다. 조건 형태와 SDK API는
  [TAG data UPDATE bind](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)를
  참고하십시오.
- 8.7.0 서버의 BASE DISTANCE TAG 통계 뷰는 축 컬럼을 `*_DISTANCE` 이름과 원본
  `DOUBLE`, `LONG`, `ULONG` 타입으로 제공합니다. 기존 `*_TIME` 이름은 alias로 제공되지
  않으며, 기존 테이블도 서버 재시작 후 새 스키마를 사용합니다. BASE TIME TAG의
  `*_TIME DATETIME` 스키마는 유지됩니다. 애플리케이션 SQL과 result mapping은
  [TAG별 통계 뷰](/kr/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)의 변환표에
  따라 변경하십시오.
- 8.7.0의 Standard Edition에서는 SELECT/JOIN 계획 개선으로 테이블 스캔 순서와 정렬하지
  않은 결과의 반환 순서가 구버전과 달라질 수 있습니다. 결과 순서가 필요하면 `ORDER BY`를
  사용하고, 업그레이드 후에는 [SELECT/JOIN 옵티마이저](/kr/dbms/operations/tuning/performance-query-tuning/#select-join-optimizer)의
  절차에 따라 결과와 실행 계획을 함께 확인하십시오.
- 8.7.0 JDBC 드라이버는 다중 호스트 URL에서 연결 단계의 I/O 오류가 발생하면 다음
  호스트로 연결을 시도합니다. 구버전 드라이버가 첫 호스트의 일부 socket 오류에서 연결을
  종료하는 환경에서는 8.7.0 JDBC 드라이버로 교체하고
  [다중 호스트 연결](/kr/dbms/connect/jdbc/#jdbc-multi-host)의 URL과
  timeout 설정을 확인하십시오.
- 8.7에서 숫자 ARRAY와 선택 컬럼 Append가 도입되었습니다. 9.0의 가변 길이와 대형 ARRAY에는
  Native 4.0.5 이상을 지원하는 서버와 SDK를 사용합니다. Cluster Edition은 모든 노드를
  함께 업그레이드합니다. 자세한 SQL과 API는
  [숫자 ARRAY 타입](/kr/dbms/sql/types/array/)과
  [Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를
  참고하십시오.
- ARRAY 컬럼은 Standard Edition의 LOG, VOLATILE, LOOKUP, TRANSACTION, TAG METADATA와
  Cluster Edition의 LOG 테이블에서 `ADD COLUMN`과 `DROP COLUMN`을 지원합니다. 테이블별
  기존 row의 DEFAULT 적용 차이는 [DDL 문법](/kr/dbms/sql/syntax/ddl-syntax/#add-column)을
  확인하십시오.
- 배열의 원소 위치는 0부터 시작합니다. 첫 위치를 1로 썼던 SQL과 희소 객체, 요소별 Append 대상만
  1씩 낮춥니다. 원소 순서를 바꿔 다시 저장할 필요는 없습니다.
  이 규칙과 [다른 META로의 데이터 이관](#dbms-90-array-meta)은 별개입니다.
- 서버와 SDK의 버전 조합에 따른 기능 차이는 [서버와 SDK 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)을 참고하십시오.

<a id="removed-features-870"></a>

### 8.7.0에서 제거된 기능

{{< dbms_since "v8.5.0" >}} 8.5에서 사용하던 설정과 운영 SQL은 [설정 레퍼런스](/kr/dbms-8.5/configuration/property/)와 [시스템·세션 명령](/kr/dbms-8.5/sql-reference/sys-session-manage/)에서 확인하세요.

Machbase 8.7.0은 다음 기능과 인터페이스를 제공하지 않습니다. 제거된 설정, SQL, C API에는
호환 계층이 없으므로 업그레이드 전에 설정 파일, 운영 SQL, 애플리케이션을 변경해야 합니다.

| 8.5 기능 또는 인터페이스 | 8.7.0 상태 | 사용자 영향 | 전환 방법 |
|--------------------------|------------|-------------|-----------|
| DB HTTP/REST (`/machbase`, `/machiot`, 포트 5657) | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 기존 HTTP 조회와 Append 요청을 사용할 수 없음 | SQLCLI, ODBC, JDBC, Python, Go, Node.js 또는 .NET SDK 사용 |
| WebAdmin/MWA, 정적 ClusterAdmin UI | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 웹 UI와 관련 시작 스크립트를 사용할 수 없음 | 서버와 클러스터 명령행 도구 사용 |
| STREAM SQL과 카탈로그 | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 등록된 STREAM을 실행하거나 상태를 조회할 수 없음 | Fluentd 또는 애플리케이션 작업으로 처리 |
| Result Cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 결과 캐시 설정, 상태 조회, flush 명령을 사용할 수 없음 | 인덱스, ROLLUP, 쿼리 최적화 또는 애플리케이션 캐시 사용 |
| `machcli.h`와 `MachCLI*()` | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 기존 C/C++ 소스와 바이너리를 그대로 사용할 수 없음 | Machbase SQLCLI 또는 ODBC로 이전 |

#### 8.5 인터페이스 사용 기록

v8.5 보관본에서 [HTTP로 데이터 조회](/kr/dbms-8.5/table-types/tag-tables/querying-data/),
[HTTP로 데이터 입력](/kr/dbms-8.5/table-types/tag-tables/inserting-data/),
[STREAM 쿼리 생성과 삭제](/kr/dbms-8.5/advanced-features/create-delete/) 절차를 확인할 수 있습니다.
8.5 시스템의 Result Cache를 점검할 때는 [설정값](/kr/dbms-8.5/configuration/property/#rs_cache_enable)과
[카탈로그 뷰](/kr/dbms-8.5/configuration/virtual-table/#vrs_cache_list)를 참고하세요.

다음 항목은 이름이 비슷하지만 계속 지원합니다.

| 유지 기능 | 설명 |
|-----------|------|
| Machbase SQLCLI | `<machbase_sqlcli.h>`의 `SQL*` API. ODBC와는 별도의 API 집합입니다. |
| ODBC, JDBC 및 언어별 SDK | Python, Go, Node.js, .NET을 포함한 지원 드라이버를 계속 사용할 수 있습니다. |
| PVO Cache | 실행 계획 객체를 재사용하는 캐시이며 제거된 Result Cache와 다른 기능입니다. |
| Coordinator 관리 REST | 데이터 SQL REST가 아닌 관리용 API입니다. Coordinator의 `/admin/` 경로를 계속 사용할 수 있습니다. |

#### 업그레이드 전에 설정 파일 정리

다음 프로퍼티가 8.7.0의 `machbase.conf`에 남아 있으면 알 수 없는 프로퍼티로 처리되어 서버가
시작되지 않습니다. 원래 설정 파일은 이전 서버용으로 보존하고 **새 설치본에 적용할 사본에서만** 아래 키를 제거하세요.

```text
HTTP_AUTH
HTTP_ENABLE
HTTP_MAX_MEM
HTTP_PORT_NO
RS_CACHE_APPROXIMATE_RESULT_ENABLE
RS_CACHE_ENABLE
RS_CACHE_MAX_MEMORY_PER_QUERY
RS_CACHE_MAX_MEMORY_SIZE
RS_CACHE_MAX_RECORD_PER_QUERY
RS_CACHE_TIME_BOUND_MSEC
STREAM_THREAD_COUNT
STREAM_WAIT_MS
```

기존 STREAM 정의가 필요하면 8.5 서버를 중지하기 전에 `V$STREAMS`와 관련 SQL을 별도로
기록합니다. 8.7.0에서는 `SYS_STREAM_STMTS`, `V$STREAMS`, `V$HTTP_STATUS`,
`V$RS_CACHE_LIST`, `V$RS_CACHE_STAT`이 등록되지 않습니다.

업그레이드 후 다음 쿼리의 결과가 각각 `0`인지 확인합니다.

```sql
SELECT COUNT(*) AS removed_property_count
FROM V$PROPERTY
WHERE NAME IN (
    'HTTP_AUTH', 'HTTP_ENABLE', 'HTTP_MAX_MEM', 'HTTP_PORT_NO',
    'RS_CACHE_APPROXIMATE_RESULT_ENABLE', 'RS_CACHE_ENABLE',
    'RS_CACHE_MAX_MEMORY_PER_QUERY', 'RS_CACHE_MAX_MEMORY_SIZE',
    'RS_CACHE_MAX_RECORD_PER_QUERY', 'RS_CACHE_TIME_BOUND_MSEC',
    'STREAM_THREAD_COUNT', 'STREAM_WAIT_MS'
);

SELECT COUNT(*) AS removed_table_count
FROM V$TABLES
WHERE NAME IN (
    'SYS_STREAM_STMTS', 'V$HTTP_STATUS', 'V$RS_CACHE_LIST',
    'V$RS_CACHE_STAT', 'V$STREAMS'
);
```

### DDL 동시성 호환

Machbase 8.7.0은 Edition에 따라 DDL 동시 실행 정책이 다릅니다.

| Edition | 8.7.0 동작 | `DDL_LOCK_TIMEOUT` |
|---------|------------|--------------------|
| Standard | 서로 다른 독립 객체의 DDL을 동시에 수행할 수 있음 | 제공함. 기본값 `0`(NOWAIT) |
| Cluster | 기존 카탈로그 범위 DDL 정책 유지 | 제공하지 않음 |

Standard Edition에서 같은 객체나 직접 관련된 객체의 DDL이 충돌하면 기본 설정에서는
`ERR-02031: Resource busy (<object>)`가 즉시 반환됩니다. 이전 버전의 대기 동작을 전제로 작성한
배포 스크립트는 업그레이드 후 다음 중 하나를 명시적으로 적용합니다.

- 배포 세션에서 `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`로 제한된 대기 시간을 설정합니다.
- `ERR-02031`에만 제한된 재시도와 대기 간격을 적용합니다.
- 재시도 전에 객체 상태를 다시 확인하고 `already exists`, 권한, 문법 오류는 재시도하지 않습니다.

자세한 충돌 관계와 설정 방법은
[DDL 동시성과 잠금](/kr/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)을
참고하십시오.

### 백업 파일 호환성

아래는 **8.7.0을 대상**으로 한 복원 표입니다. 9.0 이전에는 [물리 호환성 표](#dbms-90-array-meta)를 따릅니다.
인스턴스 전체를 되살리는 오프라인 복원과 백업을 읽기 전용으로 여는 `MOUNT`의
버전 검사는 다릅니다. 한 경로의 지원 표시만 보고 다른 경로로 진행하지 마세요.

| 백업 파일 버전 | 8.7.0에서 복원 | 비고 |
|--------------|:-----------:|------|
| 8.5 백업 | O | 해당 패치의 오프라인 `machadmin -r` 복원 조건 확인. META 주 버전이 다르면 8.7.0에서 직접 `MOUNT` 불가. 정렬 ROLLUP은 아래 예외 적용 |
| 8.7.0 백업 | O | |
| 8.4 이하 백업 | △ | 버전에 따라 다름, 테스트 필요 |
| 정렬 ROLLUP이 있는 8.5.13 이상과 8.7.3 이상 백업 | X | 8.7.3 이상에서 복원 ([정렬 ROLLUP 호환성](#ordered-rollup-compatibility-873)) |


<a id="ordered-rollup-compatibility-873"></a>

## 8.7.3 정렬 ROLLUP 호환성

{{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}}

- 복합 키 FIRST/LAST와 정렬 EXTENSION ROLLUP(`EXTENSION ORDER BY`)은 8.7.3부터 지원합니다.
  8.5에서는 8.5.13부터 지원합니다.
- 정렬 ROLLUP이 있는 DB나 그 백업을 8.7.2 이하에서 열거나 MOUNT하거나 복원하는 것은 지원하지 않습니다.
  메타 버전이 같은 이전 바이너리는 버전 검사를 통과해 정렬 객체를 기존 EXT로 해석할 수 있습니다.
  되돌리려면 정렬 ROLLUP 도입 전 백업을 복원합니다.
- 8.5.13에서 정렬 ROLLUP을 만든 DB는 8.7.3 이상으로 업그레이드합니다.
- Cluster Edition은 모든 broker와 warehouse를 같은 지원 빌드로 구성합니다.

자세한 제약은 [이전 바이너리와 되돌리기](/kr/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility)를
참고하십시오.

<a id="업그레이드-정본"></a>

## 설치본을 바꾸기 전 점검

[업그레이드 절차](/kr/dbms/operations/install/upgrade/)에서 실행 순서와 지원 플랫폼을 확인하세요.
같은 META라도 정렬 ROLLUP을 해석하지 못하는 패치가 있습니다. 원본을 유지한 채
실제 사용할 패치와 에디션으로 복구 시험을 진행합니다.

## 9.0 CAST와 문자셋 변환

{{< dbms_version_status "changed" "v9.0.0" >}}

| 항목 | 9.0 동작과 이전 시 확인할 점 |
|---|---|
| 유효 UTF-8의 VARCHAR/CHAR CAST | 바이트 길이 안의 완전한 문자 경계까지 보존. 한 문자도 들어가지 않으면 실제 빈 결과 |
| BLOB/BINARY→문자 CAST | HEX 대신 UTF-8 디코딩. 잘못된 UTF-8과 U+0000은 오류 |
| 문자→BLOB/BINARY CAST | 기존 HEX 입력 해석 유지. 일반 문자 인코딩은 TEXT_TO_BLOB 사용 |
| CHAR | VARCHAR 별칭과 공백 패딩 없음 유지 |
| CAST TEXT/CLOB/BLOB/JSON | 기존 32,767바이트 출력 상한 유지 |
| BLOB_TO_TEXT / TEXT_TO_BLOB | 필수 charset 인자와 출력 기준 최대 64 MiB |
| 숫자↔DATETIME | epoch nanosecond와 -1 NULL 예약값 유지 |

기존 HEX CAST 결과를 비교와 저장하던 애플리케이션은 쿼리를 수정합니다. 비 UTF-8 원본에는
BLOB_TO_TEXT로 문자셋을 지정하고, 작은 값의 HEX 문자열이 필요하면 명시 TO_HEX를 사용합니다.
전체 바이너리 수신은 드라이버의 binary/stream API로 처리합니다.

실제 빈 bind, 결과 수신에는 protocol 4.0.5 지원 서버, 드라이버를 사용합니다. SQL 빈 리터럴과
기존 빈 문자열 bind의 NULL 의미를 일괄 변경하는 기능이 아닙니다. Cluster는 함수를 지원하는
동일 버전의 노드로 구성합니다.

[CAST](/kr/dbms/sql/functions/functions-full/#cast)와
[인코딩 함수](/kr/dbms/sql/functions/functions-full/#blob_to_text)를 참고하십시오.

<a id="retention-start-at-compatibility"></a>

## 9.0 Retention 최초 실행 시각

{{< dbms_since "v9.0.0" >}}

DBMS 9.0은 테이블별 ADD RETENTION에 START AT을 지정하고 최초 기준과 다음 예정 시각을
영속화합니다. 이 일정 정보를 저장하는 메타 업그레이드가 필요하며, 업그레이드된 DB는 해당
메타를 지원하지 않는 구버전 엔진으로 실행할 수 없습니다. 사전에 원본 백업과 지원되는
업그레이드와 복원 경로를 확인합니다.

기존 작업은 START_TIME과 NEXT_RUN_TIME이 모두 NULL인 기존 방식으로 유지합니다.
새 기능이 기존 작업에 임의의 시작 시각을 부여하지 않습니다. START AT을 생략한 새 연결도
기존 최초 대기, 반복, 오류 재시도 방식을 유지합니다.

Cluster는 새 문법, 메타, 일정 전파를 지원하는 같은 버전의 노드로 구성합니다. 물리 복원은
저장된 일정을 유지하고 지난 회차를 한 번 실행한 뒤 원래 주기로 복귀합니다. MOUNT의
메타 호환 검사와 Retention worker 미실행, 기존 논리 RESTORE 제한을 유지합니다.

[입력 문법](/kr/dbms/sql/syntax/retention-syntax/#retention-start-at-syntax)과
[보존 정책 운영](/kr/dbms/operations/admin/policy-data-retention/#retention-start-at)을 참고하십시오.

일정 메타가 불완전하거나 기준과 예정 시각이 일치하지 않으면 로드 오류로 거부하며,
기존 방식으로 조용히 전환하지 않습니다. 업그레이드 오류는 원인을 해소한 뒤 지원되는
동일 엔진으로 재시도합니다. 내부 메타 열을 직접 추가·수정하거나 구버전 엔진으로 열어 복구하지 마세요.

## DBMS 9.0의 물리 데이터와 ARRAY 호환성 {#dbms-90-array-meta}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 계열 | 프로토콜 | Standard META | Cluster META |
|---|---:|---:|---:|
| 8.5 / 8.5-cl | 4.0.2 | 패치별 12.0, 13.0, 14.0 | 패치별 13.0, 14.0 |
| 8.7 | 4.0.4 | 17.0 | 17.0 |
| 9.0 | 4.0.5 | 19.0 | 18.0 |

8.5 계열은 같은 프로토콜을 쓰더라도 패치에 따라 META가 다릅니다.
대표 배포본의 META는 아래와 같습니다. 실제 설치 환경에서는 `V$VERSION`의
`BINARY_META_MAJOR_VERSION`·`BINARY_META_MINOR_VERSION`과
`FILE_META_MAJOR_VERSION`·`FILE_META_MINOR_VERSION`을 함께 대조하세요.

| 배포본 | META |
|---|---|
| 8.5.0~8.5.2 | 12.0 |
| 8.5.3~8.5.9 | 13.0 |
| 8.5.10~8.5.14 | 14.0 |
| 8.5.0-cl~8.5.2-cl | 13.0 |
| 8.5.3-cl~8.5.4-cl | 14.0 |

9.0에서 DB 기동, 백업 MOUNT, 물리 복원에는 서버와 데이터의 META 주·부 버전이 모두
일치해야 합니다. 8.7의 `17.0`은 9.0 Standard의 `19.0`, Cluster의 `18.0`과 모두 다릅니다.
8.5 또는 8.7의 물리 파일을 9.0에 그대로 연결하면 버전 불일치로 거부됩니다.
업그레이드 계획에서 논리적 데이터 반출과 재적재를 준비하고 전용 환경에서 확인합니다.
동일 META의 기존 작은 dense ARRAY 값은 읽을 수 있습니다.

9.0에서는 기존 `TYPE[N]` 컬럼에도 0~N개를 저장할 수 있습니다. 정확히 N개가 필요한
애플리케이션은 저장 전에 길이를 검사합니다. `ARRAY_LENGTH()`를 INTEGER로 고정한
결과 바인딩 및 스키마 검사는 LONG으로 변경합니다.

저장소 형식이 바뀌는 경우에는 META 번호와 별도로 [논리 반출과 재적재 절차](/kr/dbms/operations/install/upgrade/#storage-format-migration)를 따릅니다.

## 9.0.0부터 지원이 종료된 기능 {#removed-features-900}

8.5에서 바로 이전할 때는 [8.7.0부터 미지원인 항목](#removed-features-870)도 함께 확인하세요.
기존 파일은 따로 보관하고 9.0에서 사용할 `machbase.conf`를 점검합니다.
아래 메타데이터·SQLite 설정 네 개와 TRANSACTION 설정 세 개는 9.0에서 인식하지 못하므로
기동 전에 제거합니다. 반면 `COLLECTOR_TIMEOUT_SEC`는 호환을 위해 받아들이되 값을 사용하지 않습니다.

| 이전 인터페이스 | 지원 상태 | 이전 방법 |
| --- | --- | --- |
| Collector (`machcollector`, `machcollectord`, `machcollectoradmin`, `machregex`) | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 이전 서버에서 수집원, 파싱 규칙, 대상을 기록하고 애플리케이션 또는 지원되는 적재 도구로 수집 작업을 이전합니다. |
| `SYS_COLLECTORS`, `SYS_COLLECTORMANAGERS` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 교체 전에 정의를 내보내고 두 카탈로그를 조회하는 모니터링 SQL을 수정합니다. |
| `META_SYNCHRONOUS`, `META_JOURNAL_MODE`, `SQLITE_TRACE_FAILURE`, `SQLITE_LONG_TERM_INTERVAL` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 새 설정 파일에서 이전 메타데이터와 SQLite 설정을 제거합니다. |
| `TRANSACTION_BUSY_TIMEOUT_MS`, `TRANSACTION_SYNCHRONOUS`, `TRANSACTION_JOURNAL_MODE` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 8.7 설정을 제거하고 TRANSACTION_BUSY_TIMEOUT_MS를 사용하는 ALTER SESSION과 V$SESSION 조회를 수정합니다. |

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5와 8.7에서 `COLLECTOR_TIMEOUT_SEC`는 Collector의 제한 시간(기본 30초)을 설정했습니다. 9.0에서도 설정 파일 호환을 위해 키를 허용하며 `V$PROPERTY`에 표시하지만 값은 사용하지 않습니다.

9.0에서 `QUERY_TIMEOUT`은 DML 잠금 대기를 포함한 쿼리 실행 시간을 제한합니다. Standard Edition의 DDL 잠금 대기에는 `DDL_LOCK_TIMEOUT`을 사용합니다. 두 값 모두 초 단위이므로 이전 밀리초 값을 그대로 옮기지 마세요.

[9.0.0부터 지원이 종료된 프로퍼티](/kr/dbms/reference/configuration/configuration/#removed-properties-900) · [9.0.0의 카탈로그 변경](/kr/dbms/reference/system-catalog/virtual/#removed-catalogs-900)

## 9.0 Standard 적재 호환성 {#load-compatibility}

9.0 Standard에서 기존 위치순 `INSERT ... SELECT`를 사용할 수 있습니다.
조회 결과를 반출하려면 [COPY TO FILE](/kr/dbms/files/export/)을 사용하세요. 이전 서버에서 반출할 때는 그 버전의 도구를 사용합니다.
[VALIDATE](/kr/dbms/sql/syntax/validate/), BY NAME, ON ERROR IGNORE는 선택 사항입니다.
길이 0인 값은 [새 TRANSACTION 테이블](/kr/dbms/tables/transaction/table-structure-schema/#empty-values)에서 보존합니다.
업그레이드만으로 기존 저장 형식은 바뀌지 않습니다.

## 9.0 Standard · 전역 STAGE 전환 {#stage-global}

{{< dbms_version_status "changed" "v9.0.0" >}}

전역 STAGE 도입 전 개발 빌드와 비교한 내용입니다. QP 카탈로그 형식 4는 이전 형식 DB와 백업을 직접 열거나 복원할 수 없습니다. [별도 새 DB에서 전환](/kr/dbms/stage/restore/#format)하세요.

`M$SYS_STAGES`와 `M$SYS_STAGE_GRANTS`의 옛 `DATABASE_ID`(LONG)는 논리 DB 식별자였습니다. 두 테이블에서 제거됐으므로 [STAGE_ID로 조인](/kr/dbms/reference/system-catalog/meta/#stage-grants)합니다. `DROP STAGE`의 기존 파일 보존 동작은 External에 적용됩니다. Internal의 CASCADE는 실제 파일을 삭제합니다.

### LIST STAGE {#old-list}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

이전 예시(현재 문법 오류) · `LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;`

기존에는 하위 파일을 경로순으로 조회하며 기본 1,000개, 최대 10,000개였습니다. 같은 범위는 재귀 탐색으로 지정하세요. `LIKE`에서 `%`와 `_`는 와일드카드입니다. [한 단계 탐색과 페이지 이동](/kr/dbms/stage/listing/#next-page)

```sql
SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM READ('@SYS.PLC_DATA/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 100;
```

### INCLUDING STAGES {#old-restore}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

이전에는 `RESTORE DATABASE D FROM DISK = '/backup/d' INCLUDING STAGES;`로 비활성 정의를 복원 시 활성화했습니다. 지금은 이 옵션을 지정하면 구문 오류입니다. 옵션을 빼고 현재 인스턴스의 정의와 권한을 확인하세요.

논리 DB 복원은 현재 인스턴스의 STAGE와 권한을 유지합니다. 전체 복원은 개인·Internal 공간을 비우고 External을 비활성화합니다. 파일은 별도로 보관하세요. 마운트에서는 파일 접근이 차단됩니다. [복원 후 점검](/kr/dbms/stage/restore/#verify)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

전송을 지원하는 Standard 서버와 클라이언트가 필요합니다. CMI 4.0.5만으로 지원 여부를 판별할 수 없습니다. [로그인 협상과 미지원 오류](/kr/dbms/stage/transfer-errors/#support)

## DISK / S3 · 9.0 Standard {#backup-format}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

이전 이미지 형식은 새 엔진에서 열거나 변환할 수 없습니다. 이전 서버에서 전체와 부모 증분을 함께 보존하고 최종 경로를 한 번 지정해 복구한 뒤 [논리적 이전과 새 전체 백업](/kr/dbms/backup/migration/)을 진행합니다.

{{< dbms_version_status "changed" "v9.0.0" >}}

이전 단일 DB에서 `BACKUP DATABASE INTO DISK = 'old_full';`로 만든 이미지를 마운트하던 스크립트는 기본 DB 이름을 추가합니다. 예전 LOG 기간 뒤 증분도 새 형식에서는 거부됩니다. 이전 버전의 Cluster DISK 지원과 Standard 통합 백업의 범위를 구분하세요.

```sql
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/new_full';
```

[MOUNT DATABASE](/kr/dbms/backup/mount/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/) · 개별 DB 또는 테이블 이미지에만 사용합니다.
