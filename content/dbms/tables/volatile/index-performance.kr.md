---
type: dbms
title: VOLATILE 기본 키와 REDBLACK 인덱스
weight: 60
toc: true
description: 장치 ID와 장치 이름으로 찾는 쿼리를 구분하고 메모리를 사용할 보조 인덱스를 결정합니다.
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/index-performance/
  - /dbms/volatile-table-usage/red-black-index/
  - /dbms-9.0/volatile-table-usage/index-performance/
  - /dbms-9.0/volatile-table-usage/red-black-index/
---

{{< dbms_since >}}

장치 ID가 1인 행과 이름이 `west device`인 행을 찾습니다.
ID는 기본 키 인덱스로 조회할 수 있습니다. 이름을 조건으로 자주 검색한다면 해당 컬럼에
`REDBLACK` 인덱스를 추가할 수 있습니다.

일반 컬럼에 인덱스를 추가해도 [UPDATE와 조건부 DELETE](/kr/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)는
기본 키에 대한 등호 조건만 받습니다. 조회 조건과 변경 조건을 구분하세요.

<a id="original-85-volatile-indexes"></a>
<a id="index-strategy-red-black"></a>

## 지원 인덱스

`PRIMARY KEY`를 선언하면 키 조회용 인덱스가 생성됩니다. 일반 컬럼에는 `REDBLACK` 인덱스를
추가할 수 있습니다. `BITMAP`과 `KEYWORD` 인덱스는 VOLATILE 테이블에서 지원하지 않습니다.

다음 예제는 생성부터 정리까지 순서대로 실행할 수 있습니다.

```sql
CREATE VOLATILE TABLE ch10_index (
    id       INTEGER PRIMARY KEY,
    name     VARCHAR(20),
    status   VARCHAR(16)
);

CREATE INDEX ch10_index_name_idx
ON ch10_index(name) INDEX_TYPE REDBLACK;

INSERT INTO ch10_index VALUES (1, 'west device', 'ACTIVE');
INSERT INTO ch10_index VALUES (2, 'east device', 'INACTIVE');

SELECT id, name
FROM ch10_index
WHERE name = 'west device';

DROP INDEX ch10_index_name_idx;
DROP TABLE ch10_index;
```

결과는 ID 1, 이름 `west device`인 한 행입니다. 이 이름이 여러 장치에 등록되어 있다면
일반 인덱스는 같은 이름의 다른 장치도 찾을 수 있습니다. 한 행만 식별하려면 기본 키를 사용하세요.

## 설계 기준

- 키 기반 단건 조회와 갱신에는 `PRIMARY KEY`를 사용합니다.
- 일반 컬럼의 동등과 범위 조건이 반복될 때만 보조 인덱스를 추가합니다.
- 데이터뿐 아니라 인덱스도 메모리를 사용하므로 불필요한 인덱스를 제거합니다.
- 실제 쿼리의 조건과 행 수를 기준으로 생성 전후 응답 시간과 메모리를 비교합니다.

구문 세부사항은 [인덱스 구문](/kr/dbms/sql/syntax/index-syntax/)을
참고하십시오.
