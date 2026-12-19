---
type: dbms
title: TRANSACTION과 상품·결제·센서 조인
weight: 110
toc: true
description: 매칭되는 상품이 없는 주문, 결제 이력, 경보 전후의 측정값을 연결하고 결과 건수 차이를 해석합니다.
nextstep: tables/transaction/index-performance
aliases:
  - /dbms/rdb-table-usage/join-relational-query/
  - /dbms-9.0/rdb-table-usage/join-relational-query/
---

{{< dbms_since "v8.7.0" >}}

주문은 두 건이지만 상품 목록에는 상품 42만 있고 99는 없습니다.
두 번째 주문까지 목록에 남겨야 한다면 주문을 왼쪽에 두고 `LEFT JOIN`을 사용합니다.

| 질문 | 결과가 줄거나 늘어나는 이유 |
|---|---|
| 상품 미등록 주문도 보여야 하나? | [상품 조인](#join-design-rdb)에서 `INNER JOIN`은 두 번째 주문을 제외 |
| 한 주문에 결제가 여러 번 있었나? | [결제 조인](#transaction끼리도-키의-고유성을-확인합니다)에서 주문당 결제 건수만큼 반복 가능 |
| 알람 시각에 가까운 측정만 보고 싶나? | [근접 시간 조인](#transaction-sensor-window)에서 전후 5초 조건은 해당하는 모든 측정과 일치 |

<a id="join-design-rdb"></a>

<a id="transaction과-lookup을-연결합니다"></a>

## TRANSACTION–LOOKUP 조인

```sql
CREATE TRANSACTION TABLE ch8_join_order (
    order_id LONG PRIMARY KEY,
    item_id  LONG,
    qty      INTEGER
);
CREATE LOOKUP TABLE ch8_join_product (id LONG PRIMARY KEY, name VARCHAR(64));
CREATE TRANSACTION TABLE ch8_join_payment (order_id LONG PRIMARY KEY, status VARCHAR(16));

INSERT INTO ch8_join_order VALUES (1, 42, 2);
INSERT INTO ch8_join_order VALUES (2, 99, 1);
INSERT INTO ch8_join_product VALUES (42, 'Pump');
INSERT INTO ch8_join_payment VALUES (1, 'PAID');

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o LEFT JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;
```

INNER JOIN은 1번 주문만, LEFT JOIN은 1과 2번 주문을 반환합니다.
2번의 제품 이름은 NULL입니다. 제품 99가 없어도 주문 입력 자체는 외래 키로 차단되지
않으므로, 필요한 참조 검증은 별도로 설계해야 합니다.

실수하기 쉬운 부분은 LEFT JOIN 뒤 오른쪽 테이블 조건을 WHERE에 넣는 것입니다.
예를 들어 `WHERE p.name = 'Pump'`를 추가하면 NULL 행이 제외됩니다.
상대를 찾는 조건인지 최종 결과를 거르는 조건인지 구분하세요.

<a id="transaction끼리도-키의-고유성을-확인합니다"></a>

## TRANSACTION 간 조인

```sql
SELECT o.order_id, o.qty, p.status
  FROM ch8_join_order o
  JOIN ch8_join_payment p ON o.order_id = p.order_id
 ORDER BY o.order_id;
```

(1, 2, PAID) 한 행이 조회됩니다.
실제 결제 이력이 주문당 여러 행이면 이 결과도 여러 행이 됩니다.
주문 금액을 조인 후 합산할 때 중복 합계가 생기지 않도록 관계와 집계 단위를 확인하세요.

<a id="tag의-근접-시간-조인은-한-행을-고르는-기능이-아닙니다"></a>

<a id="transaction-sensor-window"></a>

## TAG 근접 시간 조인

다음은 알람 전후 5초에 있는 모든 측정값을 연결하는 예제입니다.

```sql
CREATE TRANSACTION TABLE ch8_join_alarm (
    alarm_id LONG PRIMARY KEY,
    sensor   VARCHAR(32),
    occurred DATETIME
);
CREATE TAG TABLE ch8_join_sensor (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch8_join_alarm VALUES (
    1, 'TEMP-01', TO_DATE('2026-01-01 10:00:05', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:10', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:11', 'YYYY-MM-DD HH24:MI:SS'), 30);
EXEC TABLE_FLUSH(ch8_join_sensor);
```

세 건을 입력한 뒤 실습용 버퍼를 처리합니다. 이어서 아래 조회를 별도로 실행하세요.
입력 직후 0행이면 같은 데이터를 다시 쓰지 말고 [조회 시점](/kr/dbms/architecture/visibility/)을 확인한 뒤
아래 `SELECT`만 다시 실행합니다.

```sql
SELECT a.alarm_id, s.time, s.value
  FROM ch8_join_alarm a JOIN ch8_join_sensor s ON a.sensor = s.name
 WHERE s.time >= a.occurred - 5s
   AND s.time <= a.occurred + 5s
 ORDER BY a.alarm_id, s.time;
```

| 입력한 측정 시각 | 경보 10시 00분 05초와 차이 | 측정값 | 결과 |
|---|---:|---:|---|
| 10시 00분 00초 | 5초 전 | 10 | 하한 포함 |
| 10시 00분 10초 | 5초 후 | 20 | 상한 포함 |
| 10시 00분 11초 | 6초 후 | 30 | 범위 밖 |

경보 1번에 두 행이 연결됩니다. 직전 관측 한 건만 필요하면 [ASOF JOIN](/kr/dbms/cookbook/before-stop/),
앞뒤에서 가장 가까운 한 건을 고르려면 [NEAREST JOIN](/kr/dbms/cookbook/nearest/)의 선택 기준과 동률 처리를 확인하세요.

<a id="타입과-읽기-범위를-먼저-맞춥니다"></a>

## 조인 설계 기준

조인 키의 타입과 값 형식을 맞추고 시간 범위를 제한한 뒤 실행 계획을 확인합니다.
필요한 컬럼만 반환하고, 함수와 형 변환을 조인 키에 무심코 추가해 접근 경로가 달라지지
않는지 비교하세요. 조인 순서나 알고리즘이 다른 RDBMS와 같다고 가정하지 마세요.

혼합 조인이 허용되어도 다른 테이블 타입이 TRANSACTION과 동일한 트랜잭션 스냅샷을
공유하는 것은 아닙니다. 또한 현재 LOOKUP 설명을 붙인 결과가 과거 시점의 설명까지
재현하지는 않습니다.

```sql
DROP TABLE ch8_join_sensor;
DROP TABLE ch8_join_alarm;
DROP TABLE ch8_join_payment;
DROP TABLE ch8_join_product;
DROP TABLE ch8_join_order;
```

결과 건수가 맞지 않으면 조인 전 건수와 키별 상대 행 수를 먼저 비교해 보세요.
이 두 가지가 확인되면 쿼리를 어떻게 고쳐야 할지도 명확해집니다.
