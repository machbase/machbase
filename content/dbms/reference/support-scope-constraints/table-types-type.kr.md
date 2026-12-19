---
type: dbms
title: 테이블별 SQL 기능 비교
weight: 20
toc: true
description: 테이블 유형이 정해졌다면 해당 행의 입력·변경·삭제 제약을 확인합니다.
aliases:
  - /dbms/data-modeling-table-design/table-types-type-manageable/
  - /dbms-9.0/reference/support-scope-constraints/table-types-type/
  - /dbms-9.0/data-modeling-table-design/table-types-type-manageable/
---

테이블을 아직 정하지 않았다면 [측정, 사건, 업무 변경과 상태](/kr/dbms/tables/)부터 구분하세요.
측정값의 정정과 기준 정보 갱신은 대상 행을 고르는 기준이 서로 다릅니다.

{{< dbms_since >}}

## 어떤 작업이 꼭 필요한가요?

동일한 설비라도 온도 이력과 관리 정보는 갱신 방식이 다릅니다. 아래 표는 **지원되는 작업과 대상 조건**을 함께 설명합니다.

| 하고 싶은 작업 | 선택할 테이블과 조건 |
|---|---|
| 특정 장치의 잘못된 온도만 보정 | 시간축 TAG. 8.7 이상 Standard에서 태그와 시각을 모두 제한 |
| 가장 오래된 로그부터 지우기 | [LOG 보존형 삭제](/kr/dbms/tables/log/operations-lifecycle/). 임의의 행에 일반 `DELETE WHERE` 적용 불가 |
| 같은 현장에 속한 여러 장비의 상태 변경 | [LOOKUP 일반 조건식](/kr/dbms/tables/lookup/predicate-update-delete/) 사용. 8.7부터 지원 |
| 장치 번호로 메모리 상태 한 건 변경 | [VOLATILE](/kr/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)의 기본 키 일치 조건 사용 |
| 두 테이블의 변경을 함께 취소 | 같은 연결의 [TRANSACTION](/kr/dbms/reference/support-scope-constraints/rdb/) 테이블 사용 |

종합 표에서 `DELETE`가 O인 경우에도 지울 행을 지정하는 방법은 다릅니다.
특히 VOLATILE은 조건부 삭제에 기본 키가 필요하며 `WHERE`를 빼면 모든 행이 삭제됩니다.

## 테이블 유형 개요

| 테이블 유형 | 주요 용도 |
|------------|----------|
| **TAG** | 시계열 센서 데이터 고속 수집 및 집계 (ROLLUP) |
| **LOG** | 로그와 이벤트를 정의한 컬럼에 순차 저장, 텍스트 검색 |
| **LOOKUP** | 메타데이터, 코드 테이블, 참조 데이터 (UPDATE/DELETE 지원) |
| **VOLATILE** | 메모리 기반 서버 상태와 캐시, 재시작 시 데이터 소멸 |
| **TRANSACTION** | {{< dbms_since "v8.7.0" >}} Standard의 트랜잭션이 필요한 일반 관계형 데이터 |

## 테이블 유형별 기능 지원 종합 표

아래는 Standard를 기준으로 합니다. Cluster 배포라면 먼저 [에디션별 지원표](/kr/dbms/reference/support-scope-constraints/edition/)로
지원 여부를 확인하세요. 예를 들어 Cluster에서 TAG 생성이 가능해도 측정 데이터 UPDATE는 지원하지 않습니다.

| 기능 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| **쓰기** | | | | | |
| INSERT (SQL) | O | O | O | O | O |
| **수정/삭제** | | | | | |
| UPDATE | △ | X | O | O | O |
| DELETE | O | O | O | O | O |
| **트랜잭션** | | | | | |
| Transaction (COMMIT/ROLLBACK) | X | X | X | X | O |
| **집계 및 검색** | | | | | |
| ROLLUP | O | X | X | X | X |
| 텍스트 검색 (KEYWORD INDEX) | X | O | X | X | X |
| BM25, HNSW, IVF 검색 인덱스 (9.0) | X | X | X | X | O |
| **JSON** | | | | | |
| JSON 컬럼 | O | O | O | X | O |
| JSON path query | O | O | O | X | O |
| **고정소수점** | | | | | |
| DECIMAL / NUMERIC 컬럼 | O | O | O | O | O |
| **숫자 ARRAY** | | | | | |
| ARRAY 컬럼 생성 | O | O | O | O | O |
| ARRAY ADD/DROP COLUMN | △ | O | O | O | O |
| **인덱스** | | | | | |
| 기본 인덱스 | O | O | O | O | O |
| LSM 인덱스 | X | O | X | X | X |
| **조회** | | | | | |
| SELECT | O | O | O | O | O |
| 최신값 조회(`SCAN_BACKWARD`, TAG stat) | O | X | X | X | X |
| JOIN (다른 테이블과) | △ | △ | O | O | O |
| Subquery | O | O | O | O | O |
| VIEW | O | O | O | O | O |

