---
type: dbms-v2
toc: true
title: 변화폭이 큰 센서만 찾기
weight: 30
description: 온도가 한 번에 5°C 이상 오르거나 떨어진 구간을 점검 후보로 고릅니다. 예시용 기준이며 실제 경보 기준은 장비마다 다릅니다.
nextstep: cookbook/averages
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "foundry" "생산 단계마다 온도 변화의 의미가 다릅니다. 먼저 변화폭을 찾고 설비 상태와 대조하세요." >}}

## 입력과 실행 조건

[모터 준비 SQL](/assets/dbms-v2/cookbook/motors-setup.sql)을 빈 실습 DB에서 한 번 실행하세요.
`EDGE_MOTOR`에 M1의 온도 세 건(25, 27, 36°C)과 M2 두 건(80, 85°C)을 넣습니다.
같은 테이블을 쓰는 다른 사례로 넘어갈 때는 다시 넣지 않습니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/spike.sql)

```sql
SELECT name, time, delta
FROM (
    SELECT name, time,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM EDGE_MOTOR
) D
WHERE ABS(delta) >= 5
ORDER BY time;
```

## 결과 해석

| 모터 | 시각 | 변화량 |
|---|---|---:|
| M2 | 10:00:14 | 5 |
| M1 | 10:00:20 | 9 |

`ABS`를 사용하므로 같은 폭의 하강도 선택합니다. `>=`는 경계값 5도 포함합니다.
내부 SELECT의 각 모터별 첫 행은 NULL이므로 조건을 만족하지 않습니다.

## 내 데이터에 적용할 때

기준을 바꾸기 전 누락된 시간과 센서의 측정 간격을 확인하세요. 열 초간 변화와 한 시간 동안의 변화를 같은 기준으로 비교하면 오판할 수 있습니다.

[ABS와 변화량](/kr/dbms-v2/sql/functions/abs/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [모터 테이블 정리](/assets/dbms-v2/cookbook/motors-cleanup.sql)
