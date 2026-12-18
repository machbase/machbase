---
type: dbms-v2
toc: true
title: 누락된 모터 측정값 보간
weight: 70
description: 21초의 값이 비어 있지만 18초에 324, 22초에 484가 있습니다. 두 관측의 변화가 구간 내에서 선형이라고 가정합니다.
nextstep: cookbook/splice
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/interpolation.sql)

```sql
SELECT e.ID AS event_id, m.VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME = m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.ID = 2;
```

## 결과 해석

| 기준 시각 | 앞 실측 | 뒤 실측 | 보간 결과 |
|---|---|---|---:|
| 21초 | 18초, 324 | 22초, 484 | 444 |

시간 비율은 (21−18) ÷ (22−18) = 0.75입니다. 324에 증가량 160의 75%를 더하면 444가 됩니다.
MAX GAP은 양쪽 관측 사이의 **4초 전체**를 검사합니다. 3초로 줄이면 결과는 NULL입니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "interpolate" >}}

## 내 데이터에 적용할 때

급격한 정지나 상태 변화가 있었다면 직선 보간이 적합한지 검토합니다. 보고서에는 추정값임을 표시하세요.

[INTERPOLATE JOIN](/kr/dbms-v2/query/joins/interpolate/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
