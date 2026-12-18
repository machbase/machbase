---
type: dbms-v2
title: WITH SOURCE and WITH PROVENANCE · Trace a result
weight: 90
toc: true
original: /dbms/time-series-sql/provenance/
description: Trace results back to their source rows to distinguish unmatched inputs, measured NULLs, and interpolated values.
---

The result of 444 for the [event at 21 seconds](/dbms-v2/cookbook/interpolation/) is absent from the original data. In an incident report, include the actual readings at 18 and 22 seconds alongside the calculated value. The examples below show how to find the input IDs, times, and selection method.

{{< dbms_since "v9.0.0" >}}

When the alarm screen shows a value, check **when it was measured or whether it was estimated between two readings**. If the value is NULL, first check whether there was an observation.

- `WITH SOURCE` declares the **source ID and clock information** for each input.
- `WITH PROVENANCE` appends a **JSON column with provenance information** to the result.

With the same valid input and query, adding `WITH PROVENANCE` leaves the data values and row count unchanged. You can show just the numbers on the dashboard and include the original IDs, timestamps, and selection method in a detailed report.

## Declaring the Source {#declaring-the-source}

Place `WITH SOURCE` after the input alias and `TIMESTAMP`. In `ID(ID)`, the outer ID declares the identifier and the inner ID names a column in the table. Choose a unique key that stays the same across reloads. Composite keys are allowed. Every key component must be non-NULL.

`CLOCK_DOMAIN` defaults to `utc`. For a device clock outside UTC, also specify `CLOCK_SESSION`. Check that both inputs use the same domain and session. Renaming the clock to utc does not convert timestamps. `ORIGINAL_TIME` and `RECEIVED_TIME` are for tracing. The join uses the input time axis. A `CLOCK_ERROR` value does not automatically increase the join tolerance.

| SOURCE item | Meaning |
|---|---|
| ID(expr, ...) | One or more non-NULL values that identify the original observation |
| CLOCK_DOMAIN(expr) | Name of the observation clock, default utc |
| CLOCK_SESSION(expr) | The identifier of a non-UTC execution session. Required when not UTC |
| ORIGINAL_TIME(expr) | The source DATETIME. NULL when not provided |
| RECEIVED_TIME(expr) | The receive DATETIME. NULL when not provided |
| CLOCK_VERSION(expr) | The external clock correction version |
| CLOCK_ERROR(expr) | A non-negative integer nanosecond error. Not provided and NULL mean unknown |

A derived SAMPLE time axis inherits the preserved clock domain and session. The clock of a bucket with no observations at all remains unknown, and omitting SOURCE does not turn it into a UTC observation. To combine times from different clocks, perform the actual conversion and correction on the input first.

### Interpolation and UTC clock checks {#interpolate-clock}

Even with many observations for one device, in-memory interpolation can avoid repeated clock checks when the entire right input is known to use UTC before execution and the left observation also uses UTC. Typical cases include default UTC and a constant `CLOCK_DOMAIN('utc')`.

Do not assume the same shortcut for per-row or inherited clocks. For non-UTC sources, retain the actual `CLOCK_DOMAIN` and `CLOCK_SESSION`. Changing the domain name to UTC does not convert timestamps.

