---
type: dbms
toc: true
title: "Minute bars and VWAP from trades"
weight: 2
domain: "finance"
description: "Match trades to quotes and calculate bars and VWAP."
linkTitle: "Financial markets"
---

{{< dbms_since "v9.0.0" >}} Standard

Use 12 trades and 11 quotes for the fictional symbol DEMO_A over three minutes.
Prices are USD and quantities are shares. These simulated ticks are for learning.

[Financial markets ZIP](/assets/examples/finance.zip) ·
[sample.csv](/assets/examples/finance/sample.csv) ·
[sample.json](/assets/examples/finance/sample.json) · [setup.sql](/assets/examples/finance/setup.sql)
· [analysis.sql](/assets/examples/finance/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Set one minute and select the first trade. The first candle is **100 · 104 · 98 · 102**, volume 6 and
VWAP 101 (blue dashed line).
At three minutes volume is 18 and VWAP is 102.2222. MA3 averages up to three trades ending at the
selected trade. Use the sequence number to distinguish the two prints at second 18.

## Prepare the tables and data {#load}

In `RT_TRADE`, `NAME` identifies `DEMO_A`, `TIME` is the observation time and `VALUE` is trade price (USD).

The script creates `RT_TRADE`, `RT_QUOTE`, `RT_TRADE_CHECK`. Only the Neo automation exercise uses
`RT_TRADE_CHECK`.

Run [setup.sql](/assets/examples/finance/setup.sql) once in an **empty practice database** from the
[quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/finance/schema.sql) · Main table excerpt

```sql
CREATE TAG TABLE RT_TRADE (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    QTY INTEGER,
    SEQ INTEGER
);
```

### Verify the result {#verify}

Run [verify.sql](/assets/examples/finance/verify.sql) for `DEMO_A`. Expect **12 rows**.
Check that **102.222222** is the result for VWAP of all trades (USD).

```sql
SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_TRADE);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:00:05**, the same instant as 00:00:05 UTC.

## Calculate one-minute OHLC and volume-weighted average price (VWAP) {#analyze}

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

OHLC gives the open, high, low and close. VWAP weights each price by the quantity traded.
At equal timestamps the smaller `SEQ` trades first. Rank trades in both directions within each minute
to obtain open and close.
The first OHLC is **100, 104, 98, 102**. Volume is 6 and VWAP is `(100×2 + 104×1 + 98×1 + 102×2) / 6 = 101`.
The next two VWAPs are 104.166667 and 101.5. Include the symbol in the ranking and grouping keys for
multiple symbols.

## Prior quotes, returns and volatility {#detail}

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

Trades 1–5 from the first query are shown below.

| SEQ | PRICE | QUOTE_SEQ | BID_PX | ASK_PX | SPREAD |
|---|---|---|---|---|---|
| 1 | 100 | NULL | NULL | NULL | NULL |
| 2 | 104 | 3 | 102 | 103 | 1 |
| 3 | 98 | 3 | 102 | 103 | 1 |
| 4 | 102 | NULL | NULL | NULL | NULL |
| 5 | 103 | 4 | 102 | 104 | 2 |

Trade 1 at second 5 cannot use the quote at second 6. Trades 2 and 3 at second 18 choose quote 3, the
last of the two at second 16. Bid 102 and ask 103 give a spread of 1.
Trade 4 has no quote within 10 s, so the quote fields are NULL. Trade 5 has an exact match.
The second query computes tick returns in percent, a three-trade moving average and the population
standard deviation of those prices.
The last query guards against zero volume by returning NULL for VWAP.
See [ASOF ties](/dbms/query/joins/asof/).

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/finance/#dashboard) · [More SQL exercises](/dbms/cookbook/)
