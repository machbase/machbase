---
type: dbms-v2
toc: true
title: 반복 조회할 전력 통계를 ROLLUP으로 관리
weight: 140
description: 1분 단위로 관측하는 전력을 관제 화면에서 2분 간격으로 계속 조회하는 경우입니다. 원본을 유지하고 구간 통계를 활용합니다.
nextstep: cookbook/building
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rollup" >}}

위 그림은 표본 수가 다른 구간의 예입니다. 아래에서는 각 구간에 두 건씩 넣어 기준부터 확인합니다.

## 입력과 실행 조건

[전력 준비 SQL](/assets/dbms-v2/cookbook/energy-setup.sql)을 한 번 실행합니다.
`EDGE_POWER`에 10시부터 1분마다 LINE1의 평균 전력 10, 16, 12, 14 kW를 기록합니다.
표시 시각은 각 1분 구간이 시작하는 시각입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/energy-rollup.sql)

```sql
CREATE ROLLUP EDGE_RU ON EDGE_POWER(value) INTERVAL 1 MIN;
ALTER ROLLUP EDGE_RU FORCE;
SELECT name, ROLLUP('min', 2, time) AS bucket, COUNT(value) AS n,
       AVG(value) AS mean_kw
FROM EDGE_POWER
GROUP BY name, bucket
ORDER BY name, bucket;
```

## 결과 해석

| 구간 시작 | 유효 전력값 수 | 평균(kW) |
|---|---:|---:|
| 10:00 | 2 | 13 |
| 10:02 | 2 | 13 |

`COUNT(value)`는 NULL을 제외합니다. 이 실습에서는 네 건 모두 전력값이 있습니다.
10시와 10시 1분의 10, 16은 평균 13입니다. 다음 두 값 12, 14의 평균도 13입니다.
평균은 같지만 피크는 다르므로 피크를 보려면 최댓값 통계나 원본을 함께 확인합니다.

## 내 데이터에 적용할 때

결과가 아직 없으면 집계 진행 상태부터 확인하세요. 생성한 [`EDGE_RU`를 먼저 삭제](/assets/dbms-v2/cookbook/rollup-cleanup.sql)한 후 원본 `EDGE_POWER`를 정리합니다.

[ROLLUP 조회](/kr/dbms-v2/tables/rollup/query-syntax-rollup/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [전력 테이블 정리](/assets/dbms-v2/cookbook/energy-cleanup.sql)
