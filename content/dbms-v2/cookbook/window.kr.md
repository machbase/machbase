---
type: dbms-v2
toc: true
title: 설비 경보 전 1분의 평균 조회
weight: 90
description: 경보 직전 한 점보다 직전 1분의 평균과 표본 수가 궁금할 때 이벤트마다 시간창을 잡습니다.
nextstep: cookbook/horizon
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/window.sql)

```sql
SELECT e.ID AS event_id, COUNT(*) AS n, AVG(m.VALUE) AS mean_v
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m
ON e.NAME = m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW
WHERE e.ID = 2 ORDER BY e.ID;
```

## 결과 해석

| 이벤트 ID | 관측 수 | 평균 |
|---:|---:|---:|
| 2 | 7 | 약 129.143 |

시작과 끝을 포함하는 60초 창 안에 있는 관측의 합이 904입니다. 904 ÷ 7로 평균을 구합니다.
여기서는 이벤트 단위의 시간창 자체가 집계 범위입니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "window" >}}

## 내 데이터에 적용할 때

값이 NULL인 실측과 관측 자체가 없는 경우를 구별하려면 COUNT(*)와 COUNT(측정 열)를 함께 확인하세요.

[WINDOW JOIN](/kr/dbms-v2/query/joins/window/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
