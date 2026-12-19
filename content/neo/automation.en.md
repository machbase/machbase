---
title: "Schedule and record periodic checks"
linkTitle: "Automation"
weight: 90
toc: true
---

Choose a metric such as VWAP, energy use or peak torque. Run the check once and verify the recorded
result before setting a schedule.

{{< sector-links "timer" >}}

## Worked example · Pump vibration {#pump}

Record each **check time and result** without changing the [source readings](/neo/storage/). This exercise uses a separate LOG table.

## Run once first {#once}

1. In the SQL tab of a test database, create the table once. Use a fresh database if the name is taken.

```sql
CREATE LOG TABLE EDGE_CHECK (RUN_AT DATETIME, SAMPLES LONG, PEAK DOUBLE);
```

2. Run [pump-summary.tql](/assets/industrial/pump-summary.tql) in **TQL** and save it in the top-level folder.

```js
SQL("SELECT COUNT(*), MAX(VALUE) FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
SQL("INSERT INTO EDGE_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

3. In SQL, check for one row with `SAMPLES=8` and `PEAK=7.8`. `RUN_AT` records when the check ran. The original table keeps the measurement times.

```sql
SELECT RUN_AT, SAMPLES, PEAK FROM EDGE_CHECK
ORDER BY RUN_AT DESC LIMIT 3;
```

## Schedule and stop {#timer}

- In [Timer](/neo/timer/), select **+**. Set the ID to `pump_check`, schedule to `@every 1m` and file to `pump-summary.tql`.
- Leave auto start off. Start the timer when needed. After two intervals, compare the run times with the same query.
- **Stop** the timer when done. Remove only the practice timer if you no longer need it. Stopping leaves the recorded rows intact.

Each run aggregates all rows for `PUMP_07`. The peak stays the same while the same eight rows are read.
In production, choose a time window and retention period and [check operations](/neo/operations/).