> O는 지원, X는 미지원, △는 일부 지원 또는 추가 제약이 있음을 뜻합니다.

‘최신값 조회’ 행은 TAG 전용 통계와 접근 방식을 가리킵니다. 다른 유형에서 최근 기록을 확인하려면
시각과 동률을 구별할 수 있는 열로 정렬하거나, 9.0 Standard에서 그룹별 시각을 지정할 수 있을 때
[LATEST ON](/kr/dbms/query/latest/)을 검토하세요. LOG의 KEYWORD와 TRANSACTION의
[BM25 검색](/kr/dbms/sql/syntax/search-syntax/)은 용도와 사용 구문이 다릅니다.

Append가 지원하는 테이블 유형은 클라이언트 API에 따라 다릅니다. 사용하는 언어와 API의
지원 범위는 [SDK Append 지원표](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix)를
확인하십시오.

DECIMAL은 다섯 가지 테이블 유형에서 사용할 수 있는 정확한 고정소수점 타입입니다.
`NUMERIC`, `DEC`, `FIXED`, `NUMBER`는 DECIMAL의 별칭이며, 전체 자릿수(precision)는 최대 65,
소수 자릿수(scale)는 최대 30입니다. 상세 규칙은
[DECIMAL과 NUMERIC 고정소수점 타입](/kr/dbms/sql/types/decimal-numeric-fixed-point/)을
참고하십시오.

