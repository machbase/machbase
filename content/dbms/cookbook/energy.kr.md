---
type: dbms
toc: true
title: "전력량 계산과 계량기 초기화 탐지"
weight: 4
domain: "energy"
description: "전력량을 계산하고 누락 구간과 계량기 초기화를 구분합니다."
linkTitle: "에너지"
---

{{< dbms_since "v9.0.0" >}} Standard

7분 동안 1분 평균 전력(kW) 6건과 전압(V), 전류(A), 누적 계량값(kWh)을 받았습니다. 각 행은 표시된 시각부터 1분을 대표합니다. 비어 있는 분은 소비량을 알 수 없습니다.

[에너지 ZIP](/assets/examples/energy.zip) · [sample.csv](/assets/examples/energy/sample.csv) ·
[sample.json](/assets/examples/energy/sample.json) · [setup.sql](/assets/examples/energy/setup.sql) ·
[analysis.sql](/assets/examples/energy/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

집계 간격을 7분으로 바꿉니다. 01:00(UTC)은 행이 없고 01:01은 실제 0입니다. 관측한 6분의 합은 0.60 kWh이고 누락은 1분입니다.
01:02에서 최대 12 kW와 누적값 변화를 확인하세요.

## 테이블과 데이터 준비 {#load}

`RT_POWER`의 `NAME`은 `METER_01`, `TIME`은 관측 시각, `VALUE`는 1분 평균 전력(kW)입니다.

생성할 테이블은 `RT_POWER`, `RT_POWER_CHECK`입니다. `RT_POWER_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/energy/setup.sql)을 한 번 실행하세요. 앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터
확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/energy/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_POWER (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    VOLTS DOUBLE,
    AMPS DOUBLE,
    TOTAL_KWH DOUBLE
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/energy/verify.sql)의 `METER_01` 조회 결과는 **6건**입니다.
관측 전력량(kWh)의 값이 **0.6**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_POWER);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:57:00 UTC와 같은 순간인 **09:57:00**로 보입니다.

## 누락과 계량기 초기화 구분 {#analyze}

[analysis.sql](/assets/examples/energy/analysis.sql)

```sql
SELECT TIME, VALUE AS KW, VALUE / 60.0 AS KWH, TOTAL_KWH,
       (TO_TIMESTAMP(TIME) - TO_TIMESTAMP(PREV_TIME)) / 1000000000 AS GAP_S,
       CASE WHEN TOTAL_KWH < PREV_TOTAL THEN 1 ELSE 0 END AS RESET_FLAG
FROM (
    SELECT TIME, VALUE, TOTAL_KWH,
           LAG(TIME) OVER (ORDER BY TIME) AS PREV_TIME,
           LAG(TOTAL_KWH) OVER (ORDER BY TIME) AS PREV_TOTAL
    FROM RT_POWER WHERE NAME = 'METER_01'
)
ORDER BY TIME;
```

| TIME | KW | KWH | TOTAL_KWH | GAP_S | RESET_FLAG |
|---|---|---|---|---|---|
| 00:57:00 | 3 | 0.05 | 40.05 | NULL | 0 |
| 00:58:00 | 6 | 0.1 | 40.15 | 60 | 0 |
| 00:59:00 | 9 | 0.15 | 40.3 | 60 | 0 |
| 01:01:00 | 0 | 0 | 40.38 | 120 | 0 |
| 01:02:00 | 12 | 0.2 | 0.2 | 60 | 1 |
| 01:03:00 | 6 | 0.1 | 0.3 | 60 | 0 |

평균 전력 3 kW를 1분간 사용하면 `3 × 1/60 = 0.05 kWh`입니다. 00:59와 01:01 사이는 120초입니다. 9 kW가 2분 지속됐다고 가정하지 않습니다.
01:01의 **0 kW**는 평균 계산에 포함합니다. 01:02에는 `TOTAL_KWH`가 40.38에서 0.20으로 감소합니다.
이 예제에서는 계량기 초기화입니다. 실제 데이터에서는 교체나 역송 여부를 확인한 뒤 누적값 차이를 계산하세요.

## 시간대별·일별 전력량과 피크 시각 {#detail}

[detail.sql](/assets/examples/energy/detail.sql)

```sql
SELECT DATE_TRUNC('hour', TIME) AS HOUR_AT,
       SUM(VALUE) / 60.0 AS KWH, MAX(VALUE) AS PEAK_KW
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY HOUR_AT ORDER BY HOUR_AT;

SELECT DATE_TRUNC('day', TIME) AS DAY_AT, SUM(VALUE) / 60.0 AS KWH,
       COUNT(*) AS OBSERVED_MINUTES
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY DAY_AT ORDER BY DAY_AT;

SELECT TIME, VALUE FROM RT_POWER WHERE NAME = 'METER_01'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

| HOUR_AT | KWH | PEAK_KW |
|---|---|---|
| 00:00:00 | 0.3 | 9 |
| 01:00:00 | 0.3 | 12 |

UTC 기준 00시와 01시의 관측 전력량은 각각 0.30 kWh, 최대 전력은 각각 9와 12 kW입니다. 일 집계에서도 관측한 6분을 같이 표시합니다.
시간대에 따라 일 경계가 달라집니다. 그래프의 집계 구간은 첫 표본부터, SQL 시간 집계는 정시부터 시작합니다.

## 선택 실습 · 2분 ROLLUP {#rollup}

[rollup.sql](/assets/examples/energy/rollup.sql) · 기존에 같은 이름의 ROLLUP이 없는 실습 DB에서 한 번 실행합니다.
먼저 1분 단위로 만들어 2분 단위로 읽습니다.

```sql
CREATE ROLLUP RT_POWER_MIN ON RT_POWER(VALUE) INTERVAL 1 MIN;
ALTER ROLLUP RT_POWER_MIN FORCE;
SELECT NAME, ROLLUP('min', 2, TIME) AS BUCKET, COUNT(VALUE) AS N, AVG(VALUE) AS MEAN_KW
FROM RT_POWER GROUP BY NAME, BUCKET ORDER BY BUCKET;
```

UTC 00:56, 00:58, 01:00, 01:02의 건수는 1, 2, 1, 2입니다. 평균은 3, 7.5, 0, 9 kW입니다.
첫 구간은 수집 시작 전 1분을, 세 번째는 누락된 1분을 포함합니다. 확인 후 실습에서 만든 항목만 `DROP ROLLUP RT_POWER_MIN;`으로 정리하세요.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/energy/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
