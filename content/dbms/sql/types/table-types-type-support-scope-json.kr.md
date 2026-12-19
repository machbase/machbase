---
type: dbms
title: "JSON · 테이블별 조회와 수정"
weight: 10
toc: true
description: "JSON 문서를 저장할 수 있는 테이블을 고르고, 경로별 조회와 장치 설정 변경, SQL NULL의 의미를 확인합니다."
aliases:
  - /dbms/reference/sql/types/table-types-type-support-scope-json/
  - /dbms-9.0/reference/sql/types/table-types-type-support-scope-json/
---

{{< dbms_since >}}

장치마다 구성이 다른 설정을 한 열에 보관하려면 JSON을 사용합니다.
설정 문서를 자주 바꾼다면 LOOKUP의 JSON 열과 [조건별 UPDATE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)를,
변경 이력을 계속 추가한다면 LOG에 새 행을 입력하는 방식을 검토하세요.
JSON 함수를 쓸 수 있어도 원본 행을 변경할 수 있는지는 테이블의 [DML 정책](/kr/dbms/sql/syntax/dml-syntax/)에 따릅니다.

## 지원 범위 요약

| 테이블 타입 | JSON 열 생성 | 경로 조회 | JSON 기본 키 | 비고 |
|------------|:-------------:|:---------------:|:-------:|------|
| TAG | O | O | X | JSON 컬럼과 JSON 함수 지원, PK는 미지원 |
| LOG | O | O | X | JSON 컬럼과 JSON 함수 지원 |
| LOOKUP | O | O | X | 일반 컬럼으로 지원, JSON path index는 미지원 |
| VOLATILE | X | X | X | JSON 컬럼 생성 불가 |
| TRANSACTION | O | O | X | JSON 컬럼과 JSON 함수 지원 |

## LOOKUP 테이블

장치 식별자는 기본 키로 두고 설정은 JSON 열에 둡니다. 아래는 서울 현장의 장치를 등록한 뒤
지역이 `kr`이고 등급이 3 이상인 장치만 조회하는 예입니다. 빈 실습용 DB에서 실행하세요.

```sql
CREATE LOOKUP TABLE config_lookup (
    key    VARCHAR(64) PRIMARY KEY,
    site   VARCHAR(32),
    config JSON
);

INSERT INTO config_lookup VALUES (
    'device-001',
    'SEOUL',
    '{"region":"kr","level":3,"state":"ready"}'
);

SELECT key
FROM config_lookup
WHERE config->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(config, '$.level') >= 3;
```

조회 결과는 `device-001`입니다. 지역은 문자열로 비교하고 등급은 숫자로 꺼내 비교합니다.
이어서 서울 현장의 모든 장치를 `active`로 바꿉니다. `JSON_SET`,
`JSON_SET_JSON`, `JSON_REMOVE` 같은 함수를 갱신식에 사용할 수 있습니다.

```sql
UPDATE config_lookup
SET config = JSON_SET(config, '$.state', 'active')
WHERE site = 'SEOUL';

SELECT key, config->'$.state' AS device_state
FROM config_lookup
WHERE site = 'SEOUL';
```

빈 실습 DB에서 순서대로 실행한 경우 한 행이 수정됩니다.
`device-001`에서 `DEVICE_STATE`가 `active`인지 확인하세요.

다음은 실패를 확인하는 예입니다. JSON 열 자체를 기본 키로 지정하면 테이블을 만들 수 없습니다.

```sql
-- 오류
CREATE LOOKUP TABLE invalid_lookup (
    config JSON PRIMARY KEY
);
```

## VOLATILE 테이블

다음 `CREATE`는 VOLATILE에 JSON 열을 선언하므로 거부됩니다.
문자열의 JSON 형식을 검사하는 `JSON_IS_VALID`는 사용할 수 있습니다.
경로별 조회와 수정이 필요하다면 위 LOOKUP 예제를 사용하세요.

```sql
CREATE VOLATILE TABLE session_data (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

## JSON 관련 함수 테이블 타입별 지원

| 함수/연산자 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|-------------|:---:|:---:|:------:|:--------:|:---:|
| `->` 연산자 | O | O | O | X | O |
| `JSON_EXTRACT*` | O | O | O | X | O |
| `JSON_TYPEOF` | O | O | O | X | O |
| `JSON_IS_VALID` | O | O | O | O | O |
| `JSON_SET` | O | O | O | X | O |
| `JSON_SET_JSON` | O | O | O | X | O |
| `JSON_REMOVE` | O | O | O | X | O |

## SQL NULL과 문서의 null

Standard Edition의 TRANSACTION 테이블에서 JSON 열에 값이 없는 경우와 JSON 값 `null`을
입력한 경우를 구분합니다. [백업 후 원본 값 대조](/kr/dbms/operations/admin/backup-restore-mount/#backup-period)와 같은 구성입니다.
이미 해당 실습의 `ZZ_J`가 있다면 새로 만들지 말고 조회만 실행하세요.

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');
```

```sql
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

첫 결과는 1입니다. 전체 3행 중 SQL NULL인 1번만 `COUNT(J)`에서 빠져
두 번째 결과는 3과 2입니다. 2번의 `'null'`도 유효한 JSON 값입니다.
특정 경로가 없는 경우는 [JSON 경로와 연산자](/kr/dbms/sql/functions/operators-json/)에서 확인합니다.

## 사용 주의사항

- JSON path 문자열은 작은따옴표(`'$.key'`)로 작성합니다.
- 숫자 비교에는 `JSON_EXTRACT_INTEGER`, `JSON_EXTRACT_DOUBLE` 같은 타입별 함수를 사용합니다.
- LOOKUP 테이블은 JSON path별 전용 인덱스를 지원하지 않으므로 고빈도 검색 값은 별도 컬럼으로 분리합니다.
