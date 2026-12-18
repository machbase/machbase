---
type: dbms-v2
toc: true
title: 생산 라인의 온도 변화량 계산
weight: 20
description: 현재 온도만으로는 갑작스러운 변화를 구별하기 어렵습니다. 모터별로 직전 측정값을 빼서 변화량을 구합니다.
nextstep: cookbook/spike
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[모터 준비 SQL](/assets/dbms-v2/cookbook/motors-setup.sql)을 빈 실습 DB에서 한 번 실행하세요.
`EDGE_MOTOR`에 M1의 온도 세 건(25, 27, 36°C)과 M2 두 건(80, 85°C)을 넣습니다.
같은 테이블을 쓰는 다른 사례로 넘어갈 때는 다시 넣지 않습니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/temperature-delta.sql)

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM EDGE_MOTOR ORDER BY name, time;
```

## 결과 해석

| 모터 | 측정 시각 | 온도 | 변화량 |
|---|---|---:|---:|
| M1 | 10:00:00 | 25 | NULL |
| M1 | 10:00:10 | 27 | +2 |
| M1 | 10:00:20 | 36 | +9 |
| M2 | 10:00:04 | 80 | NULL |
| M2 | 10:00:14 | 85 | +5 |

M1의 27°C에서 빼야 하는 값은 M1의 25°C입니다. 모터별로 나누지 않으면 4초에 기록된 다른 모터의 80°C가 직전 값으로 섞입니다.

## 내 데이터에 적용할 때

각 모터의 첫 번째 행은 직전 값이 없어 NULL입니다. 조회 구간 직전 관측까지 필요하면 내부 조회 범위를 넓히고 바깥에서 표시 기간을 제한합니다.

[LAG 결과를 산술식에 사용하기](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [모터 테이블 정리](/assets/dbms-v2/cookbook/motors-cleanup.sql)