An observation with the same key can trigger `E_CLOCK_DOMAIN` even outside `MAX GAP`. For a clock error check both domains and sessions before adjusting the gap. [Composite integer keys](/dbms-v2/query/joins/interpolate/#factory-device)

## Reading the Provenance JSON {#reading-the-provenance-json}

The structure of the JSON is as follows.

| Item | Content |
|---|---|
| `sources` | An array in **the input order written in the SQL**. |
| `columns` | An array in **the data output order**. |
| `selected` | The observation selected by a JOIN that picks one row. |
| `left` / `right` | The two endpoints used for interpolation. |
| `status`, `observed`, `value_null`, `reason` | Items that distinguish why the value came out as it did. |

Array indexes start at 0, but the `ordinal` in each element starts at 1. In `P` in examples 1–6, `sources[1]` is the motor input on the right and `columns[1]` is the second output value, `VALUE`.

| Field to inspect | Measured value in [example 1](#example-1) | No match in [example 3](#example-3) | Interpolation in [example 5](#example-5) |
|---|---|---|---|
| Measurement column | 324 | NULL | 444 |
| `sources[1].matched` | true | false | true |
| `columns[1].status` | observed | unmatched | linear |
| `columns[1].observed` | true | false | false |
| `columns[1].value_null` | false | true | false |
| Source ID | 107 in `selected` | None | 107 in `left`, 108 in `right` |

In the [example 1 JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/01.json), the third value in the first row of `rows` is `P` stored as a string. Parse this string as JSON and inspect `columns[1].selected.id[0].value`. Its value is `"107"`. The execution time, `query.now_ns`, can differ on each run.

Reading `status` and `value_null` together distinguishes three cases: a NULL that was genuinely measured, an empty bucket with no observation at all, and a non-match with no candidate. From the value alone all three are NULL and indistinguishable (example 3).

Times and durations are returned as exact decimal **strings** representing nanoseconds. Converting large integers and DECIMAL values to floating-point JSON numbers can lose digits. Read the strings first when parsing JSON.

`delta_ns` equals `selected observation time − reference time`. A **negative** value means the reading is in the past and a **positive** value means it is in the future (examples 1 and 2). A large absolute value flags a reading far from the reference time, making this field useful for quality checks.

`contributors` lists the evidence that actually contributed to the final value, which can differ from the full list of input observations.

The tables below omit column `P` because the JSON is long. Open **Full result JSON** in each example to check the source IDs, timestamps, signed time differences, and interpolation endpoints.

For the clause order and argument restrictions, see [the full BNF of WITH SOURCE and WITH PROVENANCE](/dbms-v2/sql/syntax/source-provenance-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Trace an earlier reading with a negative time difference](#example-1) | Success |
| 2 | [Trace a later reading with a positive time difference](#example-2) | Success |
| 3 | [Distinguish an unmatched row from a recorded NULL](#example-3) | Success |
| 4 | [Trace a result that excludes the event timestamp](#example-4) | Success |
| 5 | [Inspect the IDs and times of interpolation endpoints](#example-5) | Success |
| 6 | [Join observations in the same non-UTC clock session](#example-6) | Success |
| 7 | [Why clocks from different domains cannot be joined](#example-7) | Expected error |
| 8 | [NULL in an explicit source identifier](#example-8) | Expected error |

A window aggregate with `WITH PROVENANCE` may rescan a frame to identify contributing rows. Keep provenance settings identical when comparing processing times. [Total counts and running sums](/dbms-v2/sql/syntax/window-function-over-syntax/#window-aggregate)

## 1. Trace an earlier reading with a negative time difference {#example-1}

The ASOF result of 324 for the event at 21 seconds comes from a reading at 18 seconds. In the provenance JSON, `delta_ns` corresponds to `18 s − 21 s`, a **negative** difference of −3 seconds. The value 324 alone cannot tell you the reading was three seconds old.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/01.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | Provenance JSON: see the full result |


## 2. Trace a later reading with a positive time difference {#example-2}

Querying the same 21-second event with NEAREST selects the 484 at 22 seconds, in the future. Its `delta_ns` is **positive**, +1 second. The sign alone tells you whether the past or the future was used, so check it when reusing after-the-fact analysis results for real-time decisions.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/02.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
NEAREST JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 484 | Provenance JSON: see the full result |


## 3. Distinguish an unmatched row from a recorded NULL {#example-3}

At 60 seconds no reading falls within the tolerance, so VALUE is NULL. The row has `sources[1].matched=false` and `columns[1].status` is `unmatched`. When a real observation has a missing value, you can trace the selected row. Both cases can look identical in an aggregate. Check the provenance as well as `value_null` before calculating a missing-data rate.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/03.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=6
WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 6 | NULL | Provenance JSON: see the full result |


## 4. Trace a result that excludes the event timestamp {#example-4}

Querying the 10-second event with LT selected the 64 at 8 seconds. There was an observation at that same 10 seconds, but LT looks only strictly earlier. The source ID in the provenance shows which row was used, so you can work out from the result alone whether ASOF or LT was used.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
LT JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=1
WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 1 | 64 | Provenance JSON: see the full result |


## 5. Inspect the IDs and times of interpolation endpoints {#example-5}

The estimate of 444 comes from 324 at 18 seconds and 484 at 22 seconds. Its provenance has `left` and `right` endpoints in place of a single `selected` row. A NULL `selected` alone cannot distinguish this from [an unmatched row](#example-3). Check that `columns[1].status` is `linear` and that the endpoint IDs are 107 and 108. The `span_ns` is 4,000,000,000 and `position_ns` is 3,000,000,000. At three seconds into a four-second span, the calculation is `324 + (484 − 324) × 3/4 = 444`.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/05.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2 WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 444 | Provenance JSON: see the full result |

Prefiltering the right input removes excluded observations from provenance. Compare the timestamps and IDs in `left` and `right` along with the interpolated value. [Preserve boundary observations](/dbms-v2/query/joins/interpolate/#prefilter)

### Identify observations removed by a time filter {#gap-sources}

After `01-setup.sql` in the [sensor A lab](/dbms-v2/query/joins/interpolate/#tag-interpolation), inspect the sequence numbers on both sides. `WITH SOURCE(ID(seq))` uses `seq` as the source ID on the right.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts) WITH SOURCE(ID(ts))
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts) WITH SOURCE(ID(seq))
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
WITH PROVENANCE AS evidence
ORDER BY c.ts;
```

In `evidence`, inspect `left` and `right` for sensor input `s`. The last two statements in `04-prefilter.sql` differ only in their time bounds.

| Range | Reference time | left ID | right ID | Result |
|---|---|---:|---:|---:|
| 09:59:58–10:05:02 | 10:00:00 | 1 | 2 | 12 |
| 09:59:58–10:05:02 | 10:05:00 | 3 | 4 | 23 |
| 10:00:00–10:05:00 | 10:00:00 | — | 2 | NULL |
| 10:00:00–10:05:00 | 10:05:00 | 3 | — | NULL |

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### Event and observation times in SPLICE {#splice-sources}

[SPLICE lab](/assets/dbms-v2/en/9.0/time-series-sql/splice-key/samples.zip) · [03-source.sql](/assets/dbms-9.0/time-series-sql/splice-key/03-source.sql)

`03-source.sql` creates two tables, runs this query and drops the tables. `WITH SOURCE(ID(ID))` identifies observations by each input’s `ID` column. The left readings occur at 10 and 30 ns, the right readings at 20 and 40 ns.

```sql
SELECT L.ID AS LI, R.ID AS RI,
       TO_TIMESTAMP(L.TM) AS LT, TO_TIMESTAMP(R.TM) AS RT,
       L.V AS LV, R.V AS RV
FROM T4373_SPI_L L TIMESTAMP(TM) WITH SOURCE(ID(ID))
SPLICE JOIN T4373_SPI_R R TIMESTAMP(TM) WITH SOURCE(ID(ID))
ON L.K=R.K;
```

| LI | RI | LT | RT | LV | RV |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | NULL | 10 | NULL | 11 | NULL |
| 1 | 101 | 10 | 20 | 11 | 101 |
| 2 | 101 | 30 | 20 | 12 | 101 |
| 2 | 102 | 30 | 40 | 12 | 102 |

Rows are presented in event order for illustration. `LT` and `RT` are the original times. At 20 ns, right ID 101 arrives and left ID 1 retains its time of 10 ns. Use a final `ORDER BY` to require a particular order.

Adding `WITH PROVENANCE` distinguishes the source of the current event from the source of a carried value. With an implicit time axis, SAMPLE uses the merged event times. A derived query using `TIMESTAMP(LT)` must expose LT as DATETIME. The `LT` above is a numeric nanosecond count. [SPLICE keys and conditions](/dbms-v2/query/joins/splice/#key-cost)

## 6. Join observations in the same non-UTC clock session {#example-6}

Both sides are declared with `CLOCK_DOMAIN('simulation')` and `CLOCK_SESSION('run1')`. The inputs use the same clock, so the comparison is allowed and 324 comes out.

A clock declaration is **only a label and converts no times**. Writing `utc` does not turn the values into UTC, so perform the actual conversion and correction at the input stage.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2 WITH PROVENANCE AS P;
```

The query returns **1 row**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | Provenance JSON: see the full result |


## 7. Why clocks from different domains cannot be joined {#example-7}

The left side declares `simulation` and the right `utc`, two different clocks, so it is rejected. That is because comparing times on different bases makes the result meaningless. This example is rejected even though it has no `WITH PROVENANCE`. The clock comparison rule applies from the `WITH SOURCE` declaration alone, independently of provenance JSON output.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc')) ON e.NAME=m.NAME WHERE e.ID=2;
```

This statement deliberately triggers the following diagnostic.

```text
Syntax error: near token (E_CLOCK_DOMAIN).
```


## 8. NULL in an explicit source identifier {#example-8}

An always-NULL expression such as `ID(CAST(NULL AS LONG))` cannot be used as an ID. An ID is the key that distinguishes source rows, and NULL identifies no row at all. Designate a non-empty value that is unique per row as the ID. Do not use a value that changes on reload, such as a physical row position.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/provenance/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(CAST(NULL AS LONG))) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME WHERE e.ID=2 WITH PROVENANCE AS P;
```

This statement deliberately triggers the following diagnostic.

```text
2010 - Syntax error: near token (E_PROVENANCE_SOURCE_ID).
```

## Provenance for READ and Stored Tables {#provenance-for-read-and-stored-tables}

The source, target, mapping, and locator of a selected READ row are in `read_origin`. The `read_origin.replay.example_sql` of a strong snapshot pins the revision and the mapping. Replacing the source, or replacing a configuration file during a rescan within the same execution, is diagnosed as `SOURCE_CHANGED`. Re-reading a pinned revision requires that source to be present.

| Stored source | Read scope of `storage_origin` | Consistency |
|---|---|---|
| LOG | `log_rid_view` | best_effort |
| TAG | `tag_partition_views` | best_effort |

The `snapshot` of both listed scopes is NULL. Distinguish the consistency of a whole mixed query from the scope of each source. `query.sql` and `query.binds` provide the statement and the bindings. `query.views` records the catalog ID, table ID, and definition SHA-256 of each expanded VIEW. What names and definitions are exposed follows `M$SYS_VIEWS` access privileges. [The source locator of a SQL cell](/dbms-v2/files/read/sql-source/#find-the-source-location-for-a-sql-cell) can also be checked.

### Remote Addresses and Revisions {#remote-addresses-and-revisions}

Reading a remote file with `source.consistency=strong` computes a SHA-256 revision over the bytes once the whole transfer finishes. `source.expected_revision` lets you confirm it is the same source. The default best_effort exposes no SHA-256 revision.

The query values of a URL are masked in provenance and diagnostics. No re-query SQL or token that would need the raw query string is issued. To re-read a presigned URL, pass the valid address you were issued to a new READ. Server credentials and authentication headers are not included in the result. See [remote transfer and source verification](/dbms-v2/files/read/operations/#remote-read-spool).
