---
type: dbms-v2
toc: true
title: 분당 평균 전력으로 누적 사용량 계산
weight: 130
description: 전력은 kW, 에너지는 kWh입니다. 1분 간격으로 측정한 평균 전력을 에너지로 변환한 다음 누적합니다.
nextstep: cookbook/energy-rollup
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "meter" "누적 지침을 표시하는 계량기입니다. 아래 예제는 이 지침이 아니라 1분 평균 전력을 에너지로 환산합니다." >}}

## 입력과 실행 조건

[전력 준비 SQL](/assets/dbms-v2/cookbook/energy-setup.sql)을 한 번 실행합니다.
`EDGE_POWER`에 10시부터 1분마다 LINE1의 평균 전력 10, 16, 12, 14 kW를 기록합니다.
표시 시각은 각 1분 구간이 시작하는 시각입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/energy-total.sql)

```sql
SELECT time, value,
       SUM(value) OVER (ORDER BY time ROWS BETWEEN
           UNBOUNDED PRECEDING AND CURRENT ROW) / 60.0 AS kwh
FROM EDGE_POWER WHERE name = 'LINE1'
ORDER BY time;
```

## 결과 해석

| 구간 시작 | 1분 평균 전력(kW) | 해당 구간까지 누적(kWh) |
|---|---:|---:|
| 10:00 | 10 | 0.1667 |
| 10:01 | 16 | 0.4333 |
| 10:02 | 12 | 0.6333 |
| 10:03 | 14 | 0.8667 |

10시 03분의 14 kW는 10시 04분 직전까지 1분의 평균 전력입니다.
마지막 누적량은 (10 + 16 + 12 + 14) ÷ 60 = 약 0.8667 kWh입니다.
이 예에서는 빠진 구간이 없고 각 행이 같은 길이의 구간을 나타냅니다.

## 내 데이터에 적용할 때

측정 간격이 다르면 각 값에 실제 구간 길이를 곱합니다. 이미 누적된 전력량계 지침은 합산하지 말고 검침 시점 간 차이와 계량기 교체 여부를 확인하세요.

[누적 합계](/kr/dbms-v2/query/rows/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [전력 테이블 정리](/assets/dbms-v2/cookbook/energy-cleanup.sql)
