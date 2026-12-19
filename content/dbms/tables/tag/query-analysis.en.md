---
type: dbms
title: Query TAG time ranges, distances and statistics
weight: 50
toc: true
description: Set time boundaries and fractional distance limits and examine STAT columns for BASETIME and BASEDISTANCE.
nextstep: tables/tag/index-performance
aliases:
  - /neo/sql/tag-stat/
  - /dbms/tag-table-usage/query-analysis/
  - /dbms-9.0/tag-table-usage/query-analysis/
---

{{< dbms_since >}}

Query a tag measured in January and another measured in February. If you see too few rows, compare
each tag’s observation period with the query end time.

| What to find | Example and check |
|---|---|
| Time series by tag | In `TAG` below, 10 rows per name and 20 in total |
| Query two tags over the same period | [Multiple tags](#tag-multi-time) excludes records from midnight on February 5 onward |
| Fractional distances and interval statistics | Check the interval endpoints and 500-unit grouping in [Distance axis](#tag-query-distance) |
| Minimum and maximum per sensor and when they occurred | Check the representative value and axis type in the [statistics view](#tag-stat-axis-schema) |
| Query only sensors on subordinate equipment | Check for duplicate meter entries in the [building example](/dbms/tables/tag/patterns-scenarios/#building-sensors) |

<a id="original-85-querying-data"></a>

## Query TAG data {#query-tag-data}

###  Sample schema for a time axis {#sample-schema-for-a-time-axis}

This example registers two tags in a TAG table and inserts 10 rows for each. `TAG_0001` uses data
from January 1–10, 2018 and `TAG_0002` uses February 1–10 of the same year.

```sql
create tag table TAG (name varchar(20) primary key, time datetime basetime, value double summarized);

insert into tag metadata values ('TAG_0001');
insert into tag metadata values ('TAG_0002');

insert into tag values('TAG_0001', '2018-01-01 01:00:00 000:000:000', 1);
insert into tag values('TAG_0001', '2018-01-02 02:00:00 000:000:000', 2);
insert into tag values('TAG_0001', '2018-01-03 03:00:00 000:000:000', 3);
insert into tag values('TAG_0001', '2018-01-04 04:00:00 000:000:000', 4);
insert into tag values('TAG_0001', '2018-01-05 05:00:00 000:000:000', 5);
insert into tag values('TAG_0001', '2018-01-06 06:00:00 000:000:000', 6);
insert into tag values('TAG_0001', '2018-01-07 07:00:00 000:000:000', 7);
insert into tag values('TAG_0001', '2018-01-08 08:00:00 000:000:000', 8);
insert into tag values('TAG_0001', '2018-01-09 09:00:00 000:000:000', 9);
insert into tag values('TAG_0001', '2018-01-10 10:00:00 000:000:000', 10);

insert into tag values('TAG_0002', '2018-02-01 01:00:00 000:000:000', 11);
insert into tag values('TAG_0002', '2018-02-02 02:00:00 000:000:000', 12);
insert into tag values('TAG_0002', '2018-02-03 03:00:00 000:000:000', 13);
insert into tag values('TAG_0002', '2018-02-04 04:00:00 000:000:000', 14);
insert into tag values('TAG_0002', '2018-02-05 05:00:00 000:000:000', 15);
insert into tag values('TAG_0002', '2018-02-06 06:00:00 000:000:000', 16);
insert into tag values('TAG_0002', '2018-02-07 07:00:00 000:000:000', 17);
insert into tag values('TAG_0002', '2018-02-08 08:00:00 000:000:000', 18);
insert into tag values('TAG_0002', '2018-02-09 09:00:00 000:000:000', 19);
insert into tag values('TAG_0002', '2018-02-10 10:00:00 000:000:000', 20);

exec table_flush(tag);
```

The final `TABLE_FLUSH` explicitly processes storage buffers. Do not interpret it
as a transaction commit or a guarantee of query visibility. See
[TABLE_FLUSH](/dbms/sql/syntax/execute-procedure-syntax/#table-flush) for details.

### Retrieve all TAG data {#retrieve-all-tag-data}

```sql
select * from tag ORDER BY name, time;
```

```text
NAME TIME VALUE
--------------------------------------------------------------------------------------
TAG_0001 2018-01-01 01:00:00 000:000:000 1
TAG_0001 2018-01-02 02:00:00 000:000:000 2
TAG_0001 2018-01-03 03:00:00 000:000:000 3
TAG_0001 2018-01-04 04:00:00 000:000:000 4
TAG_0001 2018-01-05 05:00:00 000:000:000 5
TAG_0001 2018-01-06 06:00:00 000:000:000 6
TAG_0001 2018-01-07 07:00:00 000:000:000 7
TAG_0001 2018-01-08 08:00:00 000:000:000 8
TAG_0001 2018-01-09 09:00:00 000:000:000 9
TAG_0001 2018-01-10 10:00:00 000:000:000 10
TAG_0002 2018-02-01 01:00:00 000:000:000 11
TAG_0002 2018-02-02 02:00:00 000:000:000 12
TAG_0002 2018-02-03 03:00:00 000:000:000 13
TAG_0002 2018-02-04 04:00:00 000:000:000 14
TAG_0002 2018-02-05 05:00:00 000:000:000 15
TAG_0002 2018-02-06 06:00:00 000:000:000 16
TAG_0002 2018-02-07 07:00:00 000:000:000 17
TAG_0002 2018-02-08 08:00:00 000:000:000 18
TAG_0002 2018-02-09 09:00:00 000:000:000 19
TAG_0002 2018-02-10 10:00:00 000:000:000 20
[20] row(s) selected.
```

The output shows one run of the example. To guarantee a particular order, specify `ORDER BY name, time`.
An unfiltered query’s display order can depend on the execution plan and scan direction.

### Retrieve data by tag name {#retrieve-data-by-tag-name}

This example retrieves data for TAG_0002.

```sql
select * from tag where name='TAG_0002' ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
TAG_0002              2018-02-05 05:00:00 000:000:000 15
TAG_0002              2018-02-06 06:00:00 000:000:000 16
TAG_0002              2018-02-07 07:00:00 000:000:000 17
TAG_0002              2018-02-08 08:00:00 000:000:000 18
TAG_0002              2018-02-09 09:00:00 000:000:000 19
TAG_0002              2018-02-10 10:00:00 000:000:000 20
[10] row(s) selected.
```

### Query a time range {#query-a-time-range}

This example applies a time range to TAG_0002.

> `BETWEEN` includes both boundaries, equivalent to `>=` together with `<=`.
> The following examples give the same results with `>` and `<` because no rows occur exactly at either boundary.
> For consecutive intervals, use `time >= start AND time < end`
> to avoid reading boundary rows twice.

```sql
select * from tag where name = 'TAG_0002' and time between to_date('2018-02-01') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[4] row(s) selected.
```

```sql
select * from tag where name = 'TAG_0002' and time > to_date('2018-02-01') and time < to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[4] row(s) selected.
```

<a id="tag-query-distance"></a>

### Sample schema for a distance axis {#sample-schema-for-a-distance-axis}

This example uses a distance-axis (`BASE DISTANCE`) TAG table.

```sql
CREATE TAG TABLE trip_tag (
    name        VARCHAR(20) PRIMARY KEY,
    distance_m  DOUBLE BASE DISTANCE,
    value       DOUBLE,
    quality     INTEGER
);

INSERT INTO trip_tag VALUES('ODO_A', 0, 10.1, 100);
INSERT INTO trip_tag VALUES('ODO_A', 500, 11.2, 101);
INSERT INTO trip_tag VALUES('ODO_A', 1000, 12.3, 102);

INSERT INTO trip_tag VALUES('ODO_B', 1000.1, 21.5, 100);
INSERT INTO trip_tag VALUES('ODO_B', 1500, 22.1, 101);
INSERT INTO trip_tag VALUES('ODO_B', 2000, 22.9, 102);

EXEC TABLE_FLUSH(trip_tag);
```

### Query a distance range {#query-a-distance-range}

```sql
SELECT name, distance_m, value, quality
  FROM trip_tag
 WHERE name = 'ODO_A'
   AND distance_m BETWEEN 0 AND 1000
 ORDER BY distance_m;
```

Because `BETWEEN` includes both endpoints, `ODO_A` returns three rows at 0 m, 500 m and 1,000 m.

### Query fractional boundaries on a DOUBLE distance axis {#query-fractional-boundaries-on-a-double-distance-axis}

```sql
SELECT name, distance_m, value, quality
  FROM trip_tag
 WHERE name = 'ODO_B'
   AND distance_m BETWEEN 1000.1 AND 2000
 ORDER BY distance_m;
```

`ODO_B` returns three rows at **1000.1, 1500 and 2000**. The value 1000.1 exactly matches the lower
bound. In the same table, distance 1000 belongs to `ODO_A` and also falls below the lower bound.

### Check execution plans for distance queries {#check-execution-plans-for-distance-queries}

For large distance-range queries, use `EXPLAIN` to check whether distance predicates
become key ranges.

```sql
EXPLAIN
SELECT name, distance_m, value
  FROM trip_tag
 WHERE name = 'ODO_B'
   AND distance_m BETWEEN 1000.1 AND 2000
 ORDER BY distance_m;
```

Check two parts of the execution plan.

- `KEYVALUE INDEX SCAN` or a similar index scan
- A `distance_m between ...` condition under `KEY RANGE`

### Aggregate into distance buckets {#aggregate-into-distance-buckets}

The next example divides nonnegative distances into intervals of 500. TRUNC truncates toward 0.
For negative coordinates, choose a boundary rule such as FLOOR to suit your needs.

```sql
SELECT TRUNC(distance_m / 500, 0) * 500 AS dist_bucket,
       COUNT(*)                         AS sample_count,
       MIN(value)                       AS min_v,
       MAX(value)                       AS max_v,
       AVG(value)                       AS avg_v
  FROM trip_tag
 WHERE name = 'ODO_B'
 GROUP BY TRUNC(distance_m / 500, 0) * 500
 ORDER BY dist_bucket;
```

| Start of 500 m interval | Measurement positions in the interval | Measurement |
|---:|---:|---:|
| 1000 | 1000.1 | 21.5 |
| 1500 | 1500 | 22.1 |
| 2000 | 2000 | 22.9 |

This sample has only one reading per interval, so each minimum, maximum and average is the same.
An extra reading at 1750 m would belong to the interval starting at 1500 m.

<a id="tag-multi-time"></a>

### Query a time range across multiple tags {#query-a-time-range-across-multiple-tags}

This example applies the same time range to two or more tags. Use `IN` when the names are known.
When querying many tags, measure how both list size and time range affect performance.

```sql
select * from tag where name in ('TAG_0002', 'TAG_0001') and time between to_date('2018-01-05') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0001              2018-01-05 05:00:00 000:000:000 5
TAG_0001              2018-01-06 06:00:00 000:000:000 6
TAG_0001              2018-01-07 07:00:00 000:000:000 7
TAG_0001              2018-01-08 08:00:00 000:000:000 8
TAG_0001              2018-01-09 09:00:00 000:000:000 9
TAG_0001              2018-01-10 10:00:00 000:000:000 10
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[10] row(s) selected.
```

The two tags yield **10 rows** in total, 6 from January 5–10 and 4 from February 1–4. `BETWEEN`
includes both endpoints, but the end is **midnight** at the start of February 5. The row at 05:00
on the 5th is excluded. For a full day, include midnight at the start of that day and exclude midnight
the following day to avoid overlap.

### Filter readings within a value range {#filter-readings-within-a-value-range}

You can also filter tag values. This example selects TAG_0002 values greater than
12 and less than 15.

```sql
select * from tag where name = 'TAG_0002' and value > 12 and value < 15 and time between to_date('2018-02-01') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[2] row(s) selected.
```

<a id="tag-stat-axis-schema"></a>

### Per-tag statistics in `V$<TABLE>_STAT` {#per-tag-statistics-in-v-table-stat}

Creating a time-based TAG table named `TAG` also creates the per-sensor statistics view `V$TAG_STAT`.
The latest measurement time can differ from the measurement time of the last inserted row.

Distinguish tag name and axis statistics from value statistics for the third column marked SUMMARIZED.
STAT reflects background indexing and statistics processing, so also query the source with SELECT
when checking recent input. For exercises that require current statistics, run TABLE_FLUSH and
then INDEX_FLUSH to wait for processing.

{{< dbms_since "v8.7.0" >}} For a distance axis, use the dedicated distance STAT columns.

Axis-related column names and types depend on the TAG axis.

| TAG axis | Minimum and maximum axis values | Axis values at the minimum and maximum readings | Axis of the most recently inserted row | Axis statistic type |
|--------|--------------|----------------------|------------------|--------------|
| `DATETIME BASE TIME` | `MIN_TIME`, `MAX_TIME` | `MIN_VALUE_TIME`, `MAX_VALUE_TIME` | `RECENT_ROW_TIME` | `DATETIME` |
| `DOUBLE/LONG/ULONG BASE DISTANCE` | `MIN_DISTANCE`, `MAX_DISTANCE` | `MIN_VALUE_DISTANCE`, `MAX_VALUE_DISTANCE` | `RECENT_ROW_DISTANCE` | Original BASE DISTANCE type |

Both editions share `NAME`, `ROW_COUNT`, `MIN_VALUE` and `MAX_VALUE`. Cluster Edition adds `HOSTNAME VARCHAR(64)`
at the beginning of the schema.

#### BASE TIME STAT schema {#base-time-stat-schema}

Check the time statistics column names with `DESC` in machsql. For an SDK, see the column table just below.

```text
DESC v$tag_stat;
```

```text
[ COLUMN ]
----------------------------------------------------------------------------------------------------
NAME                                                        NULL?    TYPE                LENGTH
----------------------------------------------------------------------------------------------------
NAME                                                                 varchar             100
ROW_COUNT                                                            ulong               20
MIN_TIME                                                             datetime            31
MAX_TIME                                                             datetime            31
MIN_VALUE                                                            double              17
MIN_VALUE_TIME                                                       datetime            31
MAX_VALUE                                                            double              17
MAX_VALUE_TIME                                                       datetime            31
RECENT_ROW_TIME                                                      datetime            31
```

Without SUMMARIZED on the third column, the view does not store value statistics (MIN_VALUE, MAX_VALUE,
MIN_VALUE_TIME and MAX_VALUE_TIME).

The view reports the following statistics.

|Column name|Information|
|--|--|
|NAME|Name corresponding to the tag ID|
|ROW_COUNT|Row count|
|MIN_TIME|Earliest BASETIME for this tag ID|
|MAX_TIME|Latest BASETIME for this tag ID|
|MIN_VALUE|Minimum SUMMARIZED column value for this tag ID|
|MIN_VALUE_TIME|BASETIME of the row containing MIN_VALUE|
|MAX_VALUE|Maximum SUMMARIZED column value for this tag ID|
|MAX_VALUE_TIME|BASETIME of the row containing MAX_VALUE|
|RECENT_ROW_TIME|BASETIME of the last inserted row|

The next statistics exercise uses a different table from the earlier 20-row example. You see only
the following two tags. The previous TAG_0001 and TAG_0002 stay out of these statistics.

1. With a SUMMARIZED column

```sql
CREATE TAG TABLE ch5_stat_time (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED);
```

```sql
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-12'), 10);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-13'), 10);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-14'), 20);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-11'), 5);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-12'), 100);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-11'), 200);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-10'), 50);
```

```sql
EXEC TABLE_FLUSH(ch5_stat_time);
EXEC INDEX_FLUSH(ch5_stat_time);
SELECT * FROM v$ch5_stat_time_stat ORDER BY name;
```

```text
NAME                                                                              ROW_COUNT            MIN_TIME                        MAX_TIME                        MIN_VALUE
---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
MIN_VALUE_TIME                  MAX_VALUE                   MAX_VALUE_TIME                  RECENT_ROW_TIME
---------------------------------------------------------------------------------------------------------------------------------
tag-0                                                                             4                    2021-08-11 00:00:00 000:000:000 2021-08-14 00:00:00 000:000:000 5
2021-08-11 00:00:00 000:000:000 20                          2021-08-14 00:00:00 000:000:000 2021-08-11 00:00:00 000:000:000
tag-1                                                                             3                    2022-08-10 00:00:00 000:000:000 2022-08-12 00:00:00 000:000:000 50
2022-08-10 00:00:00 000:000:000 200                         2022-08-11 00:00:00 000:000:000 2022-08-10 00:00:00 000:000:000
[2] row(s) selected.
```

The last inserted row for `tag-0` was measured on **August 11**. The latest measurement was 20
on August 14. Distinguish arrival order from measurement order.

| Tag | Reading count | Latest measurement time `MAX_TIME` | Time of the last inserted reading `RECENT_ROW_TIME` |
|---|---:|---|---|
| `tag-0` | 4 | August 14, 2021 | August 11, 2021 |
| `tag-1` | 3 | August 12, 2022 | August 10, 2022 |

2. Without a SUMMARIZED column

```sql
CREATE TAG TABLE other_tag (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE);
```

```text
Executed successfully.
```

```sql
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-12'), 10);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-13'), 10);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-14'), 20);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-11'), 5);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-12'), 100);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-11'), 200);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-10'), 50);
```

```sql
EXEC TABLE_FLUSH(other_tag);
EXEC INDEX_FLUSH(other_tag);
SELECT * FROM v$other_tag_stat ORDER BY name;
```

```text
NAME                                                                              ROW_COUNT            MIN_TIME                        MAX_TIME                        MIN_VALUE
---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
MIN_VALUE_TIME                  MAX_VALUE                   MAX_VALUE_TIME                  RECENT_ROW_TIME
---------------------------------------------------------------------------------------------------------------------------------
tag-0                                                                             4                    2021-08-11 00:00:00 000:000:000 2021-08-14 00:00:00 000:000:000 NULL
NULL                            NULL                        NULL                            2021-08-11 00:00:00 000:000:000
tag-1                                                                             3                    2022-08-10 00:00:00 000:000:000 2022-08-12 00:00:00 000:000:000 NULL
NULL                            NULL                        NULL                            2022-08-10 00:00:00 000:000:000
[2] row(s) selected.
```

The second table omits `SUMMARIZED`. Its observation count and time range match the first table,
but `MIN_VALUE`, `MAX_VALUE` and the timestamps for those values are NULL. You can still query
the original readings.

#### BASE DISTANCE STAT schema {#base-distance-stat-schema}

Distance-axis TAG statistics views expose distance values as numeric types.

```sql
CREATE TAG TABLE distance_sensor (
    name       VARCHAR(32) PRIMARY KEY,
    odometer_m DOUBLE BASE DISTANCE,
    value      DOUBLE SUMMARIZED
);

INSERT INTO distance_sensor VALUES('sensor', 20.5, 8);
INSERT INTO distance_sensor VALUES('sensor', 10.25, 3);
INSERT INTO distance_sensor VALUES('sensor', 30.75, 5);

EXEC TABLE_FLUSH(distance_sensor);
EXEC INDEX_FLUSH(distance_sensor);
```

The following schema is for a `DOUBLE BASE DISTANCE` table in Standard Edition.

```text
DESC V$DISTANCE_SENSOR_STAT;
```

```text
[ COLUMN ]
----------------------------------------------------------------------------------------------------
NAME                                                        NULL?    TYPE                LENGTH
----------------------------------------------------------------------------------------------------
NAME                                                                 varchar             100
ROW_COUNT                                                            ulong               20
MIN_DISTANCE                                                         double              17
MAX_DISTANCE                                                         double              17
MIN_VALUE                                                            double              17
MIN_VALUE_DISTANCE                                                   double              17
MAX_VALUE                                                            double              17
MAX_VALUE_DISTANCE                                                   double              17
RECENT_ROW_DISTANCE                                                  double              17
```

The five distance statistics columns use the type of the original BASE DISTANCE column.

| BASE DISTANCE type | STAT column type | `DESC` length |
|--------------------|----------------|-------------|
| `DOUBLE` | `double` | 17 |
| `LONG` | `long` | 20 |
| `ULONG` | `ulong` | 20 |

```sql
SELECT name,
       row_count,
       min_distance,
       max_distance,
       min_value,
       min_value_distance,
       max_value,
       max_value_distance,
       recent_row_distance
  FROM V$DISTANCE_SENSOR_STAT
 WHERE name = 'sensor';
```

This sensor’s farthest measurement is at 30.75. The highest value occurs at 20.5. Compare the following
results to distinguish distance from the measured value.

| Value of interest | Result in the statistics view |
|---|---|
| Inspection range | `MIN_DISTANCE` 10.25, `MAX_DISTANCE` 30.75 |
| Lowest reading and location | `MIN_VALUE` 3, `MIN_VALUE_DISTANCE` 10.25 |
| Highest reading and location | `MAX_VALUE` 8, `MAX_VALUE_DISTANCE` 20.5 |
| Location of the last inserted reading | `RECENT_ROW_DISTANCE` 30.75 |

- `MIN_DISTANCE` and `MAX_DISTANCE` give the minimum and maximum distance for that statistics row.
- `MIN_VALUE_DISTANCE` and `MAX_VALUE_DISTANCE` give the distances where the `SUMMARIZED` column reached its minimum and maximum, respectively.
- `RECENT_ROW_DISTANCE` is the distance on the last inserted row. It need not be the farthest point.
- Without `SUMMARIZED`, `MIN_VALUE_DISTANCE` and `MAX_VALUE_DISTANCE` are `NULL`.

##### Query in Cluster Edition {#query-in-cluster-edition}

The next statement that queries `HOSTNAME` is **for Cluster Edition only**. Standard Edition has
no such column and returns `ERR-02056`. In Standard Edition, skip the first statement below and
inspect the preceding per-sensor result.

The Cluster Edition statistics view adds `HOSTNAME` and can return one statistics row per Warehouse.
Check the values by Warehouse first.

```sql
SELECT hostname, name, row_count,
       min_distance, max_distance,
       min_value, min_value_distance,
       max_value, max_value_distance,
       recent_row_distance
  FROM V$DISTANCE_SENSOR_STAT
 ORDER BY hostname, name;
```

You can group by tag name to aggregate row counts and distance boundaries.

```sql
SELECT name,
       SUM(row_count)     AS row_count,
       MIN(min_distance)  AS min_distance,
       MAX(max_distance)  AS max_distance
  FROM V$DISTANCE_SENSOR_STAT
 GROUP BY name;
```

{{< callout type="warning" >}}
Read the minimum and its distance from the same Warehouse row. The same applies to the maximum
and its distance. Aggregating each column independently can mix results from different Warehouses. `RECENT_ROW_DISTANCE`
is also local to each Warehouse. Its largest value does not identify the last inserted row across
the cluster.
{{< /callout >}}

##### 8.7.0 compatibility {#8-7-0-compatibility}

{{< dbms_version_status "changed" "v8.7.0" >}}

Old BASE DISTANCE statistics column names are not provided as aliases. Existing
tables also use the new schema after the 8.7.0 server restarts.

| Name before 8.7.0 | Name in 8.7.0 |
|-----------------|------------|
| `MIN_TIME` | `MIN_DISTANCE` |
| `MAX_TIME` | `MAX_DISTANCE` |
| `MIN_VALUE_TIME` | `MIN_VALUE_DISTANCE` |
| `MAX_VALUE_TIME` | `MAX_VALUE_DISTANCE` |
| `RECENT_ROW_TIME` | `RECENT_ROW_DISTANCE` |

BASE TIME TAG tables retain the `*_TIME DATETIME` schema.

### Scan direction hints {#scan-direction-hints}

Distinguish the scan direction along the axis from result ordering. In a reverse scan, the latest
value is the largest axis value. It can differ from the RECENT_ROW value in STAT, which refers
to the last inserted row. Add an application-defined criterion to order rows sharing an axis value.

```sql
SELECT *
  FROM tag
 WHERE name = 'TAG_0001'
 ORDER BY time
 LIMIT 10;

SELECT /*+ SCAN_FORWARD(tag) */ name, time, value
  FROM tag
 WHERE name = 'TAG_0001'
 LIMIT 10;

SELECT /*+ SCAN_BACKWARD(tag) */ name, time, value
  FROM tag
 WHERE name = 'TAG_0001'
 LIMIT 10;
```

See [TABLE_SCAN_DIRECTION](/dbms/reference/configuration/configuration/) for the
default direction without a hint.

## Query sensors by hierarchy {#query-sensors-by-hierarchy}

In Machbase 9.0 Standard Edition, find assets with a recursive CTE and read their sensor data.
When assets share a sensor, use `IN` for building totals and `JOIN` for per-asset results.

[Building sensor tutorial](/dbms/tables/tag/patterns-scenarios/#building-sensors)

## Cleanup {#cleanup}

```sql
DROP TABLE ch5_stat_time;
DROP TABLE distance_sensor;
DROP TABLE trip_tag;
DROP TABLE other_tag;
DROP TABLE tag;
```
