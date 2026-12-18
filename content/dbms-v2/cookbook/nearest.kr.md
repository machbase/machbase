---
type: dbms-v2
toc: true
title: 시각이 가장 가까운 센서 관측 선택
weight: 60
description: 두 수집기의 기록 시각이 조금 어긋났습니다. 사건 앞뒤와 관계없이 가장 가까운 실제 관측을 선택해 센서 상태를 대조합니다.
nextstep: cookbook/interpolation
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/nearest.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## 결과 해석

| 이벤트 시각 | 앞 관측 | 뒤 관측 | 선택한 행과 값 |
|---|---|---|---|
| 21초 | 18초, 3초 전 | 22초, 1초 후 | ID 108, 값 484 |

시각이 정확히 일치하지 않아도 앞뒤 5초의 허용 범위 안에 후보가 있으면 가장 가까운 실측값 하나를 가져옵니다.
후보가 없으면 오른쪽 관측값은 NULL입니다. 두 값 사이를 보간하지 않습니다.

{{< v2-lab "join" "같은 이벤트에서 JOIN 바꿔 보기" "nearest" >}}

## 내 데이터에 적용할 때

사고 원인 분석에서 미래 값이 섞이면 안 되는 경우 [직전 상태](/kr/dbms-v2/cookbook/before-stop/)를 사용합니다.

[NEAREST JOIN](/kr/dbms-v2/query/joins/nearest/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
