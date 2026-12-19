---
type: dbms
toc: true
title: "LEAD로 차량 정차 시간과 평균 속도 계산"
weight: 5
domain: "mobility"
description: "GPS 경로에서 정차와 급제동이 발생한 지점을 찾습니다."
linkTitle: "자동차·물류"
---

{{< dbms_since "v9.0.0" >}} Standard

가상 배송 차량의 위치와 속도(km/h), 가속도(m/s²), 회전 각속도(°/s), 누적 거리(m)를 10초 간격으로 기록했습니다. 속도는 다음 기록 전까지 유지된다고 가정합니다.

[자동차·물류 ZIP](/assets/examples/mobility.zip) · [sample.csv](/assets/examples/mobility/sample.csv) ·
[sample.json](/assets/examples/mobility/sample.json) ·
[setup.sql](/assets/examples/mobility/setup.sql) · [analysis.sql](/assets/examples/mobility/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

재생한 뒤 40초로 옮겨 18 km/h와 −3.5 m/s²를 확인합니다. 50초와 60초에는 속도가 0이고 경로 위의 점도 같은 곳에 있습니다. 80초에 누적 거리는 550 m입니다.
재생 속도는 실제 운행보다 빠릅니다.

## 테이블과 데이터 준비 {#load}

`RT_TRIP`의 `NAME`은 `VAN_01`, `TIME`은 관측 시각, `VALUE`는 속도(km/h)입니다.

생성할 테이블은 `RT_TRIP`, `RT_TRIP_CHECK`입니다. `RT_TRIP_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/mobility/setup.sql)을 한 번 실행하세요.
앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터 확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/mobility/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_TRIP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    LAT DOUBLE,
    LON DOUBLE,
    ACCEL DOUBLE,
    YAW_RATE DOUBLE,
    ODO_M DOUBLE
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/mobility/verify.sql)의 `VAN_01` 조회 결과는 **9건**입니다. 운행 거리(m)의 값이 **550**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_TRIP);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:00:00 UTC와 같은 순간인 **09:00:00**로 보입니다.

## 정차 시간과 평균 속도 계산 {#analyze}

[analysis.sql](/assets/examples/mobility/analysis.sql)

```sql
SELECT SUM(DT) AS TOTAL_S,
       SUM(CASE WHEN VALUE = 0 THEN DT ELSE 0 END) AS STOP_S,
       SUM(CASE WHEN VALUE > 0 THEN DT ELSE 0 END) AS MOVE_S,
       MAX(ODO_M) - MIN(ODO_M) AS DIST_M,
       (MAX(ODO_M) - MIN(ODO_M)) * 3.6 / SUM(DT) AS AVG_KMH
FROM (
    SELECT VALUE, ODO_M,
           (TO_TIMESTAMP(T2) - TO_TIMESTAMP(TIME)) / 1000000000 AS DT
    FROM (
        SELECT TIME, VALUE, ODO_M, LEAD(TIME) OVER (ORDER BY TIME) AS T2
        FROM RT_TRIP WHERE NAME = 'VAN_01'
    )
);
```

| TOTAL_S | STOP_S | MOVE_S | DIST_M | AVG_KMH |
|---|---|---|---|---|
| 80 | 30 | 50 | 550 | 24.75 |

`LEAD`로 다음 시각을 구하고 현재 시각을 빼면 행마다 적용할 시간이 나옵니다. 9개 지점 사이에는 8개 구간이 있습니다.
정차 시간은 0~10초와 50~70초를 더한 **30초**입니다. 80초에 속도는 0이지만 다음 기록이 없어 시간을 더하지 않습니다.
총 80초 중 이동은 50초, 전체 평균 속도는 `550 m ÷ 80 s × 3.6 = 24.75 km/h`입니다. 누적계가 초기화되면 초기화 전후를 나눠 계산하세요.

## 급가속·급제동·급회전 위치 {#detail}

[detail.sql](/assets/examples/mobility/detail.sql)

```sql
SELECT TIME, LAT, LON, VALUE AS KMH,
       CASE WHEN ACCEL >= 3 THEN 1 ELSE 0 END AS FAST_START,
       CASE WHEN ACCEL <= -3 THEN 1 ELSE 0 END AS HARD_BRAKE,
       CASE WHEN ABS(YAW_RATE) >= 25 THEN 1 ELSE 0 END AS SHARP_TURN
FROM RT_TRIP WHERE NAME = 'VAN_01'
  AND (ABS(ACCEL) >= 3 OR ABS(YAW_RATE) >= 25) ORDER BY TIME;
```

| TIME | LAT | LON | KMH | FAST_START | HARD_BRAKE | SHARP_TURN |
|---|---|---|---|---|---|---|
| 00:00:10 | 37.5 | 127.01 | 36 | 1 | 0 | 0 |
| 00:00:30 | 37.50135 | 127.01113 | 54 | 0 | 0 | 1 |
| 00:00:40 | 37.5027 | 127.01113 | 18 | 0 | 1 | 0 |
| 00:01:10 | 37.50315 | 127.01113 | 36 | 1 | 0 | 1 |
| 00:01:20 | 37.50315 | 127.01226 | 0 | 0 | 1 | 0 |

급가속은 3 m/s² 이상(10·70초), 급제동은 −3 m/s² 이하(40·80초), 급회전은 회전 각속도의 절댓값 25 °/s 이상(30·70초)으로 정했습니다.
70초에는 두 조건이 동시에 맞습니다. 그래서 결과는 시각 5개와 표시 6개입니다. 기준은 실습용이며, 가속도는 센서 입력값입니다.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/mobility/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
