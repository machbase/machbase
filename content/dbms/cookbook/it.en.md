---
type: dbms
toc: true
title: "Server load and latency before an error"
weight: 3
domain: "it"
description: "Compare request latency with server load before an error."
linkTitle: "IT infrastructure"
---

{{< dbms_since "v9.0.0" >}} Standard

Inspect eight requests on API_01 and two separate error events.
Each row is one request with its latency (ms), HTTP status, CPU, memory and disk use (%) and received
data (MB).

[IT infrastructure ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [setup.sql](/assets/examples/it/setup.sql) ·
[analysis.sql](/assets/examples/it/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

With all eight seconds visible, the CPU threshold selects two requests at 85% and one at 95%.
Two HTTP responses are still 500 or higher, leaving the error rate at 25%.
Select seconds 4–7 and compare 610 ms at second 4 with 48 ms at second 7.

## Prepare the tables and data {#load}

In `RT_HOST`, `NAME` identifies `API_01`, `TIME` is the observation time and `VALUE` is cpu use (%).

The script creates `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK`. Only the Neo automation exercise uses
`RT_HOST_CHECK`.

Run [setup.sql](/assets/examples/it/setup.sql) once in an **empty practice database** from the
[quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/it/schema.sql) · Main table excerpt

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

### Verify the result {#verify}

Run [verify.sql](/assets/examples/it/verify.sql) for `API_01`. Expect **8 rows**.
Check that **25** is the result for HTTP responses with status ≥ 500 (%).

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_HOST);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:00:00**, the same instant as 00:00:00 UTC.

## Find load just before each error {#analyze}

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

The log holds server, event time, code and message. `ASOF JOIN` takes the latest request on the same
server in the second up to and including each event.
The 503 at 3.5 s matches 91% CPU, 70% memory, 22 MB received and **360 ms** latency.
The 504 at 4.2 s matches 96%, 72%, 24 MB and **610 ms**. Disk use stays at 67% in both rows.
These observations locate concurrent load and delay. Check request IDs and service logs before
attributing a cause.

## Error rates and latency bands {#detail}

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

The latest CPU value for API_01 is 35%, the maximum is 96% and average latency is 167.875 ms.
Five requests took under 100 ms, two took 100 to under 500 ms and one took at least 500 ms.
The comparison server API_02 has two requests and only one valid memory value.
`COUNT(MEM_PCT)` skips NULL. Use `COUNT(*)` as the denominator for the request error rate.

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/it/#dashboard) · [More SQL exercises](/dbms/cookbook/)
