---
type: dbms-v2
toc: true
title: 두 관측의 이동 평균으로 표시값 완화
weight: 40
description: 모터 M1에서 온도 한 건이 급변할 때 최근 두 측정값의 평균도 옆에 표시합니다.
nextstep: cookbook/before-stop
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[모터 준비 SQL](/assets/dbms-v2/cookbook/motors-setup.sql)을 빈 실습 DB에서 한 번 실행하세요.
`EDGE_MOTOR`에 M1의 온도 세 건(25, 27, 36°C)과 M2 두 건(80, 85°C)을 넣습니다.
같은 테이블을 쓰는 다른 사례로 넘어갈 때는 다시 넣지 않습니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/averages.sql)

```sql
SELECT name, time, value,
       AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM EDGE_MOTOR
WHERE name = 'M1' ORDER BY time;
```

## 결과 해석

| 시각 | 실측 | 평균에 포함한 값 | 이동 평균 |
|---|---:|---|---:|
| 10:00:00 | 25 | 25 | 25 |
| 10:00:10 | 27 | 25, 27 | 26 |
| 10:00:20 | 36 | 27, 36 | 31.5 |

첫 관측에는 과거 행이 없어서 한 건만 사용합니다. 세 번째 행에서는 첫 관측 25가 계산 범위에서 빠집니다.

## 내 데이터에 적용할 때

이동 평균은 순간 상승폭을 줄여 보일 수 있습니다. 경보 분석에서는 원본과 함께 보고, 일정 시간 범위의 관측이 필요하면 WINDOW JOIN을 검토하세요.

[ROWS 프레임 조절](/kr/dbms-v2/query/rows/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [모터 테이블 정리](/assets/dbms-v2/cookbook/motors-cleanup.sql)
