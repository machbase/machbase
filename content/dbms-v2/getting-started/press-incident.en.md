---
type: dbms-v2
toc: true
title: Tutorial · From a stop alarm to maintenance records
weight: 3
description: Start at the stop time and check the motor temperature and vibration, equipment register, previous jobs, and inspection documents for the same machine.
nextstep: cookbook
---

{{< dbms_since "v9.0.0" >}} Standard Edition

The motor on `PRESS-07` stopped at 10:00 a.m. on March 1, 2026. The control screen showed **72°C** when the alarm sounded, yet a later report put the temperature just before the stop at **79°C**. Find out how the two values can differ even though nobody edited the records.

{{< v2-lab "press" "Keep the alarm time fixed and change the arrival cutoff" >}}

Select two seconds after the stop and then three seconds after it. The horizontal axis shows time relative to the stop. Circles mark measurements, squares mark receipt by the on-site app, and dashed lines mark readings still in transit. The readings arrive in a different order from when they were taken.

## 1. Prepare the records for one machine {#prepare}

Stay on the same connection and keep the same time zone. Of the three files below, **run only the first one now**. Choose another practice database if any of the table names below are already in use. For `machsql` instructions, see [Connect and run SQL](/dbms-v2/getting-started/quick-start/).

| Step | SQL file | What to check |
|---|---|---|
| Set up | [press-setup.sql](/assets/dbms-v2/en/start/press-setup.sql) | Create five tables and insert ten rows. Run once. |
| Query | [press-inspect.sql](/assets/dbms-v2/en/start/press-inspect.sql) | The same SQL as steps 2–5. Run it again without reinserting data. |
| Clean up | [press-finish.sql](/assets/dbms-v2/en/start/press-finish.sql) | Run only after completing the exercise. |

| Table | Contents in this exercise | Why use this table type? |
|---|---|---|
| `ED9_EVENT` · LOG | One stop event, ID 701 | Append a row for each alarm. |
| `ED9_READING` · TAG | Three readings with temperature and three-axis vibration | Keep both measurement and receipt times for each machine. |
| `ED9_MACHINE` · LOOKUP | Model and location of PRESS-07 | Look up current information by equipment code. |
| `ED9_WORK` · TRANSACTION | Two jobs involving parts | Track and update a job’s status by job ID. |
| `ED9_NOTES` · TRANSACTION | Three maintenance documents for two models | Store the model, document revision, and search vector in one row. |

<details>
<summary>View the table definitions</summary>

The setup script includes these definitions. Skip this block if you already ran the script.

```sql
CREATE LOOKUP TABLE ED9_MACHINE (
    code VARCHAR(24) PRIMARY KEY, model VARCHAR(16), cell VARCHAR(16)
);
CREATE LOG TABLE ED9_EVENT (
    event_id INTEGER, code VARCHAR(24), occurred_at DATETIME, kind VARCHAR(16)
);
CREATE TAG TABLE ED9_READING (
    name VARCHAR(24) PRIMARY KEY, ts DATETIME BASETIME,
    temp DOUBLE SUMMARIZED, received_at DATETIME, vib DOUBLE[3]
);
CREATE TRANSACTION TABLE ED9_WORK (
    job_id INTEGER PRIMARY KEY, code VARCHAR(24), closed_at DATETIME, part VARCHAR(32)
);
CREATE TRANSACTION TABLE ED9_NOTES (
    doc_id INTEGER PRIMARY KEY, model VARCHAR(16), revision INTEGER, body TEXT,
    embedding VECTOR(3) PROPERTY(EMBEDDING_SPACE='press-demo')
);
```

</details>

### Compare the three readings {#compare-the-three-readings}

| Row | Measured at `ts` | Received at `received_at` | Temperature | Vibration velocity, X, Y, Z (mm/s) |
|---|---|---|---:|---|
| A | 09:59:55 | 09:59:56 | 72°C | `[1.2, 1.8, 0.7]` |
| B | 09:59:59 | 10:00:03 | 79°C | `[1.3, 2.9, 0.8]` |
| C | 10:00:01 | 10:00:02 | 82°C | `[1.4, 3.2, 0.8]` |

`received_at` is the **time the on-site application received the reading**. This exercise uses fixed timestamps for receipt, independent of when you run the SQL or the database’s `_ARRIVAL_TIME`. Assume the display updates as soon as the app receives a reading.

## 2. Reconstruct the screen at the time of the stop {#visible}

First, keep only readings received by the time of the stop. Use [ASOF JOIN](/dbms-v2/query/joins/asof/) to pick the most recent one measured at or before the stop, within the preceding five minutes.

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN (
    SELECT * FROM ED9_READING
    WHERE received_at <= TO_DATE('2026-03-01 10:00:00')
) r TIMESTAMP(ts)
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| Alarm | Measured at | Received at | Temperature | Y axis |
|---:|---|---|---:|---:|
| 701 | 09:59:55 | 09:59:56 | 72°C | 1.8 mm/s |

