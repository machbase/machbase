---
type: dbms-v2
toc: true
title: 모터별 최신 온도 한 건씩 조회
weight: 10
description: 두 모터의 마지막 측정 시각이 서로 다릅니다. 공통의 마지막 시각으로 필터링하면 한 모터가 표시되지 않습니다.
nextstep: cookbook/temperature-delta
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[모터 준비 SQL](/assets/dbms-v2/cookbook/motors-setup.sql)을 빈 실습 DB에서 한 번 실행하세요.
`EDGE_MOTOR`에 M1의 온도 세 건(25, 27, 36°C)과 M2 두 건(80, 85°C)을 넣습니다.
같은 테이블을 쓰는 다른 사례로 넘어갈 때는 다시 넣지 않습니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/latest.sql)

```sql
SELECT name, time, value
FROM EDGE_MOTOR
LATEST ON time PARTITION BY name
ORDER BY name;
```

## 결과 해석

| 모터 | 마지막 측정 | 온도 |
|---|---|---:|
| M1 | 10:00:20 | 36 |
| M2 | 10:00:14 | 85 |

표시 시각이 다른 것은 정상입니다. M2의 마지막 값 85를 10시 00분 20초의 실측으로 해석하지 마세요.
대시보드에는 측정 시각을 온도와 함께 표시해 오래된 상태를 구분합니다.

## 내 데이터에 적용할 때

동일한 시각에 두 행이 남아 있다면 먼저 [동률 처리](/kr/dbms-v2/troubleshooting/tie-conflict/) 기준을 정하세요.

[LATEST ON](/kr/dbms-v2/query/latest/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [모터 테이블 정리](/assets/dbms-v2/cookbook/motors-cleanup.sql)
