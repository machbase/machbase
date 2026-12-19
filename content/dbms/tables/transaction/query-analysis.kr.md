---
type: dbms
title: TRANSACTION 주문 조회와 집계
weight: 50
toc: true
description: 같은 시각의 주문을 정렬하고 상태·날짜 경계, 상품 조인, JSON 경로별 결과를 확인합니다.
nextstep: tables/transaction/join-relational-query
aliases:
  - /dbms/rdb-table-usage/query-analysis/
  - /dbms-9.0/rdb-table-usage/query-analysis/
---

{{< dbms_since "v8.7.0" >}}

1월 1일의 미처리 주문을 조회합니다. 주문 1001과 1002의 시각은 모두 10시입니다.
시각으로만 정렬하면 어느 주문이 앞인지 모호하므로 주문 번호를 두 번째 정렬 기준으로 둡니다.

| 주문 | 표본에 넣은 이유 |
|---|---|
| 1001, 1002 | 동일한 시각, 다른 상품. 정렬과 상품명 대조 |
| 1003 | 1월 2일 0시, 발송 완료. 1월 1일 대기 목록에서 제외 |

[시간 범위와 정렬](#query-rdb-filter-sort-limit)부터 확인하고, 조인 뒤에 건수가 달라지면
[주문과 상품의 대응 관계](/kr/dbms/tables/transaction/join-relational-query/)를 확인하세요.

<a id="query-rdb-basic-select"></a>

<a id="확인할-결과가-있는-표본을-준비합니다"></a>

## 실습 데이터 준비

```sql
CREATE TRANSACTION TABLE ch8_query (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(32),
    item_id  LONG,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
CREATE TRANSACTION TABLE ch8_query_product (id LONG PRIMARY KEY, name VARCHAR(64));
INSERT INTO ch8_query_product VALUES (42, 'Pump');
INSERT INTO ch8_query_product VALUES (43, 'Valve');

INSERT INTO ch8_query VALUES (
    1001, 'C-01', 42, 10.25, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1002, 'C-01', 43, 20.50, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1003, 'C-02', 42, 30.75, 'SHIPPED', TO_DATE('2026-01-02', 'YYYY-MM-DD'));

SELECT order_id, amount, status FROM ch8_query WHERE order_id = 1001;
```

1001, 10.25, PENDING이 조회됩니다.

<a id="query-rdb-filter-sort-limit"></a>

<a id="시간-경계와-같은-시각의-순서를-명시합니다"></a>

## 시간 조건과 정렬

```sql
SELECT order_id, amount FROM ch8_query
 WHERE ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND ordered <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
   AND status = 'PENDING'
 ORDER BY ordered DESC, order_id DESC
 LIMIT 1;
```

1002 한 행이 선택됩니다. ordered가 같아도 order_id로 순서를 고정했습니다.
LIMIT만 지정해 원하는 순서를 기대하지 마세요.
연속된 일별 집계는 시작 포함과 끝 제외 조건으로 경계의 중복을 피할 수 있습니다.
LOG 전용 DURATION이나 자동 _arrival_time은 TRANSACTION에 적용하지 않습니다.

<a id="query-rdb-join"></a>

<a id="기준-정보를-붙일-때-누락과-중복을-확인합니다"></a>

## 기준 정보 조인

```sql
SELECT o.order_id, p.name, o.amount
  FROM ch8_query o JOIN ch8_query_product p ON o.item_id = p.id
 WHERE o.customer = 'C-01'
 ORDER BY o.order_id;
```

결과는 (1001, Pump, 10.25), (1002, Valve, 20.50)입니다.
이 INNER JOIN에서는 기준 정보가 없는 주문이 빠집니다.
조인 상대에 같은 키가 여러 행이면 결과가 늘어나므로 키의 고유성도 확인해야 합니다.
다른 타입과의 조인은 [JOIN 실습](/kr/dbms/tables/transaction/join-relational-query/)에서 다룹니다.

<a id="query-rdb-aggregation"></a>

<a id="합계는-원본-건수와-함께-확인합니다"></a>

## 집계 조회

```sql
SELECT status, COUNT(*) AS cnt, SUM(amount) AS total_amount
  FROM ch8_query GROUP BY status ORDER BY status;
```

PENDING은 2건과 30.75, SHIPPED는 1건과 30.75입니다.
인덱스가 있다고 모든 집계가 자동으로 빨라지는 것은 아닙니다.
범위, 그룹 수, 반환량을 확인하고 반복 업무라면 별도 요약을 검토하세요.

<a id="query-rdb-json"></a>

<a id="json-값이-실제로-들어-있는지부터-확인합니다"></a>

## JSON 경로 조회

```sql
CREATE TRANSACTION TABLE ch8_query_json (id INTEGER PRIMARY KEY, state JSON);
INSERT INTO ch8_query_json VALUES (1, '{"status":"ALARM","score":90}');
INSERT INTO ch8_query_json VALUES (2, '{"status":"NORMAL","score":10}');
INSERT INTO ch8_query_json VALUES (3, '{"score":20}');

SELECT id, state->'$.status' AS status FROM ch8_query_json
 WHERE state->'$.status' = 'ALARM'
 ORDER BY id;
```

1번만 선택됩니다. 없는 경로와 조건값이 다른 행을 구분해서 표본을 준비하세요.
화살표 경로의 문자열 비교와 숫자 추출 함수의 비교를 혼동하지 마세요.
자주 쓰는 경로는 [JSON path 인덱스](/kr/dbms/tables/transaction/index-performance/#index-strategy-rdb-json-path)를
검토할 수 있습니다.

<a id="query-rdb-performance"></a>

<a id="실행-계획은-지원되는-조건-모양까지-확인합니다"></a>

## 인덱스와 실행 계획

```sql
CREATE INDEX ch8_query_status_time ON ch8_query(status, ordered);
EXPLAIN SELECT order_id FROM ch8_query
 WHERE status = 'PENDING'
   AND ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

조건을 복합 인덱스의 선두 컬럼에 맞춘 뒤, `EXPLAIN`에서 실제로 그 인덱스를 사용하는지 확인하세요.

```sql
DROP TABLE ch8_query_json;
DROP TABLE ch8_query_product;
DROP TABLE ch8_query;
```

결과가 다르면 집계나 JOIN부터 복잡하게 분석하기보다 원본 건수, WHERE 조건,
정렬 기준을 차례로 확인해 보세요.
