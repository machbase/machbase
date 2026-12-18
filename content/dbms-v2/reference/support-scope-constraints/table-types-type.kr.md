---
type: dbms-v2
title: 테이블별 SQL 기능 비교
weight: 20
toc: true
original: /kr/dbms/reference/support-scope-constraints/table-types-type/
description: 테이블 유형이 정해졌다면 해당 행의 입력·변경·삭제 제약을 확인합니다.
---

테이블을 아직 정하지 않았다면 [측정, 사건, 업무 변경과 상태](/kr/dbms-v2/tables/)부터 구분하세요.
측정값의 정정과 기준 정보 갱신은 대상 행을 고르는 기준이 서로 다릅니다.

{{< dbms_since >}}

Machbase는 용도에 따라 다섯 가지 테이블 유형을 제공합니다. 각 테이블 유형은 설계 목적에 따라 지원하는 기능 범위가 다릅니다.

## 테이블 유형 개요

| 테이블 유형 | 주요 용도 |
|------------|----------|
| **TAG** | 시계열 센서 데이터 고속 수집 및 집계 (ROLLUP) |
| **LOG** | 로그와 이벤트를 정의한 컬럼에 순차 저장, 텍스트 검색 |
| **LOOKUP** | 메타데이터, 코드 테이블, 참조 데이터 (UPDATE/DELETE 지원) |
| **VOLATILE** | 메모리 기반 서버 상태와 캐시, 재시작 시 데이터 소멸 |
| **TRANSACTION** | 트랜잭션이 필요한 일반 관계형 데이터 |

## 테이블 유형별 기능 지원 종합 표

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

> 기호: O = 지원, X = 미지원, △ = 일부 지원 또는 제약 있음

Append가 지원하는 테이블 유형은 클라이언트 API에 따라 다릅니다. 사용하는 언어와 API의
지원 범위는 [SDK Append 지원표](/kr/dbms-v2/connect/sdk-support-scope/#append-table-type-matrix)를
확인하십시오.

DECIMAL은 다섯 가지 테이블 유형에서 사용할 수 있는 정확한 고정소수점 타입입니다.
`NUMERIC`, `DEC`, `FIXED`, `NUMBER`는 DECIMAL의 별칭이며, 전체 자릿수(precision)는 최대 65,
소수 자릿수(scale)는 최대 30입니다. 상세 규칙은
[DECIMAL과 NUMERIC 고정소수점 타입](/kr/dbms-v2/sql/types/decimal-numeric-fixed-point/)을
참고하십시오.

ARRAY ADD/DROP은 Standard Edition의 LOG, VOLATILE, LOOKUP, TRANSACTION, TAG METADATA에서
지원합니다. TAG 열의 `△`는 TAG DATA 일반 컬럼을 ALTER로 추가할 수 없고 TAG METADATA만
지원한다는 의미입니다. Cluster Edition에서는 LOG 경로만 지원합니다. 정확한 문법과 기존
row의 DEFAULT 규칙은 [DDL 문법](/kr/dbms-v2/sql/syntax/ddl-syntax/#add-column)과
[숫자 ARRAY 타입](/kr/dbms-v2/sql/types/array/)을 참고하십시오.

## 주요 제약 상세

### TAG 테이블 UPDATE 제약 (△, Standard Edition)

TAG 테이블의 UPDATE는 다음 조건을 모두 만족해야 합니다.

Cluster Edition에서는 TAG data UPDATE를 사용할 수 없습니다.

- `WHERE` 절에 태그 선택 조건(`name =`, `name IN`, `name LIKE`) 포함
- `WHERE` 절에 BASETIME 컬럼 조건 포함
- SET 대상은 실제 데이터 컬럼
- `time` (BASETIME) 컬럼과 `name` 컬럼, 메타데이터 컬럼은 data UPDATE로 수정 불가
- SET 우변에서 기존 행의 컬럼을 참조할 수 없으며, 상수, bind, column-free 식만 사용 가능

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

태그명과 시간 조건을 함께 지정하면 실제 측정값을 변경할 수 있습니다.

```sql
UPDATE scope_sensor_tag
   SET value = 101
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

SELECT name, time, value FROM scope_sensor_tag ORDER BY time;
```

2024년의 측정값은 20으로 남고 2026년의 측정값만 100에서 101로 바뀝니다.

다음 문장은 **변경할 수 없는 BASETIME을 지정해 오류를 확인하는 예**입니다.
`WHERE`에 태그와 시간을 모두 넣어도 `SET`에서 시간 축을 변경할 수 없습니다.
성공할 문장만 실행하는 스크립트에서는 이 예를 건너뛰세요.

```sql
UPDATE scope_sensor_tag
   SET time = SYSDATE
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

상세 내용은 [TAG data UPDATE 지원표](/kr/dbms-v2/reference/support-scope-constraints/tag-data-update/)를 참고하십시오.

### LOOKUP과 VOLATILE의 트랜잭션 범위

LOOKUP과 VOLATILE 테이블의 각 DML은 문장 단위로 반영됩니다. 여러 DML을 `BEGIN`과
`COMMIT`/`ROLLBACK`으로 묶는 TRANSACTION 테이블 트랜잭션에는 참여하지 않습니다.

### JSON 컬럼 지원 범위

JSON 컬럼은 TAG, LOG, LOOKUP, TRANSACTION 테이블에서 지원합니다. VOLATILE 테이블은 JSON 타입 컬럼 생성을 지원하지 않습니다. LOOKUP 테이블의 JSON 컬럼은 일반 컬럼으로 사용할 수 있지만 primary key로는 사용할 수 없습니다. 상세 내용은 [JSON 타입의 테이블 타입별 지원 범위](/kr/dbms-v2/sql/types/table-types-type-support-scope-json/)를 참고하십시오.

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
실습이 끝난 뒤 직접 만든 테이블만 `DROP TABLE scope_sensor_tag`로 정리하세요.

## 새 컬럼 타입

{{< dbms_since "v9.0.0" >}}

TAG, LOG, LOOKUP, VOLATILE, TRANSACTION의 일반 컬럼에 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE을
선언할 수 있습니다. TAG의 BASETIME은 DATETIME으로 유지합니다. TRANSACTION은 Standard에서 사용합니다.

[타입별 범위와 제약](/kr/dbms-v2/sql/types/)
