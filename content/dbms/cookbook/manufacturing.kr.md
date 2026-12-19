---
type: dbms
toc: true
title: "ASOF JOIN으로 펌프 정지 직전 상태 조회"
weight: 1
domain: "manufacturing"
description: "정지 직전의 진동과 전류를 확인합니다."
linkTitle: "제조·설비"
---

{{< dbms_since "v9.0.0" >}} Standard

진동 속도와 전류·온도는 1초 간격입니다. 정지 신호는 3.5초에 기록됩니다. 정지 이후의 측정값을 원인 조사에 섞지 않도록 관측 시각을 맞춥니다.

[제조·설비 ZIP](/assets/examples/manufacturing.zip) ·
[sample.csv](/assets/examples/manufacturing/sample.csv) ·
[sample.json](/assets/examples/manufacturing/sample.json) ·
[setup.sql](/assets/examples/manufacturing/setup.sql) ·
[analysis.sql](/assets/examples/manufacturing/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

3초 지점을 선택하세요. 직전 값은 2.3, 현재 값은 7.8 mm/s입니다. 4초 평균은 3.65이고 8초 평균은 3.25입니다. 평균만 표시하면 짧은 급등이 가려집니다.

{{< dbms-photo "assembly" "한 라인에서 여러 장비를 구분할 때 NAME에 고유한 장비 ID를 넣습니다." >}}

## 테이블과 데이터 준비 {#load}

`RT_PUMP`의 `NAME`은 `PUMP_07`, `TIME`은 관측 시각, `VALUE`는 진동 속도(mm/s)입니다.

생성할 테이블은 `RT_PUMP`, `RT_STOP`, `RT_PUMP_CHECK`입니다. `RT_PUMP_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/manufacturing/setup.sql)을 한 번 실행하세요.
앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터 확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/manufacturing/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    AMPS DOUBLE,
    TEMP_C DOUBLE
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/manufacturing/verify.sql)의 `PUMP_07` 조회 결과는 **8건**입니다.
최대 진동 속도(mm/s)의 값이 **7.8**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_PUMP);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:00:00 UTC와 같은 순간인 **09:00:00**로 보입니다.

## 정지 직전의 센서 상태 찾기 {#analyze}

[analysis.sql](/assets/examples/manufacturing/analysis.sql)

```sql
SELECT s.STATE, TO_TIMESTAMP(s.TIME) AS EVENT_NS,
       TO_TIMESTAMP(p.TIME) AS SAMPLE_NS, p.VALUE AS MM_S, p.AMPS, p.TEMP_C
FROM RT_STOP s ASOF JOIN RT_PUMP p
ON s.NAME = p.NAME TOLERANCE 1s
ORDER BY s.TIME;
```

| STATE | EVENT_NS | SAMPLE_NS | MM_S | AMPS | TEMP_C |
|---|---|---|---|---|---|
| STOP | 1767225603500000000 | 1767225603000000000 | 7.8 | 4.6 | 47 |
| RUN | 1767225607500000000 | 1767225607000000000 | 2.6 | 2.3 | 47.1 |

`RT_STOP`의 STOP은 시작 3.5초, RUN은 7.5초에 발생합니다. `ASOF JOIN`은 같은 펌프에서 이벤트 시각 이하의 가장 늦은 관측을 고릅니다.
1초 허용차 안에 있는 STOP 직전 행은 **3초, 7.8 mm/s, 4.6 A, 47 °C**입니다. 4초의 4.1은 정지 이후에 기록된 값입니다.
RUN에는 7초의 2.6이 연결됩니다. 허용차를 `100ms`로 줄이면 두 행 모두 오른쪽이 NULL입니다.

## 변화폭과 구간 평균 비교 {#detail}

[detail.sql](/assets/examples/manufacturing/detail.sql)

```sql
SELECT TIME, VALUE, VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM RT_PUMP WHERE NAME = 'PUMP_07'
) ORDER BY TIME;
SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM RT_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

| BUCKET | N | MEAN_V | PEAK |
|---|---|---|---|
| 00:00:00 | 4 | 3.65 | 7.8 |
| 00:00:04 | 4 | 2.85 | 4.1 |

직전 값이 없는 첫 행의 차이는 NULL입니다. 3초의 상승폭은 5.5, 4초의 하락폭은 3.7입니다.
4초 단위로 나누면 앞 구간은 평균 3.65와 최대 7.8, 뒤 구간은 평균 2.85와 최대 4.1입니다.
동일한 8점을 사용한 [기초 SQL 실습](/kr/dbms/getting-started/pump/)도 확인하세요.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/manufacturing/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
