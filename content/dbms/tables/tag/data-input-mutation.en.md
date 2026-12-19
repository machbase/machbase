---
type: dbms
title: Insert and verify TAG readings
weight: 40
toc: true
description: Insert two temperature readings and two thickness readings at different positions. Compare registered tags with data rows.
nextstep: tables/tag/query-analysis
aliases:
  - /dbms/tag-table-usage/data-input-mutation/
  - /dbms-9.0/tag-table-usage/data-input-mutation/
---

{{< dbms_since >}}

Insert two rows each for one thermometer and one pipe inspection. Send the first reading without
registering the tag in advance, then see how its name appears as history grows. For continuous
sensor feeds and bulk file loads, also see [Choose an ingestion method](/dbms/ingestion/).

<a id="original-85-inserting-data"></a>

## SQL INSERT {#sql-insert}

This example creates time-based and distance-based TAG tables, inspects the data and removes the
tables. Make sure the practice names are free before starting. The time-based name identifies a
sensor. The distance-based name identifies both the inspected object and the inspection run.

```sql
CREATE TAG TABLE ch5_input_time (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
);

INSERT INTO ch5_input_time
VALUES ('TEMP_001', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 25.5);
INSERT INTO ch5_input_time
VALUES ('TEMP_001', TO_DATE('2026-01-01 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 25.7);

CREATE TAG TABLE ch5_input_distance (
    name     VARCHAR(32) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE,
    quality  INTEGER
);

INSERT INTO ch5_input_distance VALUES ('PIPE_A', 0.0, 10.1, 100);
INSERT INTO ch5_input_distance VALUES ('PIPE_A', 500.5, 11.2, 100);

EXEC TABLE_FLUSH(ch5_input_time);
EXEC TABLE_FLUSH(ch5_input_distance);

SELECT name, time, value FROM ch5_input_time ORDER BY time;
SELECT name, distance, value, quality
  FROM ch5_input_distance
 ORDER BY distance;

SELECT COUNT(*) FROM ch5_input_time;
SELECT COUNT(*) FROM ch5_input_distance;

DROP TABLE ch5_input_distance;
DROP TABLE ch5_input_time;
```

| Table | Name | Axis and value | `COUNT(*)` |
|---|---|---|---|
| `ch5_input_time` | `TEMP_001` | 25.5 at 10:00 and 25.7 at 10:01 | 2 |
| `ch5_input_distance` | `PIPE_A` | 10.1 at distance 0.0 and 11.2 at distance 500.5, both with quality 100 | 2 |

In both tables, the first DATA insert automatically registers the name once. The second reading
with that name also remains in history. To identify retries, check the [duplicate detection window](/dbms/tables/tag/operations-lifecycle/#original-85-duplication-removal)
and the collection time.

In this exercise, `TABLE_FLUSH` processes the pending input buffer. It neither commits a transaction
nor guarantees when all queries will see the result. Avoid calling it per row. See [When input becomes visible](/dbms/architecture/visibility/)
and [TABLE_FLUSH arguments](/dbms/sql/syntax/execute-procedure-syntax/#table-flush).

## Ingest with metadata {#ingest-with-metadata}

A TAG table with user metadata can automatically register new tags through
DATA-only input. If attributes such as location and units must be set first,
register with `INSERT ... METADATA` before DATA input. Supported syntax can
also send DATA and metadata together. Do not assume ordinary DATA input
updates existing attributes every time. Omit system-managed columns from input lists.

See [TAG Metadata](/dbms/tables/tag/tag-metadata/) for metadata registration, updates, and deletion.

## Choose an input path {#choose-an-input-path}

| Path | Suitable for | Checks |
| --- | --- | --- |
| SQL `INSERT` | Feature checks, low-frequency input | Per-statement parsing and round-trip cost |
| SDK Append | Continuous high-throughput input | Batch size, flush, error handling |
| `csvimport` / `machloader` | Bulk client-file loads | Column order, date format, bad files |
| `LOAD DATA INFILE` | Server-accessible files | Server paths/permissions, error policy |

For SDK connections and Append examples, see [Developer tools and integration](/dbms/connect/).
For file formats and commands, see [Data ingestion, loading and export](/dbms/connect/data-input-load-export/).

## Correct data {#correct-data}

In Standard Edition, a TAG data UPDATE requires both a tag selection and a BASETIME range. Tag
names, axes and metadata columns cannot be updated through a regular data UPDATE. Correcting a
row leaves existing ROLLUP statistics unchanged. Rebuild the affected range explicitly as described
in [ROLLUP_REBUILD](/dbms/tables/rollup/rollup-rebuild/).

Check success responses, failure counts, and retry policies in the selected
API. Distinguish SQL NULL, SDK NULL representations, and numeric 0, and define
a duplicate policy for retransmitting observations. For numeric ARRAY and
sparse input, use the
[ARRAY Append Examples](/dbms/connect/data-input-load-export/array-append/).

See [TAG Data Correction](/dbms/tables/tag/tag-data-update-correction/) for detailed procedures.
