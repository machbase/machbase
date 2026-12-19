---
type: dbms
toc: true
title: "서버 오류 직전 부하와 응답시간 조회"
weight: 3
domain: "it"
description: "응답 지연과 오류 직전의 서버 부하를 비교합니다."
linkTitle: "IT·인프라"
---

{{< dbms_since "v9.0.0" >}} Standard

API_01의 요청 8건과 별도 오류 로그 2건을 함께 봅니다. 행마다 요청 1건의 응답시간(ms), 상태 코드, 당시 CPU·메모리·디스크 사용률(%)과 수신량(MB)을 담았습니다.

[IT·인프라 ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [setup.sql](/assets/examples/it/setup.sql) ·
[analysis.sql](/assets/examples/it/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

전체 8초에서 CPU 기준을 85%로 두면 2건, 95%로 올리면 1건입니다. HTTP 500 이상은 그대로 2건이므로 오류율은 25%입니다.
4~7초 구간에서 4초의 610 ms와 7초의 48 ms를 비교하세요.

## 테이블과 데이터 준비 {#load}

`RT_HOST`의 `NAME`은 `API_01`, `TIME`은 관측 시각, `VALUE`는 CPU 사용률(%)입니다.

생성할 테이블은 `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK`입니다. `RT_HOST_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/it/setup.sql)을 한 번 실행하세요. 앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터
확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/it/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_HOST (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    MEM_PCT DOUBLE,
    DISK_PCT DOUBLE,
    RX_MB DOUBLE,
    LATENCY_MS DOUBLE,
    HTTP_CODE INTEGER
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/it/verify.sql)의 `API_01` 조회 결과는 **8건**입니다.
HTTP 500 이상 응답 비율(%)의 값이 **25**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_HOST);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:00:00 UTC와 같은 순간인 **09:00:00**로 보입니다.

## 오류 발생 직전의 부하 확인 {#analyze}

[analysis.sql](/assets/examples/it/analysis.sql)

```sql
SELECT e.MESSAGE, e.VALUE AS CODE, h.VALUE AS CPU_PCT,
       h.MEM_PCT, h.DISK_PCT, h.RX_MB, h.LATENCY_MS
FROM RT_ERROR e ASOF JOIN RT_HOST h
ON e.NAME = h.NAME TOLERANCE 1s
ORDER BY e.TIME;
```

| MESSAGE | CODE | CPU_PCT | MEM_PCT | DISK_PCT | RX_MB | LATENCY_MS |
|---|---|---|---|---|---|---|
| busy | 503 | 91 | 70 | 67 | 22 | 360 |
| timeout | 504 | 96 | 72 | 67 | 24 | 610 |

오류 로그에는 서버 이름, 기록 시각, 코드, 메시지가 있습니다. `ASOF JOIN`으로 같은 서버에서 오류가 발생하기 1초 전부터 발생 시점까지의 마지막 요청을 찾습니다.
3.5초의 503은 CPU 91%, 메모리 70%, 수신량 22 MB, 응답시간 **360 ms**에 대응합니다.
4.2초의 504는 각각 96%, 72%, 24 MB, **610 ms**입니다. 두 경우 모두 디스크 사용률은 67%입니다.
부하와 지연이 함께 나타난 구간입니다. 원인을 판단하려면 요청 ID와 서비스 로그를 추가로 확인하세요.

## 서버별 오류율과 응답시간 분포 {#detail}

[detail.sql](/assets/examples/it/detail.sql)

```sql
SELECT NAME, MAX(TIME) AS LAST_TS, LAST(TIME, VALUE) AS LAST_CPU,
       MAX(VALUE) AS MAX_CPU, COUNT(MEM_PCT) AS MEM_N, AVG(LATENCY_MS) AS MEAN_MS,
       MAX(LATENCY_MS) AS MAX_MS,
       100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS ERROR_PCT
FROM RT_HOST GROUP BY NAME ORDER BY NAME;

SELECT CASE WHEN LATENCY_MS < 100 THEN 1 WHEN LATENCY_MS < 500 THEN 2 ELSE 3 END AS BAND,
       COUNT(*) AS N FROM RT_HOST WHERE NAME = 'API_01'
GROUP BY BAND ORDER BY BAND;
```

| NAME | LAST_TS | LAST_CPU | MAX_CPU | MEM_N | MEAN_MS | MAX_MS | ERROR_PCT |
|---|---|---|---|---|---|---|---|
| API_01 | 00:00:07 | 35 | 96 | 8 | 167.875 | 610 | 25 |
| API_02 | 00:00:07 | 45 | 45 | 1 | 53.5 | 61 | 0 |

API_01의 마지막 CPU 사용률은 35%, 최대는 96%입니다. 평균 응답시간은 167.875 ms입니다.
100 ms 미만 5건, 100 ms 이상 500 ms 미만 2건, 500 ms 이상 1건입니다.
비교용 API_02는 요청 2건 중 메모리 값이 1개뿐입니다. `COUNT(MEM_PCT)`는 NULL을 건너뜁니다. 오류율의 분모에는 요청 수인 `COUNT(*)`를 씁니다.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/it/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
