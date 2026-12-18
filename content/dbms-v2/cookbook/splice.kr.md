---
type: dbms-v2
toc: true
title: 서로 다른 시계열의 상태 변화 통합
weight: 80
description: 이벤트가 드물게 발생하고 모터는 더 자주 측정됩니다. 두 입력 중 하나라도 달라질 때의 상태를 이어서 봅니다.
nextstep: cookbook/window
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/splice.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m
ON e.NAME = m.NAME
WHERE e.ID = 2 ORDER BY m.ID;
```

## 결과 해석

SQL은 ID와 측정값을 출력합니다. 첫 열은 두 ID의 원본 기록을 대조해 추가한 설명입니다.

| 두 기록 중 나중 시각 | 이벤트 ID | 모터 ID | 측정값 |
|---|---:|---:|---:|
| 21초 | 2 | 107 | 324 |
| 22초 | 2 | 108 | 484 |
| 24초 | 2 | 109 | 576 |
| 28초 | 2 | 110 | 784 |

21초에는 18초의 값이 이어집니다. 이후 모터값만 바뀌므로 같은 이벤트 ID가 네 번 표시됩니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "splice" >}}

## 내 데이터에 적용할 때

결과 4행을 이벤트 4건으로 집계하지 마세요. 이벤트 수는 원본에서 세고, 조인 결과에서는 상태가 유지되는 구간을 찾습니다.

[SPLICE JOIN](/kr/dbms-v2/query/joins/splice/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
