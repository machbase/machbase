---
type: dbms
title: LOOKUP 센서 조회와 TAG·LOG 조인
weight: 50
toc: true
description: 서울의 활성 센서와 측정값 23.5를 연결하고 기준표에 없는 행이나 비활성 센서가 빠지는 이유를 확인합니다.
nextstep: tables/lookup/index-performance
aliases:
  - /dbms/lookup-table-usage/query-analysis/
  - /dbms-9.0/lookup-table-usage/query-analysis/
---

{{< dbms_since >}}

측정값은 두 건인데 운영 중인 센서 목록과 연결한 결과에는 한 건만 나옵니다.
`TEMP-02`도 값을 보냈지만 기준표에서 비활성 상태이므로 필터에서 제외됩니다.

| 센서 | 기준표의 위치·상태 | TAG 값 | 마지막 조인에 포함 |
|---|---|---:|---|
| `TEMP-01` | 서울 · `ACTIVE` | 23.5 | 예 |
| `TEMP-02` | 부산 · `INACTIVE` | 19.0 | 아니요 |

<a id="original-85-querying-data"></a>

## 예제 데이터 준비

다음 LOOKUP 테이블과 TAG 테이블을 준비합니다.

```sql
CREATE LOOKUP TABLE ch9_query_master (
    sensor_id VARCHAR(32) PRIMARY KEY,
    site      VARCHAR(32),
    unit      VARCHAR(16),
    status    VARCHAR(16)
);

INSERT INTO ch9_query_master VALUES ('TEMP-01', 'SEOUL', 'C', 'ACTIVE');
INSERT INTO ch9_query_master VALUES ('TEMP-02', 'BUSAN', 'C', 'INACTIVE');

CREATE TAG TABLE ch9_query_data (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch9_query_data VALUES ('TEMP-01', TO_DATE('2026-01-01 00:00:00'), 23.5);
INSERT INTO ch9_query_data VALUES ('TEMP-02', TO_DATE('2026-01-01 00:00:00'), 19.0);
```

<a id="query-lookup-primary-key"></a>

## PRIMARY KEY 조회

단건 조회는 `PRIMARY KEY` 조건을 사용합니다.

```sql
SELECT sensor_id, site, unit, status
FROM ch9_query_master
WHERE sensor_id = 'TEMP-01';
```

<a id="query-lookup-condition"></a>

## 일반 조건 조회

이번에는 이름을 지정하지 않고 설치 장소와 운영 상태로 찾습니다. 서울의 `TEMP-01` 한 건이 나옵니다.

```sql
SELECT sensor_id, site, unit
FROM ch9_query_master
WHERE site = 'SEOUL'
  AND status = 'ACTIVE';
```

자주 사용하는 일반 조건 컬럼에는 인덱스를 추가할 수 있습니다. 인덱스 설계와 생성 방법은
[인덱스](/kr/dbms/tables/lookup/index-performance/)를 참고하십시오.

<a id="query-lookup-join"></a>

<a id="taglog-테이블과-join"></a>

## TAG 및 LOG 테이블과 JOIN

LOOKUP 테이블은 TAG 또는 LOG 테이블의 원본 데이터에 설명 정보를 붙이는 용도로 자주 사용합니다.

```sql
SELECT d.name, m.site, m.unit, d.time, d.value
FROM ch9_query_data d
JOIN ch9_query_master m ON d.name = m.sensor_id
WHERE m.status = 'ACTIVE';
```

마지막 조인은 `TEMP-01`의 위치 `SEOUL`, 단위 `C`, 원본 시각과 값 23.5를 반환합니다.
[LOG와 LOOKUP 조인](/kr/dbms/tables/log/query-analysis/#original-85-simple-join)에서도 기준표에 없는 장치는 제외됩니다.
미등록 행을 남겨야 한다면 원본을 왼쪽에 두는 [LEFT JOIN 예제](/kr/dbms/tables/transaction/join-relational-query/#join-design-rdb)를 참고하세요.

기준표의 상태를 바꾸면 과거 측정값을 다시 조회할 때도 결과가 달라질 수 있습니다.
[임계값을 변경한 경우](/kr/dbms/tables/lookup/patterns-scenarios/#lookup-pattern-threshold)에도 같은 점을 확인할 수 있습니다.

<a id="query-lookup-analysis-pattern"></a>

## 분석 패턴

LOOKUP 테이블은 원본 데이터를 저장하기보다 분석 기준을 제공합니다. 다음과 같은 패턴에 적합합니다.

| 패턴 | 설명 |
|------|------|
| 코드 변환 | 상태 코드, 알람 코드, 장비 타입을 라벨로 변환 |
| 기준값 비교 | 센서값을 임계값 테이블과 JOIN해 초과 여부 판단 |
| 그룹 기준 제공 | 위치, 부서, 라인 등 집계 기준 제공 |
| 최신 설정 반영 | 운영 중 변경되는 설정값을 조회 시점에 반영 |

같은 방식으로 임계값 LOOKUP 테이블과 TAG 원본을 JOIN해 기준값 초과 여부를 판정할 수 있습니다.
시간 범위가 큰 TAG 또는 LOG 테이블은 JOIN 전에 시간 조건으로 조회 범위를 제한합니다.

```sql
DROP TABLE ch9_query_data CASCADE;
DROP TABLE ch9_query_master;
```

<a id="query-lookup-performance"></a>

## 조회 성능 기준

- 단건 조회와 JOIN 기준 컬럼은 `PRIMARY KEY` 또는 인덱스 컬럼을 사용합니다.
- 조건에 자주 쓰는 일반 컬럼은 별도 인덱스를 검토합니다.
- 대량 원본 데이터와 JOIN할 때는 원본 테이블의 시간 범위를 먼저 좁힙니다.
- LOOKUP 테이블에는 기준 정보를 저장하고, 장기 원본 데이터는 TAG 또는 LOG 테이블에 저장합니다.
