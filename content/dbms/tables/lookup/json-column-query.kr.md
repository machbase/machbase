---
type: dbms
title: LOOKUP의 JSON 설정 조회와 조건 갱신
weight: 120
toc: true
description: 센서의 단위·경보 단계·임계값을 골라 읽고 숫자 비교와 일반 컬럼으로 분리할 기준을 살펴봅니다.
nextstep: tables/lookup/predicate-update-delete
aliases:
  - /dbms/lookup-table-usage/json-column-query/
  - /dbms-9.0/lookup-table-usage/json-column-query/
---

{{< dbms_since >}}

장비마다 설정 항목이 다르면 공통 센서 ID와 위치는 일반 컬럼에 두고 세부 설정을 JSON으로 저장할 수 있습니다.
`TEMP-01`의 설정 문서에서 다음 세 값을 읽어 보세요.

| 필요한 값 | 경로 | 비교 방법 |
|---|---|---|
| 단위 | `$.unit` | 문자열 `celsius`와 일치 |
| 경보 단계 | `$.level` | 정수 3 이상 |
| 상한 | `$.threshold.high` | 실수 80.0 초과 |

기본 키는 별도 컬럼으로 두세요. [경로별 숫자 추출](#design-column-lookup-json)은 가능하지만
자주 찾는 경로에 인덱스가 필요하면 [일반 컬럼으로 분리](#lookup-json-design-criteria)합니다.

<a id="condition-query-lookup-json"></a>

## LOOKUP JSON 조건 조회

LOOKUP 테이블은 `JSON` 컬럼을 일반 컬럼으로 지원합니다. JSON 컬럼은 유동적인 속성 값을 참조 데이터와 함께 저장할 때 사용할 수 있습니다.

```sql
CREATE LOOKUP TABLE ch9_json (
    sensor_id VARCHAR(80) PRIMARY KEY,
    location  VARCHAR(200),
    config    JSON
);

INSERT INTO ch9_json VALUES (
    'TEMP-01',
    'factory1',
    '{"unit":"celsius","level":3,"threshold":{"high":90.0}}'
);

SELECT sensor_id, config
FROM ch9_json
WHERE config->'$.unit' = 'celsius';
```

<a id="design-column-lookup-json"></a>

## 타입별 JSON 조건

숫자 값을 숫자로 비교할 때는 타입별 JSON 추출 함수를 사용합니다.

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') >= 3
  AND JSON_EXTRACT_DOUBLE(config, '$.threshold.high') > 80.0;
```

JSON 구조 자체를 확인할 수도 있습니다.

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_IS_VALID(config) = 1
  AND JSON_TYPEOF(config, '$.threshold') = 'Object';
```

위 세 조건 각각에서 `TEMP-01` 한 행이 나옵니다. 온도 단위가 `celsius`이고 경보 단계가 3이며,
상한은 객체 `threshold` 안의 숫자 90.0이기 때문입니다.

<a id="lookup-json-serialized-string"></a>

## PRIMARY KEY 제약

LOOKUP 테이블은 JSON 컬럼을 저장할 수 있지만, JSON 컬럼을 `PRIMARY KEY`로 사용할 수 없습니다. 행 식별자는 `INTEGER`, `LONG`, `VARCHAR` 등 안정적인 일반 타입으로 둡니다.

다음은 오류를 확인하는 문장입니다. `ERR-02252`가 발생하면 기본 키에 지정한 컬럼 타입을 보세요.
정상 실습을 진행하려면 이 문장을 건너뛰고 아래 `ch9_json_ok`의 형식을 사용합니다.

```sql
-- 실패: JSON 컬럼은 primary key로 사용하지 않습니다.
CREATE LOOKUP TABLE ch9_json_bad (
    config JSON PRIMARY KEY,
    note   VARCHAR(80)
);
```

```sql
-- 권장: 별도 식별자를 primary key로 사용합니다.
CREATE LOOKUP TABLE ch9_json_ok (
    sensor_id VARCHAR(80) PRIMARY KEY,
    config    JSON,
    note      VARCHAR(80)
);
```

<a id="lookup-json-design-criteria"></a>

## 설계 기준

| 상황 | 권장 접근 |
|------|----------|
| 조인/검색에 자주 쓰는 값 | 별도 컬럼 |
| 장비별로 다른 유동 속성 | JSON 컬럼 |
| 숫자 조건 검색 | 일반 숫자 컬럼으로 분리 |
| primary key | 안정적인 식별자 컬럼 사용 |
| 고빈도 path 검색 | 별도 컬럼으로 추출 |

JSON path별 전용 인덱스는 지원하지 않습니다. 고빈도 검색 조건은 별도 컬럼으로 분리하고, 해당 컬럼에 인덱스를 적용하는 설계를 우선 검토합니다.

```sql
CREATE LOOKUP TABLE ch9_json_fast (
    sensor_id VARCHAR(80) PRIMARY KEY,
    unit      VARCHAR(16),
    level     INTEGER,
    config    JSON
);

CREATE INDEX ch9_json_unit_idx ON ch9_json_fast(unit);
```

<a id="lookup-json-update-delete"></a>

<a id="updatedelete-조건"></a>

## UPDATE와 DELETE 조건

```sql
UPDATE ch9_json
SET location = 'factory2'
WHERE config->'$.unit' = 'celsius';

DELETE FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') < 2;
```

이 예제에서 단위가 `celsius`인 `TEMP-01`의 위치는 `factory2`로 바뀝니다. 경보 단계가 3이므로
2 미만인 행만 지우는 마지막 삭제 대상에서는 제외됩니다. 운영 데이터에서는 [같은 조건으로 대상부터 확인](/kr/dbms/tables/lookup/predicate-update-delete/)하세요.

<a id="lookup-json-limitations"></a>

이 페이지의 실습 객체는 다음과 같이 정리합니다. `ch9_json_bad`는 생성에 실패하는
예제이므로 정리 대상이 아닙니다.

```sql
DROP TABLE ch9_json_fast;
DROP TABLE ch9_json_ok;
DROP TABLE ch9_json;
```

## 주의사항

- LOOKUP 테이블은 JSON 컬럼을 일반 컬럼으로 지원합니다.
- JSON 컬럼은 primary key로 사용할 수 없습니다.
- JSON path별 전용 인덱스는 지원하지 않습니다.
- 자주 검색하는 값은 LOOKUP 일반 컬럼으로 분리합니다.
- JSON path 인덱스가 필요하면 TRANSACTION 또는 TAG 테이블을 검토합니다.
