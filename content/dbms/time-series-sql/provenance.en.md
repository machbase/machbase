---
type: docs
title: '14.9 SOURCE and PROVENANCE: Tracing Source Observations'
weight: 90
toc: true
aliases:
  - /dbms-9.0/time-series-sql/provenance/
---

{{< dbms_since "v9.0.0" >}}

The result of a time-series JOIN mixes stored values with computed ones.
From the number `324` alone you cannot tell whether it is a measurement from 3 seconds ago, an
estimate produced by interpolation, or a NULL that arose because there was no candidate.

Provenance tracing answers that question.

- `WITH SOURCE` declares **a stable ID and clock information** for each input.
- `WITH PROVENANCE` adds **a single JSON column** at the end of the result.

Turning on provenance leaves the data values and row count unchanged; only an explanatory column is
added.
Use it when you must record "the basis for this number", as in quality validation, outlier tracing,
or an audit trail.

## Declaring the Source

Place WITH SOURCE after the source alias and the TIMESTAMP. ID(ID) is a non-NULL scalar key that
identifies each source row. A composite ID can be used, but do not give the same ID to different
sources. Do not use a physical row position as a stable ID.

The default CLOCK_DOMAIN is utc. A non-UTC input must also specify CLOCK_SESSION, and the domain and
session must match on both sides of a comparison. Merely changing the name to utc does not convert
the values to UTC. ORIGINAL_TIME and RECEIVED_TIME are metadata and do not replace TIMESTAMP
automatically. CLOCK_ERROR is not added to the tolerance automatically.

| SOURCE item | Meaning |
|---|---|
| ID(expr, ...) | A non-NULL, unique scalar tuple for the source observation |
| CLOCK_DOMAIN(expr) | The clock name. utc by default |
| CLOCK_SESSION(expr) | The identifier of a non-UTC execution session. Required when not UTC |
| ORIGINAL_TIME(expr) | The source DATETIME. NULL when not provided |
| RECEIVED_TIME(expr) | The receive DATETIME. NULL when not provided |
| CLOCK_VERSION(expr) | The external clock correction version |
| CLOCK_ERROR(expr) | A non-negative integer nanosecond error. Not provided and NULL mean unknown |

A derived SAMPLE time axis inherits the preserved clock domain and session. The clock of a bucket
with no observations at all remains unknown, and omitting SOURCE does not turn it into a UTC
observation.
To combine times from different clocks, perform the actual conversion and correction on the input
first.

### Interpolation and UTC clock checks {#interpolate-clock}

Even with many observations for one device, in-memory interpolation can avoid repeated clock checks
when the entire right input is known to use UTC before execution and the left observation also uses
UTC. Typical cases include default UTC and a constant `CLOCK_DOMAIN('utc')`.

Do not assume the same shortcut for per-row or inherited clocks. For non-UTC sources, retain the
actual `CLOCK_DOMAIN` and `CLOCK_SESSION`. Changing the domain name to UTC does not convert
timestamps.

