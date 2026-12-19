---
type: dbms
title: EXTENSION ROLLUP with FIRST and LAST
weight: 70
toc: true
description: Store opening and closing values for each interval and break timestamp ties with a composite sort key.
nextstep: tables/rollup/json-summarized-rollup
aliases:
  - /dbms/tag-rollup-usage/extension-rollup/
  - /dbms/tag-rollup-usage/first-last-rollup/
  - /dbms-9.0/tag-rollup-usage/extension-rollup/
  - /dbms-9.0/tag-rollup-usage/first-last-rollup/
---

{{< dbms_since >}}

Find the opening and closing values for the first minute after 09:00. Knowing the high of 105 and
low of 99 cannot tell you the first value of 100 and last value of 103. Choose `EXTENSION` for
repeated queries of the first and last value in each interval.

- Compare open, high, low and close (OHLC) in [Source and interval results](#extension-open-close).
- For [several measurements at one time](#composite-first-last), define extra sort keys to determine the order.
- See [Candidate selection](#ordered-rollup-selection) for NULL handling and order definitions in regular and extended aggregates.

<a id="rollup-extension"></a>

## How EXTENSION differs from FIRST/LAST on the source {#how-extension-differs-from-first-last-on-the-source}

EXTENSION adds first and last values and their timestamps to a ROLLUP. You can use FIRST and LAST
in a regular GROUP BY on the source. Querying them from stored ROLLUP statistics requires an applicable
extended ROLLUP.

A time-only EXTENSION stores the first and last values and their timestamps. An ordered EXTENSION
also stores the candidates’ secondary keys. A regular ROLLUP includes MIN, MAX, SUM, COUNT and
SUMSQ, the sum of squared values. See [SUMSQ, variance and standard deviation](/dbms/tables/rollup/query-syntax-rollup/#query-sumsq-stddev-rollup)
for the calculation.

## Preparation and ingestion {#preparation-and-ingestion}

```sql
CREATE TAG TABLE ch6_ext (
    code VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    price DOUBLE
);
CREATE ROLLUP ch6_ext_first
  ON ch6_ext(price) INTERVAL 1 MIN EXTENSION;
CREATE ROLLUP ch6_ext_plain
  ON ch6_ext(price) INTERVAL 1 MIN;
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:10', 'YYYY-MM-DD HH24:MI:SS'), 105);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:20', 'YYYY-MM-DD HH24:MI:SS'), 99);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:30', 'YYYY-MM-DD HH24:MI:SS'), 103);
EXEC TABLE_FLUSH(ch6_ext);
ALTER ROLLUP ch6_ext_first FORCE;
ALTER ROLLUP ch6_ext_plain FORCE;
```

<a id="extension-open-close"></a>

## Compare OHLC results with the source data {#compare-ohlc-results-with-the-source-data}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       FIRST(time, price) AS open_price, MAX(price) AS high_price,
       MIN(price) AS low_price, LAST(time, price) AS close_price
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_ext_first) */
       rollup('min', 1, time) AS bucket,
       FIRST(time, price) AS open_price, MAX(price) AS high_price,
       MIN(price) AS low_price, LAST(time, price) AS close_price
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket ORDER BY bucket;
```

Both queries return Open=100, High=105, Low=99 and Close=103 for the 09:00 bucket. For a ROLLUP
ordered by time alone, FIRST and LAST take BASETIME first and the aggregate column second. If rows
with the same timestamp have a business-defined order, use the composite key ordering below.

## When regular and extended candidates coexist {#when-regular-and-extended-candidates-coexist}

A regular ROLLUP does not necessarily take precedence over an extended one. When candidates share
conditions and an interval, registration order matters. This example creates the extended candidate
first. To fix the choice, specify the candidate explicitly as shown above. If only an extended
candidate applies, Machbase can select it without a hint.

The following example intentionally fails by specifying a regular ROLLUP. If `ERR-02056` reports
that `FIRST` was not found, check the ROLLUP type as well as the arguments to `FIRST`. The `ch6_ext_first`
above contains the required first-value information. The `ch6_ext_plain` does not.

```sql
SELECT /*+ ROLLUP_TABLE(ch6_ext_plain) */
       rollup('min', 1, time) AS bucket, FIRST(time, price)
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket;
```

For automatic extension hierarchies, use `WITH ROLLUP (SEC) EXTENSION` in a separate table's CREATE
statement. Keep the extension attribute consistent when creating a hierarchy with FROM. For Custom
OHLCV reaggregation, see [Custom Examples](/dbms/tables/rollup/custom-rollup/).

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_ext_plain;
DROP ROLLUP ch6_ext_first;
DROP TABLE ch6_ext;
```

<a id="composite-first-last"></a>

## Composite FIRST/LAST and ordered ROLLUPs {#composite-first-last-and-ordered-rollups}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

Standard Edition 8.7.3 and later also support an explicit ROWID as a secondary key. See the [Standard Edition ROWID example](#standard-rowid-key)
below. Cluster Edition does not support this key.

### Example data {#example-data}

The raw_tab table is a source TAG table with no ROLLUP. The rollup_tab table is the TAG source
of the ordered ROLLUP. Use an isolated environment with no objects of those names. Time is the
first key. Insertion order differs from business key order. For each instrument, 3 records have
the same code and timestamp at the start of each minute.

```sql
CREATE TAG TABLE raw_tab (
    code     VARCHAR(20) PRIMARY KEY,
    time     DATETIME BASETIME,
    price    DOUBLE SUMMARIZED,
    seq      INTEGER,
    event_id INTEGER
);

INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 102, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:50'), 105, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 103, 2, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 101, 1, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:50'), 104, 1, 1);

INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 202, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:50'), 205, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 203, 2, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 201, 1, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:50'), 204, 1, 1);

INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 302, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:50'), 305, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 303, 2, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 301, 1, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:50'), 304, 1, 1);

INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 402, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:50'), 405, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 403, 2, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 401, 1, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:50'), 404, 1, 1);

EXEC TABLE_FLUSH(raw_tab);

SELECT COUNT(*) AS row_count FROM raw_tab;
```

### Source queries and ties {#source-queries-and-ties}

With time alone, FIRST for A at 09:00 can be 101, 102 or 103. LAST can be 104 or 105. With (time,
seq), FIRST narrows to 101 or 102, but matching time and seq still leave a tie. The three-key query
below also compares event_id to choose a row.

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST(time, price) AS first_price,
       LAST(time, price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time, seq), price) AS first_price,
       LAST((time, seq), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

| code | bucket | first_price | last_price |
|---|---|---:|---:|
| A | 2026-10-22 09:00:00 | 101 | 105 |
| A | 2026-10-22 09:01:00 | 201 | 205 |
| B | 2026-10-22 09:00:00 | 301 | 305 |
| B | 2026-10-22 09:01:00 | 401 | 405 |

### Per-key direction {#per-key-direction}

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time ASC, seq ASC, event_id DESC), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

Using DESC only for event_id produces A=102/104, 202/204 and B=302/304, 402/404.

### Define and query an ordered ROLLUP {#define-and-query-an-ordered-rollup}

Store the same data in rollup_tab and query with keys matching the definition.
The ROLLUP_TABLE hint explicitly selects the stored ROLLUP in this example.

```sql
CREATE TAG TABLE rollup_tab (
    code     VARCHAR(20) PRIMARY KEY,
    time     DATETIME BASETIME,
    price    DOUBLE SUMMARIZED,
    seq      INTEGER,
    event_id INTEGER
);

INSERT INTO rollup_tab SELECT * FROM raw_tab;
EXEC TABLE_FLUSH(rollup_tab);

CREATE ROLLUP price_1m_ordered
    ON rollup_tab(price)
    INTERVAL 1 MIN
    EXTENSION ORDER BY time ASC, seq ASC, event_id ASC;

ALTER ROLLUP price_1m_ordered FORCE;
```

```sql
SELECT /*+ ROLLUP_TABLE(price_1m_ordered) */
       code, ROLLUP('min', 1, time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM rollup_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

The result matches the preceding ASC query with three keys on the original data. A DESC query requires
a separate definition created in that direction.

```sql
CREATE ROLLUP price_1m_desc
    ON rollup_tab(price)
    INTERVAL 1 MIN
    EXTENSION ORDER BY time ASC, seq ASC, event_id DESC;

ALTER ROLLUP price_1m_desc FORCE;

SELECT /*+ ROLLUP_TABLE(price_1m_desc) */
       code, ROLLUP('min', 1, time) AS bucket,
       FIRST((time, seq, event_id DESC), price) AS first_price,
       LAST((time, seq, event_id DESC), price) AS last_price
  FROM rollup_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

### Parent ROLLUP {#parent-rollup}

```sql
CREATE ROLLUP price_1h_ordered
    FROM price_1m_ordered
    INTERVAL 1 HOUR EXTENSION;

ALTER ROLLUP price_1h_ordered FORCE;

SELECT /*+ ROLLUP_TABLE(price_1h_ordered) */
       code, ROLLUP('hour', 1, time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM rollup_tab
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

The upper ROLLUP inherits the lower level’s ordering definition and original candidate keys. Hourly
results are A=101/205 and B=301/405.

### Matching definitions and change restrictions {#matching-definitions-and-change-restrictions}

- The first key is the BASETIME of the source TAG table. Secondary keys must be supported regular data columns. Definitions cannot use tag names, metadata columns, expressions or table-qualified column references.
- Standard also permits an explicit public ROWID secondary key as described below.
- Ordered EXTENSION supports numeric targets. Combinations with JSON_PATH or JSON_SUMMARY are unsupported.
- Query key counts, columns, order, directions, and types must match the definition.
  An existing but incompatible ROLLUP named by `ROLLUP_TABLE` returns
  `ERR-02813: Invalid ROLLUP expression. (Token = ROLLUP ordering mismatch, Unit = 0)`.
  A nonexistent hint target returns `ERR-02025`. An earlier ROLLUP validation failure may take precedence.
  An unsupported key in a definition returns `ERR-02813` with `Token = EXTENSION ORDER BY`.
- Existing time-only ROLLUPs lack secondary keys. Reaggregate the source with a new definition. You cannot recover keys from deleted source rows.
- Stored candidate keys do not broaden access to original columns in ordinary WHERE, GROUP BY, or projections.
- An ordered ROLLUP builds internal aggregation SQL for each key containing the entire key list. If the SQL exceeds the internal length limit, creation fails with `ERR-02813` (`Token = ordering query exceeds supported size, Unit = 0`). More keys or longer column names reach the limit sooner. For example, a 10-key definition with `time` and 9 `seq` keys is rejected. Specify only keys needed to break ties. If the ordering definition itself exceeds the metadata length limit, the diagnostic is `Token = EXTENSION ORDER BY`.
- Standard Edition rejects RENAME of referenced key columns with ERR-02686. This applies to jobs in STOP state and higher-level dependencies too. DROP all related higher and lower ROLLUPs before renaming the column and recreating the definitions.
- This feature does not add automatic reaggregation after source UPDATE.
- All Cluster brokers and warehouses must run the same feature-supporting build.

### Existing EXT and automatic selection {#ordered-rollup-selection}

For ordinary aggregates that support either kind, Machbase looks first for candidates without a
WHERE condition. Within a given condition category, a nullable value column favors an existing
ROLLUP without explicit ordering. A confirmed NOT NULL column makes ordered and existing candidates
equivalent. `COUNT(*)` does not imply NOT NULL, so the existing candidate keeps its priority. Machbase
then selects the largest eligible interval that divides the query interval exactly. Equal intervals
follow registration order. Composite FIRST/LAST can use only an ordered definition with matching
keys and directions.

Time-only EXT and ordered ROLLUPs handle NULL buckets differently. Suppose nullable price contains
NULL then 10 in one minute, and 20 in the next. The time-only EXT can omit the first minute and
produce SUM/COUNT(price) of 20/1. The ordered ROLLUP can retain the bucket and give 30/2. The aggregate
list, query interval, hints and removal of existing objects can change the candidate selected.
During migration, verify SUM and COUNT as well as FIRST and LAST.

To keep using `FIRST(time, price)` and `LAST(time, price)` in stored ROLLUP queries, retain an
applicable time-only EXT. An ordered ROLLUP cannot replace it. If only ordered ROLLUPs exist, these
queries return `ERR-02685` (`There are no applicable ROLLUP tables.`). Ordinary aggregates such
as SUM and COUNT can use an ordered ROLLUP. Conditional candidates aggregate only rows that pass
the filter.

### Inspect and rebuild definitions {#inspect-and-rebuild-definitions}

`V$ROLLUP.EXT_TYPE = 1` identifies EXTENSION but reveals neither the sort keys nor whether the
definition is ordered or time-only. Keep the CREATE ROLLUP SQL to manage the definition. `WITH ROLLUP ... EXTENSION`
cannot include ORDER BY. Create ordered objects with CREATE ROLLUP. A FROM hierarchy inherits the
lower definition when you omit ORDER BY. Explicit keys and directions must match the lower level.

Do not assume ROLLUP_REBUILD rebuilds arbitrary ordered objects. Its supported targets are
limited to the documented automatic hierarchy and Custom paths. After correcting source data,
drop dependent upper objects before lower ones, recreate the ordered hierarchy from retained
source data, and verify the results. Dropping objects cannot recover deleted source keys.

### Older binaries and rollback {#ordered-rollup-compatibility}

Using an older binary without ordered ROLLUP support to open or MOUNT a database containing ordered
ROLLUPs is unsupported. This feature keeps the same metadata version, so an older binary may pass
the version check and interpret an ordered object as a legacy EXT. To return to the earlier version,
restore a backup taken before you adopted ordered ROLLUPs and follow the target release’s recovery
procedure. Dropping ordered objects alone cannot guarantee compatibility of every catalog and file.

When upgrading a database with ordered ROLLUPs created in 8.5.13 to the 8.7 series, use 8.7.3 or
later. Versions 8.7.0–8.7.2 lack this feature and can interpret an ordered object as a legacy EXT
object, as shown above.

### Use ROWID as a secondary key in Standard Edition {#standard-rowid-key}

This optional example uses the earlier `rollup_tab` on Standard Edition 8.7.3 or later. Skip it
in Cluster Edition. ROWID may be an explicit secondary key in the second or a later position, as
in `(time, seq, ROWID)`. The stored ROWID identifies the selected source row, independently of
the summary row.

```sql
CREATE ROLLUP price_1m_rowid
    ON rollup_tab(price)
    INTERVAL 1 MIN EXTENSION ORDER BY time, ROWID;
ALTER ROLLUP price_1m_rowid FORCE;

SELECT code,
       FIRST((time, ROWID), price) AS first_price,
       LAST((time, ROWID), price) AS last_price
  FROM rollup_tab
 GROUP BY code
 ORDER BY code;

SELECT /*+ ROLLUP_TABLE(price_1m_rowid) */
       code, ROLLUP('hour', 1, time) AS bucket,
       FIRST((time, ROWID), price) AS first_price,
       LAST((time, ROWID), price) AS last_price
  FROM rollup_tab
 GROUP BY code, bucket
 ORDER BY code, bucket;

DROP ROLLUP price_1m_rowid;
```

For the hour of sample data, FIRST and LAST for each code should agree between the raw and ROLLUP
queries. They may differ from the prices in the preceding business sequence example. ROWID identifies
a stored row. It does not encode a business sequence or the table’s overall ingestion order. Reloading
a backup or recreating a table can change its value and order. ROWID is never added implicitly
as a sort key.

Existing ROWID restrictions still apply. In a ROLLUP query, do not use ROWID directly in GROUP
BY or ORDER BY or wrap it in BITAND to make a separate key. When you use ROWID as an explicit secondary
key for composite FIRST/LAST, you can sort by the resulting aggregate, its alias or its position
in the SELECT list. Cluster Edition rejects public ROWID keys. This SELECT form returns `ERR-02056`.
The definition returns `ERR-02813` with `Token = EXTENSION ORDER BY`.

### Delete example objects {#delete-example-objects}

```sql
DROP ROLLUP price_1h_ordered;
DROP ROLLUP price_1m_desc;
DROP ROLLUP price_1m_ordered;
DROP TABLE rollup_tab;
DROP TABLE raw_tab;
```