ARRAY ADD/DROP은 Standard Edition의 LOG, VOLATILE, LOOKUP, TRANSACTION, TAG METADATA에서
지원합니다. TAG 열의 `△`는 TAG DATA 일반 컬럼을 ALTER로 추가할 수 없고 TAG METADATA만
지원한다는 의미입니다. Cluster Edition에서는 LOG 경로만 지원합니다. 정확한 문법과 기존
행에 대한 DEFAULT 규칙은 [DDL 문법](/kr/dbms/sql/syntax/ddl-syntax/#add-column)과
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

## 주요 제약 상세

### TAG 테이블 UPDATE 제약 (△, Standard Edition)

8.7부터 Standard Edition의 시간축 TAG에서 아래 조건을 모두 만족해야 측정값을 바꿀 수 있습니다.

- `WHERE` 절에 태그 선택 조건(`name =`, `name IN`, `name LIKE`) 포함
- `WHERE` 절에 BASETIME 컬럼 조건 포함
- SET 대상은 실제 데이터 컬럼
- `time` (BASETIME) 컬럼과 `name` 컬럼, 메타데이터 컬럼은 data UPDATE로 수정 불가
- SET 오른쪽에는 상수, 바인딩한 값, 기존 행의 열을 참조하지 않는 식만 사용

아래 예제는 **9.0 Standard의 실습용 TAG 테이블**에서만 실행합니다.
다른 실습에서 만든 `SENSOR_DATA`가 LOG라면 `UPDATE` 자체가 허용되지 않아
`ERR-02278`이 발생합니다. 테이블 이름이 같아도 유형을 먼저 확인하세요.

다음 준비 SQL은 빈 실습 환경에서 한 번만 실행합니다. `scope_sensor_tag`가 이미 있으면
기존 테이블을 변경하지 말고 새 이름으로 바꿔서 시작하세요.

```sql
CREATE TAG TABLE scope_sensor_tag (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2024-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100);
```

먼저 `SELECT name, time, value FROM scope_sensor_tag ORDER BY time;`으로 두 행을 확인합니다.
2024년의 20과 2026년의 100이 모두 보일 때만 진행하세요. 예상과 다르면
[입력 직후의 조회](/kr/dbms/architecture/visibility/)를 확인하고 데이터를 다시 넣지 마세요.
아래는 태그명과 시각으로 범위를 한정해 두 번째 행만 수정합니다.

```sql
UPDATE scope_sensor_tag
   SET value = 101
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

SELECT name, time, value FROM scope_sensor_tag ORDER BY time;
```

2024년의 측정값은 20으로 남고 2026년의 측정값만 100에서 101로 바뀝니다.
아래 [시간 범위 조회](#tag-테이블-최신값과-시간-범위-조회)까지 이 테이블을 유지하세요.

다음 문장은 **변경할 수 없는 BASETIME을 지정해 오류를 확인하는 예**입니다.
`WHERE`에 태그와 시간을 모두 넣어도 `SET`에서 시간 축을 변경할 수 없습니다.
성공할 문장만 실행하는 스크립트에서는 이 예를 건너뛰세요.

```sql
UPDATE scope_sensor_tag
   SET time = SYSDATE
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

상세 내용은 [TAG data UPDATE 지원표](/kr/dbms/reference/support-scope-constraints/tag-data-update/)를 참고하십시오.

### LOOKUP과 VOLATILE의 트랜잭션 범위

LOOKUP과 VOLATILE 테이블의 각 DML은 문장 단위로 반영됩니다. 여러 DML을 `BEGIN`과
`COMMIT`/`ROLLBACK`으로 묶는 TRANSACTION 테이블 트랜잭션에는 참여하지 않습니다.

재시작 후 행의 유지 여부도 구분하세요. 예를 들어 새 테이블에 자동 번호 1과 2를 발급한 뒤
서버를 다시 시작하고 새 행 하나를 추가하는 경우입니다.

| 테이블 | 재시작 직후 기존 행 | 다음 자동 번호 |
|---|---:|---:|
| LOOKUP | 2행 | 3 |
| TRANSACTION | 2행 | 3 |
| VOLATILE | 정의만 남고 0행 | 1 |

VOLATILE은 [원본에서 캐시를 다시 채울 절차](/kr/dbms/tables/volatile/operations-lifecycle/)가 필요합니다.
재시작 전과 후에 같은 번호가 나올 수 있으므로 [자동 번호](/kr/dbms/sql/syntax/auto-increment-syntax/)만으로
두 시기의 기록을 연결하지 마세요.

### JSON 컬럼 지원 범위

JSON 컬럼은 TAG, LOG, LOOKUP, TRANSACTION 테이블에서 지원합니다. VOLATILE 테이블은 JSON 타입 컬럼 생성을 지원하지 않습니다. LOOKUP 테이블의 JSON 컬럼은 일반 컬럼으로 사용할 수 있지만 primary key로는 사용할 수 없습니다. 상세 내용은 [JSON 타입의 테이블 타입별 지원 범위](/kr/dbms/sql/types/table-types-type-support-scope-json/)를 참고하십시오.

## TAG 테이블 최신값과 시간 범위 조회

앞에서 만든 `scope_sensor_tag`를 계속 사용합니다. 역방향 스캔으로 해당 태그의 최근 행을
최대 5개 읽고, 두 번째 조회에서는 2024년 1월 1일의 관측을 확인합니다.

```sql
-- 특정 태그의 최신 5개 값 조회
SELECT /*+ SCAN_BACKWARD(scope_sensor_tag) */ *
  FROM scope_sensor_tag
 WHERE name = 'sensor01'
 LIMIT 5;

-- 시간 범위 조회
SELECT * FROM scope_sensor_tag
WHERE name = 'sensor01'
  AND time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-01-02','YYYY-MM-DD');
```

위의 실습 데이터만 있다면 첫 조회는 두 행, 두 번째는 측정값 20인 한 행입니다.
두 번째의 `BETWEEN`은 1월 2일 00시 정각도 포함합니다. 날짜별 보고서에서 다음 날의 첫 행을
중복 집계하지 않으려면 시작 시각 이상, 다음 날 자정 미만으로 제한하세요.
실습이 끝난 뒤 직접 만든 테이블만 `DROP TABLE scope_sensor_tag`로 정리하세요.

## 새 컬럼 타입

{{< dbms_since "v9.0.0" >}}

TAG, LOG, LOOKUP, VOLATILE, TRANSACTION의 일반 컬럼에 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE을
선언할 수 있습니다. TAG의 BASETIME은 DATETIME으로 유지합니다. TRANSACTION은 Standard에서 사용합니다.

[타입별 범위와 제약](/kr/dbms/sql/types/)