An observation with the same key can trigger `E_CLOCK_DOMAIN` even outside `MAX GAP`. For a clock
error check both domains and sessions before adjusting the gap.
[Composite integer keys](../joins/interpolate/#factory-device)

## Reading the Provenance JSON

The structure of the JSON is as follows.

| Item | Content |
|---|---|
| `sources` | An array in **the input order written in the SQL**. |
| `columns` | An array in **the data output order**. |
| `selected` | The observation selected by a JOIN that picks one row. |
| `left` / `right` | The two endpoints used for interpolation. |
| `status`, `observed`, `value_null`, `reason` | Items that distinguish why the value came out as it did. |

Array subscripts start at 0 while each element's `ordinal` starts at 1. Do not confuse the two.

Reading `status` and `value_null` together distinguishes three cases:
a NULL that was genuinely measured, an empty bucket with no observation at all, and a non-match with
no candidate.
From the value alone all three are NULL and indistinguishable (example 3).

Times and durations are returned as exact decimal nanosecond **strings**.
That is because turning large integers and DECIMALs into JSON floating-point numbers shaves off
digits.
When parsing the JSON, receive them as strings rather than reading them straight into a numeric
type.

`delta_ns` is `the selected observation's time − the reference time`.
It is **negative** when an earlier observation was chosen and **positive** when a later one was
(examples 1 and 2).
A large magnitude means a distant observation was pulled in, so it can serve as a quality metric.

`contributors` lists the evidence that actually contributed to the final value, which can differ
from the full list of input observations.

The P column in the tables below is elided because the JSON is long.
Check the source IDs, times, signed deltas, and interpolation endpoints yourself through each
example's **full result JSON** link.

The full definition of the writing order and argument restrictions is in
[the full BNF of WITH SOURCE and WITH PROVENANCE](../../reference/sql/syntax/source-provenance-syntax/).

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The source of an earlier observation and a negative delta](#example-1) | Working |
| 2 | [A positive delta for a later selection](#example-2) | Working |
| 3 | [Telling a non-match from a genuine NULL](#example-3) | Working |
| 4 | [The source with the same time excluded](#example-4) | Working |
| 5 | [The source IDs and times of the interpolation endpoints](#example-5) | Working |
| 6 | [Joining under the same non-UTC clock session](#example-6) | Working |
| 7 | [Joining different clock domains is rejected](#example-7) | Error check |
| 8 | [A NULL explicit source ID is rejected](#example-8) | Error check |

A window aggregate with `WITH PROVENANCE` may rescan a frame to identify contributing rows. Keep
provenance settings identical when comparing processing times.
[Total counts and running sums](../../reference/sql/syntax/window-function-over-syntax/#window-aggregate)

## 1. The Source of an Earlier Observation and a Negative Delta {#example-1}

The ASOF result 324 for the 21-second event came from the observation at 18 seconds.
The `delta_ns` in the provenance JSON is `18 seconds − 21 seconds`, so it is **negative**, -3
seconds.
From the value 324 alone you cannot tell how many seconds old the observation is; the provenance
reveals it is 3 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/01.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | Provenance JSON: see the full result |


## 2. A Positive Delta for a Later Selection {#example-2}

Querying the same 21-second event with NEAREST selects the 484 at 22 seconds, in the future.
Its `delta_ns` is **positive**, +1 second.
The sign alone tells you whether the past or the future was used, so check it when reusing
after-the-fact analysis results for real-time decisions.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/02.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
NEAREST JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 484 | Provenance JSON: see the full result |


## 3. Telling a Non-Match from a Genuine NULL {#example-3}

The 60-second event has no candidate within the tolerance, so its VALUE is NULL.
That NULL means "there was no observation to pick", not "the measurement was NULL".
The `status` and `value_null` in the provenance JSON distinguish the two cases.
Aggregating values alone makes them look identical, so read the provenance alongside when computing
a missing-data rate.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/03.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=6
WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 6 | NULL | Provenance JSON: see the full result |


## 4. The Source with the Same Time Excluded {#example-4}

Querying the 10-second event with LT selected the 64 at 8 seconds.
There was an observation at that same 10 seconds, but LT looks only strictly earlier.
The source ID in the provenance shows which row was used, so you can work out from the result alone
whether ASOF or LT was used.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
LT JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=1
WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 1 | 64 | Provenance JSON: see the full result |


## 5. The Source IDs and Times of the Interpolation Endpoints {#example-5}

The interpolated value 444 is not a stored observation but a value computed from 18 seconds (324)
and 22 seconds (484).
So the provenance holds the two endpoints `left` and `right` instead of `selected`.
No fake source ID is attached to a computed value, so the absence of `selected` alone tells you
this value is interpolated.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/05.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2 WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 444 | Provenance JSON: see the full result |

Prefiltering the right input removes excluded observations from provenance. Compare the timestamps
and IDs in `left` and `right` along with the interpolated value.
[Preserve boundary observations](../joins/interpolate/#prefilter)

### Identify observations removed by a time filter {#gap-sources}

After `01-setup.sql` in the [sensor A lab](../joins/interpolate/#tag-interpolation), inspect the
sequence numbers on both sides. `WITH SOURCE(ID(seq))` uses `seq` as the source ID on the right.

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

In `evidence`, inspect `left` and `right` for sensor input `s`. The last two statements in
`04-prefilter.sql` differ only in their time bounds.

| Range | Reference time | left ID | right ID | Result |
|---|---|---:|---:|---:|
| 09:59:58–10:05:02 | 10:00:00 | 1 | 2 | 12 |
| 09:59:58–10:05:02 | 10:05:00 | 3 | 4 | 23 |
| 10:00:00–10:05:00 | 10:00:00 | — | 2 | NULL |
| 10:00:00–10:05:00 | 10:05:00 | 3 | — | NULL |

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### Event and observation times in SPLICE {#splice-sources}

[SPLICE lab](/assets/dbms-9.0/time-series-sql/splice-key/samples.zip) ·
[03-source.sql](/assets/dbms-9.0/time-series-sql/splice-key/03-source.sql)

`03-source.sql` creates two tables, runs this query and drops the tables. `WITH SOURCE(ID(ID))`
identifies observations by each input’s `ID` column. The left readings occur at 10 and 30 ns, the
right readings at 20 and 40 ns.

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

Rows are presented in event order for illustration. `LT` and `RT` are the original times. At 20 ns,
right ID 101 arrives and left ID 1 retains its time of 10 ns. Use a final `ORDER BY` to require a
particular order.

Adding `WITH PROVENANCE` distinguishes the source of the current event from the source of a carried
value. With an implicit time axis, SAMPLE uses the merged event times. A derived query using
`TIMESTAMP(LT)` must expose LT as DATETIME. The `LT` above is a numeric nanosecond count.
[SPLICE keys and conditions](../joins/splice/#key-cost)

## 6. Joining under the Same Non-UTC Clock Session {#example-6}

Both sides are declared with `CLOCK_DOMAIN('simulation')` and `CLOCK_SESSION('run1')`.
The inputs use the same clock, so the comparison is allowed and 324 comes out.

A clock declaration is **only a label and converts no times**.
Writing `utc` does not turn the values into UTC, so perform the actual conversion and correction at
the input stage.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2 WITH PROVENANCE AS P;
```

The result is **1 rows**.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | Provenance JSON: see the full result |


## 7. Joining Different Clock Domains Is Rejected {#example-7}

The left side declares `simulation` and the right `utc`, two different clocks, so it is rejected.
That is because comparing times on different bases makes the result meaningless.
This example is rejected even though it has no `WITH PROVENANCE`.
The clock comparison rule applies from the `WITH SOURCE` declaration alone, independently of
provenance JSON output.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc')) ON e.NAME=m.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
Syntax error: near token (E_CLOCK_DOMAIN).
```


## 8. A NULL Explicit Source ID Is Rejected {#example-8}

An always-NULL expression such as `ID(CAST(NULL AS LONG))` cannot be used as an ID.
An ID is the key that distinguishes source rows, and NULL identifies no row at all.
Designate a non-empty value that is unique per row as the ID.
Do not use a value that changes on reload, such as a physical row position.

[Download SQL](/assets/dbms-9.0/time-series-sql/provenance/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/provenance/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(CAST(NULL AS LONG))) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME WHERE e.ID=2 WITH PROVENANCE AS P;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_PROVENANCE_SOURCE_ID).
```

## Provenance for READ and Stored Tables

The source, target, mapping, and locator of a selected READ row are in `read_origin`.
The `read_origin.replay.example_sql` of a strong snapshot pins the revision and the mapping.
Replacing the source, or replacing a configuration file during a rescan within the same execution,
is diagnosed as `SOURCE_CHANGED`.
Re-reading a pinned revision requires that source to be present.

| Stored source | The read scope of `storage_origin` | Consistency |
|---|---|---|
| LOG | `log_rid_view` | best_effort |
| TAG | `tag_partition_views` | best_effort |

The `snapshot` of both listed scopes is NULL. Distinguish the consistency of a whole mixed
query from the scope of each source.
`query.sql` and `query.binds` provide the statement and the bindings. `query.views` records the
catalog ID, table ID, and definition SHA-256 of each expanded VIEW. What names and definitions are
exposed follows `M$SYS_VIEWS` access privileges.
[The source locator of a SQL cell](../../dfq/sql-source/#sql-cell-provenance-locator) can also be
checked.

### Remote Addresses and Revisions

Reading a remote file with `source.consistency=strong` computes a SHA-256 revision over the bytes
once the whole transfer finishes. `source.expected_revision` lets you confirm it is the same source.
The default best_effort exposes no SHA-256 revision.

The query values of a URL are masked in provenance and diagnostics. No re-query SQL or token that
would need the raw query string is issued. To re-read a presigned URL, pass the valid address you
were issued to a new READ. Server credentials and authentication headers are not included in the
result.
See [remote transfer and source verification](../../dfq/operations/#remote-read-spool).
