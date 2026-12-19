---
type: dbms
toc: true
title: "체결 데이터로 분봉과 VWAP 계산"
weight: 2
domain: "finance"
description: "체결과 직전 호가를 맞추고 분봉과 거래량 가중 평균 가격(VWAP)을 구합니다."
linkTitle: "금융·시장 데이터"
---

{{< dbms_since "v9.0.0" >}} Standard

가상 종목 DEMO_A의 3분간 체결 12건과 호가 11건을 사용합니다. 가격 단위는 미국 달러(USD)이고 수량은 주식 수입니다. 실시간 시세나 투자 판단 자료가 아닙니다.

[금융·시장 데이터 ZIP](/assets/examples/finance.zip) · [sample.csv](/assets/examples/finance/sample.csv) ·
[sample.json](/assets/examples/finance/sample.json) · [setup.sql](/assets/examples/finance/setup.sql)
· [analysis.sql](/assets/examples/finance/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

1분 간격에서 첫 체결을 선택하세요. 첫 분봉은 **100 · 104 · 98 · 102**, 거래량 6, 파란 점선 VWAP은 101입니다.
3분으로 바꾸면 거래량은 18, VWAP은 102.2222입니다. MA3는 선택한 체결까지 최대 3건의 단순 평균입니다. 18초의 두 체결은 같은 시각이므로 순번으로 구분하세요.

## 테이블과 데이터 준비 {#load}

`RT_TRADE`의 `NAME`은 `DEMO_A`, `TIME`은 관측 시각, `VALUE`는 체결가(USD)입니다.

생성할 테이블은 `RT_TRADE`, `RT_QUOTE`, `RT_TRADE_CHECK`입니다. `RT_TRADE_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/finance/setup.sql)을 한 번 실행하세요. 앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터
확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/finance/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_TRADE (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    QTY INTEGER,
    SEQ INTEGER
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/finance/verify.sql)의 `DEMO_A` 조회 결과는 **12건**입니다.
전체 체결의 VWAP(USD)이 **102.222222**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_TRADE);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:00:05 UTC와 같은 순간인 **09:00:05**로 보입니다.

## 1분 OHLC와 거래량 가중 평균 가격(VWAP) 계산 {#analyze}

[analysis.sql](/assets/examples/finance/analysis.sql)

```sql
SELECT BAR_TIME,
       MAX(CASE WHEN RN_OPEN = 1 THEN VALUE END) AS OPEN_PX,
       MAX(VALUE) AS HIGH_PX, MIN(VALUE) AS LOW_PX,
       MAX(CASE WHEN RN_CLOSE = 1 THEN VALUE END) AS CLOSE_PX,
       SUM(QTY) AS VOL,
       CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (
    SELECT BAR_TIME, VALUE, QTY,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME, SEQ) AS RN_OPEN,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME DESC, SEQ DESC) AS RN_CLOSE
    FROM (
        SELECT TIME, DATE_TRUNC('minute', TIME) AS BAR_TIME, VALUE, QTY, SEQ
        FROM RT_TRADE WHERE NAME = 'DEMO_A'
    )
)
GROUP BY BAR_TIME ORDER BY BAR_TIME;
```

| BAR_TIME | OPEN_PX | HIGH_PX | LOW_PX | CLOSE_PX | VOL | VWAP |
|---|---|---|---|---|---|---|
| 00:00:00 | 100 | 104 | 98 | 102 | 6 | 101 |
| 00:01:00 | 103 | 108 | 101 | 104 | 6 | 104.166667 |
| 00:02:00 | 104 | 104 | 99 | 103 | 6 | 101.5 |

OHLC는 시가, 고가, 저가, 종가를 뜻합니다. VWAP은 거래량을 가중치로 사용한 평균 가격입니다.
시각이 같으면 `SEQ`가 작은 체결이 먼저입니다. 분 단위로 나눈 뒤 양쪽 방향으로 순위를 매겨 첫 값과 끝 값을 구합니다.
첫 분봉의 시가·고가·저가·종가는 **100, 104, 98, 102**입니다. 거래량은 6이고 VWAP은 `(100×2 + 104×1 + 98×1 + 102×2) / 6 = 101`입니다.
다음 두 분의 VWAP은 각각 104.166667과 101.5입니다. 여러 종목을 조회할 때는 순위와 집계의 분할 키에 종목도 포함하세요.

## 직전 호가, 수익률과 변동성 {#detail}

[detail.sql](/assets/examples/finance/detail.sql)

```sql
SELECT t.SEQ, t.VALUE AS PRICE, q.SEQ AS QUOTE_SEQ,
       q.VALUE AS BID_PX, q.ASK_PX, q.ASK_PX - q.VALUE AS SPREAD
FROM RT_TRADE t ASOF JOIN RT_QUOTE q
ON t.NAME = q.NAME TOLERANCE 10s TIE LAST BY q.SEQ
WHERE t.NAME = 'DEMO_A' ORDER BY t.SEQ;

SELECT SEQ, VALUE, MA3,
       100.0 * (VALUE - PREV) / PREV AS RETURN_PCT, SIGMA3
FROM (
    SELECT SEQ, VALUE, LAG(VALUE) OVER (ORDER BY TIME, SEQ) AS PREV,
           AVG(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS MA3,
           STDDEV_POP(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS SIGMA3
    FROM RT_TRADE WHERE NAME = 'DEMO_A'
) ORDER BY SEQ;

SELECT CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (SELECT 100.0 AS VALUE, 0 AS QTY);
```

첫 쿼리의 1~5번 체결입니다.

| SEQ | PRICE | QUOTE_SEQ | BID_PX | ASK_PX | SPREAD |
|---|---|---|---|---|---|
| 1 | 100 | NULL | NULL | NULL | NULL |
| 2 | 104 | 3 | 102 | 103 | 1 |
| 3 | 98 | 3 | 102 | 103 | 1 |
| 4 | 102 | NULL | NULL | NULL | NULL |
| 5 | 103 | 4 | 102 | 104 | 2 |

1번 체결(5초)에는 6초 호가를 붙이지 않습니다. 2·3번 체결(18초)은 16초의 두 호가 중 마지막 순번 3을 선택합니다. 매수 102, 매도 103이므로 스프레드는 1입니다.
4번 체결에는 직전 호가가 10초 허용차를 벗어나 NULL이 나옵니다. 5번은 같은 시각의 호가와 일치합니다.
두 번째 쿼리는 직전 가격 대비 수익률(%), 최대 3건의 이동평균과 가격의 모표준편차를 계산합니다.
세 번째는 거래량이 0일 때 VWAP을 NULL로 남깁니다. [ASOF의 동률 처리](/kr/dbms/query/joins/asof/)를 참고하세요.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/finance/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
