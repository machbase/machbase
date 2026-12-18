---
type: dbms-v2
toc: true
title: 정지 경보 직전의 모터 상태 확인
weight: 50
description: 정지 경보가 21초에 발생했습니다. 22초의 관측은 더 가까워도 경보 이후의 값입니다. 과거 상태를 찾기 위해 ASOF를 사용합니다.
nextstep: cookbook/nearest
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/before-stop.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## 결과 해석

| 이벤트 | 선택한 모터 행 | 실측 시각 | 값 |
|---:|---:|---:|---:|
| 2 | 107 | 18초 | 324 |

측정 시각이 21초 이하인 관측 중 가장 최근 값은 18초에 측정했습니다. 시간차 3초가 허용차 5초 이내이므로 324가 반환됩니다. 시간차가 허용 범위 밖이면 오른쪽 값은 NULL입니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "asof" >}}

## 내 데이터에 적용할 때

사건과 같은 시각의 실측을 제외해야 한다면 LT를 선택하세요. 위 실습에서 이벤트를 10초로 바꾸면 두 방식의 차이를 볼 수 있습니다.

[ASOF JOIN](/kr/dbms-v2/query/joins/asof/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
