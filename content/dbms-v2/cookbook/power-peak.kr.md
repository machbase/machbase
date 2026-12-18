---
type: dbms-v2
toc: true
title: 최대 전력이 발생한 시각 찾기
weight: 120
description: 설비의 피크 부하와 그 시각을 같은 결과에서 찾습니다. 각 측정값은 해당 시각부터 한 분간의 평균 전력입니다.
nextstep: cookbook/energy-total
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "wind" "발전 설비별 출력 피크도 같은 방법으로 찾을 수 있습니다. 예제는 한 회선의 평균 전력을 사용합니다." >}}

## 입력과 실행 조건

[전력 준비 SQL](/assets/dbms-v2/cookbook/energy-setup.sql)을 한 번 실행합니다.
`EDGE_POWER`에 10시부터 1분마다 LINE1의 평균 전력 10, 16, 12, 14 kW를 기록합니다.
표시 시각은 각 1분 구간이 시작하는 시각입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/power-peak.sql)

```sql
SELECT name, ARG_MAX(time, value) AS peak_time, MAX(value) AS peak_kw
FROM EDGE_POWER WHERE name = 'LINE1'
GROUP BY name;
```

## 결과 해석

| 회선 | 최대 전력 구간 시작 | 평균 전력 |
|---|---|---:|
| LINE1 | 10:01 | 16 kW |

`MAX(value)`는 값 16을 반환합니다. `ARG_MAX(time, value)`는 같은 행의 시각을 반환합니다.
구간별 평균 중 최댓값이므로 1분 이내의 순간 최대 전력과는 다를 수 있습니다.

## 내 데이터에 적용할 때

최댓값이 여러 번 나왔다면 어느 시각을 업무상 대표로 쓸지 결정합니다. 여러 후보가 모두 필요하면 최대값에 일치하는 원본을 다시 찾습니다.

[ARG_MAX](/kr/dbms-v2/sql/functions/arg-max/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [전력 테이블 정리](/assets/dbms-v2/cookbook/energy-cleanup.sql)