- `TIMESTAMP(occurred_at)` sets the alarm’s occurrence time as the time column for the LOG input.
- Put the receipt cutoff **inside the right-hand subquery**. A filter after the join can discard a late reading, but the join will not go back and pick A.
- `vib[1]` reads the second of the three axes. Put the index directly after the array name. See [Array subscripts](/dbms-v2/sql/types/array/) for how to handle duplicate column names.

## 3. Include late readings {#history}

Remove the cutoff on receipt time to consider all three rows. The TAG table already defines `ts` as its time axis.

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN ED9_READING r
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| Alarm | Measured at | Received at | Temperature | Y axis |
|---:|---|---|---:|---:|
| 701 | 09:59:59 | 10:00:03 | 79°C | 2.9 mm/s |

B was measured a second before the alarm. C arrived before B, but the measurement was taken after the stop, so both queries exclude it. Use receipt time to **audit what the operator knew** and measurement time to **analyze the machine’s history**.

## 4. Find the last job completed before the stop {#work}

Match the alarm to the equipment register by code. Select the most recent job completed before the stop.

```sql
SELECT e.code, m.model, m.cell, w.job_id, w.part, w.closed_at
FROM ED9_EVENT e
JOIN ED9_MACHINE m ON e.code = m.code
JOIN ED9_WORK w ON w.code = e.code AND w.closed_at <= e.occurred_at
WHERE e.event_id = 701
ORDER BY w.closed_at DESC, w.job_id DESC
LIMIT 1;
```

| Code | Model | Location | Job ID | Part | Completed at |
|---|---|---|---:|---|---|
| PRESS-07 | MX7 | LINE-A | 21 | Bearing | 2026-02-28 15:00:00 |

Job 22, the filter job, finished at 11:00 and is excluded. This query handles a single alarm. With multiple alarms, `LIMIT 1` keeps only one row overall. To select one job per alarm, use a [query by group](/dbms-v2/query/latest/).

## 5. Find inspection documents for this model {#notes}

Restrict candidates to documents for model `MX7`, identified in the previous step. The three numbers in each vector illustrate the distance calculation. You do not need an external model or an API key.

```sql
SELECT r.doc_id, r.revision, r.body, r.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE ED9_NOTES, VECTOR embedding, QUERY_VECTOR TO_VECTOR('[1,0,0]', 3),
    SPACE 'press-demo', METRIC COSINE, MODE EXACT, FILTER(model='MX7'), TOP_K 2
) r ORDER BY r.__SEARCH_VECTOR_DISTANCE, r.doc_id;
```

| Document ID | Revision | Document text | Cosine distance |
|---:|---:|---|---:|
| 301 | 4 | Motor vibration and bearing inspection history | About 0.02986 |
| 302 | 2 | Power indicator and communications status | 1 |

Document 303 exactly matches the query vector, but it covers `MX8` and is filtered out. In production, [use the same model to embed questions and documents](/dbms-v2/ai-search/document-rag/), check access permissions, and verify that you have the current revision. A search ranking alone cannot establish the cause.

## 6. Optional export for a report {#report}

Replace both paths in [press-export.sql](/assets/dbms-v2/en/start/press-export.sql) with the same new file path in a directory writable by the server. This example exports only the readings selected in step 3. It omits the full vibration array and the document text.

```sql
COPY (
    SELECT e.event_id, e.code, r.temp, vib[1] AS y_axis
    FROM ED9_EVENT e TIMESTAMP(occurred_at)
    ASOF JOIN ED9_READING r
    ON e.code = r.name TOLERANCE 5m
    WHERE e.event_id = 701
) TO FILE '/srv/export/press-701.csv' FORMAT CSV;

SELECT event_id, code, temp, y_axis
FROM READ('/srv/export/press-701.csv', 'format=csv', 'header=true');
```

[Read the file back](/dbms-v2/files/read/formats/csv/) to confirm it contains one row, `701, PRESS-07, 79, 2.9`. When sharing the report, note that the values include late arrivals.

## Clean up {#clean-up}

Check that you created all five tables before running the [cleanup SQL](/assets/dbms-v2/en/start/press-finish.sql). The CSV remains on disk. Use a new file path if you repeat the export.

[Event and arrival times](/dbms-v2/concepts/concepts/) · [Temperature changes by motor](/dbms-v2/getting-started/first-query/) · [Hybrid search for maintenance documents](/dbms-v2/cookbook/hybrid-search/)
