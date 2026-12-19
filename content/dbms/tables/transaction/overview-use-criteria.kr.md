---
type: dbms
title: TRANSACTION 사용 기준과 첫 롤백
weight: 10
toc: true
description: 재고 10개에서 3개를 차감한 뒤 롤백합니다. 변경 건수와 다른 테이블과의 역할을 비교합니다.
nextstep: tables/transaction/table-structure-schema
aliases:
  - /dbms/rdb-table-usage/overview-use-criteria/
  - /dbms/rdb-table-usage/patterns-scenarios/
  - /dbms-9.0/rdb-table-usage/overview-use-criteria/
  - /dbms-9.0/rdb-table-usage/patterns-scenarios/
---

{{< dbms_since "v8.7.0" >}}

부품 42번의 재고는 10개입니다. 3개를 출고했다가 같은 연결에서 취소하면 수량이 어떻게 보일까요?
아래 실습에서 변경 전 **10개**, 변경 직후 **7개**, 취소 후 **10개**를 확인합니다.

상태나 재고를 자주 변경하고 관련 작업을 함께 취소해야 한다면 TRANSACTION을 검토하세요.
센서 원본은 [TAG](/kr/dbms/tables/tag/), 경보 이력은 [LOG](/kr/dbms/tables/log/)로 분리해 필요할 때 [업무 데이터와 조인](/kr/dbms/tables/transaction/join-relational-query/)합니다.

<a id="overview-rdb-characteristics"></a>

<a id="수정과-관계형-조회가-필요한-데이터에-사용합니다"></a>

## TRANSACTION 테이블의 특성

TRANSACTION은 SELECT, INSERT, UPDATE, DELETE, PRIMARY KEY, UNIQUE INDEX와 보조 인덱스를
지원합니다. Standard Edition 전용이며 다음 세 문법은 같은 테이블을 만듭니다.

| 문법 | 의미 |
|---|---|
| CREATE TABLE | 타입을 생략한 기본 TRANSACTION 생성 |
| CREATE TRANSACTION TABLE | 타입을 명시한 생성 |
| CREATE TXN TABLE | 축약형 생성 |

공개 문서와 운영 스크립트에서는 타입이 드러나는 CREATE TRANSACTION TABLE을 권장합니다.
Cluster에서는 위 세 생성 문법을 모두 사용할 수 없으며 LOG는 CREATE LOG TABLE로 명시합니다.

<a id="overview-rdb-use-criteria"></a>
<a id="use-cases-rdb"></a>

<a id="상태-변경을-작은-예제로-확인합니다"></a>

## 상태 변경과 롤백

```sql
CREATE TRANSACTION TABLE ch8_overview (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_overview VALUES (42, 10);

BEGIN;
UPDATE ch8_overview SET qty = qty - 3 WHERE item_id = 42 AND qty >= 3;
SELECT item_id, qty FROM ch8_overview;
ROLLBACK;

SELECT item_id, qty FROM ch8_overview;
DROP TABLE ch8_overview;
```

같은 연결에서 트랜잭션 안의 조회는 수량 7, ROLLBACK 뒤 조회는 10입니다.
`qty >= 3`은 재고가 부족하면 변경하지 않도록 하는 업무 조건입니다.

실수하기 쉬운 부분은 UPDATE가 오류 없이 끝나면 업무도 성공했다고 판단하는 것입니다.
조건에 맞는 행이 없으면 변경 건수는 0일 수 있습니다. 애플리케이션에서는 영향 행 수가
기대한 1인지 확인하고 다음 작업이나 롤백을 결정해야 합니다.
재고가 2개라면 출고 조건을 만족하지 않아 0행이 처리됩니다. 이 경우에는 후속 출고 기록도 만들지 마세요.

<a id="overview-rdb-not-use"></a>

<a id="원본-참조-정보-업무-상태를-구분합니다"></a>

## 다른 테이블과의 비교

| 주된 요구 | 먼저 검토할 테이블 |
|---|---|
| 센서 이름별 측정값과 ROLLUP | TAG |
| 수정하지 않는 로그와 이벤트 원본 | LOG |
| 작은 현재 기준 정보 | LOOKUP |
| 관계형 DML과 명시적 트랜잭션 | TRANSACTION |
| 재시작 후 사라져도 되는 메모리 상태 | VOLATILE |

TRANSACTION에는 장비 점검 상태, 업무 이력, 별도 요약 결과 등을 둘 수 있습니다.
대량 원본 수집은 TAG, LOG와 처리량, 입력 경로를 비교하세요.
TRANSACTION도 Append를 지원하지만 TAG, LOG와 같은 처리량이나 배치 경계를 가정해서는
안 됩니다. [입력 방식](/kr/dbms/tables/transaction/data-input-mutation/)에서 구체적으로 구분합니다.

LOOKUP은 TRANSACTION의 모든 기능을 대신하는 테이블이 아닙니다.
Cluster에서 관계형 트랜잭션이 꼭 필요하다면 별도 RDBMS를 포함한 구성을 검토해야 합니다.

<a id="overview-rdb-design-flow"></a>

<a id="키와-실패-처리부터-설계합니다"></a>

## 설계 기준

한 행을 식별할 키와 중복을 막을 업무 키를 구분하세요.
내부 번호에는 PRIMARY KEY, 외부 시스템 코드 같은 별도 고유값에는 UNIQUE INDEX가
필요할 수 있습니다. 자동 번호를 사용해도 업무 키의 중복이 저절로 없어지지는 않습니다.

이어서 자주 실행할 WHERE 조건과 업무의 성공 기준을 정합니다.
트랜잭션을 어디서 끝내고 오류가 나면 무엇을 확인할지까지 정해 두면,
동시 요청이나 연결 장애가 생겨도 처리 방향이 흔들리지 않습니다.
[스키마](/kr/dbms/tables/transaction/table-structure-schema/)와 [트랜잭션](/kr/dbms/tables/transaction/transaction/)을 함께 읽어 보세요.
