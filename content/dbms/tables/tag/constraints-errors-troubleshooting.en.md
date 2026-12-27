---
type: dbms
title: Diagnose TAG update and statistics errors
weight: 80
toc: true
description: Check WHERE and SET when an UPDATE fails and identify the STAT columns available on a distance axis.
nextstep: tables/tag/tag-data-update-correction
aliases:
  - /dbms/tag-table-usage/constraints-errors-troubleshooting/
  - /dbms/troubleshooting/update-delete/
  - /dbms-9.0/tag-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/troubleshooting/update-delete/
---

{{< dbms_since >}}

If you have an error, find your symptom below. Before broadening the correction range and retrying,
verify the selected names and row count with the same predicate.

| Symptom | First checks |
|---|---|
| `UPDATE` predicate rejected | Check that the [WHERE clause](#rejected-condition-tag-data-update-where) specifies both the tag and BASETIME |
| `ERR-02190` when binding the name and time | Check [parameters and server version](#tag-bind-error), then bind using the SDK |
| Predicate accepted but a column cannot be updated | Check DATA and METADATA in [SET targets](#column-error-tag-data-update-set) |
| Time statistics columns missing on a distance axis | Check the [STAT schema for each axis](#tag-stat-distance-schema-error) and version |
| Check late ingestion, tag counts and Cluster support | See [Restrictions and precautions](#limitations-tag) |

The UPDATE exercises require Standard Edition. Create these tables first and run
valid SQL separately from intentional failures. Do not include failure examples
in a normal script. Do not delete existing objects with conflicting names.

```sql
CREATE TAG TABLE ch5_error_time (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    status INTEGER
) METADATA (location VARCHAR(64));
INSERT INTO ch5_error_time METADATA VALUES ('sensor-01', 'zone-1');
INSERT INTO ch5_error_time METADATA VALUES ('sensor-02', 'zone-2');
INSERT INTO ch5_error_time VALUES
    ('sensor-01', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 0);
INSERT INTO ch5_error_time VALUES
    ('sensor-02', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 0);
CREATE TAG TABLE ch5_error_distance (
    name VARCHAR(64) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value DOUBLE SUMMARIZED
);
```

<a id="rejected-condition-tag-data-update-where"></a>

## TAG DATA UPDATE errors in WHERE conditions {#tag-data-update-errors-in-where-conditions}

WHERE must include both tag selection and BASETIME predicates. Ambiguous or
unsupported conditions cause UPDATE to fail.

{{< callout type="warning" >}}
**Required Predicates**

Specify both a tag predicate such as `WHERE name ...` and a BASETIME predicate
such as `time ...`. Full UPDATE without conditions, tag-only UPDATE, and
time-only UPDATE are not allowed.
{{< /callout >}}

### Symptoms {#symptoms}

Each of the following UPDATE statements fails.

```sql
-- No time predicate
UPDATE ch5_error_time SET value = 99.9
WHERE name = 'sensor-01';

-- No tag predicate
UPDATE ch5_error_time SET value = 99.9
WHERE time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- Uses OR
UPDATE ch5_error_time SET value = 99.9
WHERE name = 'sensor-01'
   OR name = 'sensor-02';
```

### Cause {#cause}

Conditions that cannot clearly restrict target tags and the time range are rejected.

| Predicate | Supported |
|-----------|:--------:|
| `name = 'sensor-01' AND time >= ...` | O |
| `name IN ('sensor-01', 'sensor-02') AND time BETWEEN ...` | O |
| `name LIKE 'sensor-%' AND time < ...` | O |
| Only `value > 10` | X |
| Only `name = 'sensor-01'` | X |
| Only `time >= ...` | X |
| `OR`, subqueries, aggregate predicates | X |

### Resolution {#resolution}

Specify both tag and time predicates.

```sql
UPDATE ch5_error_time
   SET value = 99.9
 WHERE name = 'sensor-01'
   AND time = TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');

UPDATE ch5_error_time
   SET status = 1
 WHERE name IN ('sensor-01', 'sensor-02')
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time <  TO_DATE('2026-07-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

<a id="tag-bind-error"></a>

### When NAME or TIME binding fails with `ERR-02190` {#when-name-or-time-binding-fails-with-err-02190}

Starting with Machbase 8.7.0, Standard Edition supports bind parameters for NAME and BASETIME predicate
values as shown below.

```sql
UPDATE ch5_error_time
   SET value = ?
 WHERE name = ?
   AND time = ?;
```

If you specified both the tag and BASETIME predicates and still receive `ERR-02190: Invalid UPDATE/DELETE condition. Specify it as (primary key column) = (value)`,
check the server version. Older releases do not support NAME/TIME binding for TAG data UPDATE.
Upgrade to 8.7.0 or later. For named markers, also use an 8.7.0 SDK with the named-parameter API.

Prepare the `?` example and bind its values using an SDK. Running it in machsql without values
cannot reproduce the example. Rebind every SET, NAME and TIME value each time you reuse the prepared
statement. See [TAG data UPDATE binding](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)
for marker rules.

Before a bulk UPDATE, run `SELECT COUNT(*)` with the same WHERE clause to check how many rows will change.

<a id="column-error-tag-data-update-set"></a>

## Invalid SET target columns in TAG DATA UPDATE {#invalid-set-target-columns-in-tag-data-update}

SET can target only actual DATA columns. PRIMARY KEY, BASETIME, and metadata
columns raise errors as SET targets.

{{< callout type="warning" >}}
**SET Targets**

`value` and user DATA columns can be updated. `name`, `time`, and columns in the
METADATA block cannot be SET targets in TAG data UPDATE.
{{< /callout >}}

### Symptoms {#symptoms-2}

```sql
-- Updating the PRIMARY KEY column (name) fails.
UPDATE ch5_error_time
   SET name = 'new-sensor'
 WHERE name = 'old-sensor'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- Updating the BASETIME column (time) fails.
UPDATE ch5_error_time
   SET time = NOW
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- Changing a metadata column through a DATA UPDATE fails.
UPDATE ch5_error_time
   SET location = 'zone-2'
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

### UPDATE support by column type {#update-support-by-column-type}

| Column type | Description | data UPDATE |
|-----------|------|:-----------:|
| PRIMARY KEY (`name`) | Unique tag identifier | X |
| BASETIME (`time`) | Time-series timestamp | X |
| DATA (`value`, auxiliary columns) | Actual reading | O |
| `SUMMARIZED` DATA column | Column with statistics | O |
| Metadata column | Tag attribute in METADATA | X |

### Resolution {#resolution-2}

Use ordinary UPDATE for DATA values.

```sql
UPDATE ch5_error_time
   SET value = 99.9,
       status = 1
 WHERE name = 'sensor-01'
   AND time = TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

Use separate syntax for metadata.

```sql
UPDATE ch5_error_time METADATA
   SET location = 'zone-2'
 WHERE name = 'sensor-01';
```

To change a tag name or time axis, insert data with the new `name`/`time`, then
delete the original data according to operational policy.

<a id="tag-stat-distance-schema-error"></a>

## BASE DISTANCE TAG STAT column errors {#base-distance-tag-stat-column-errors}

Machbase 8.7.0 introduced numeric axis columns with distance-specific names in `V$<TABLE>_STAT`
views for BASE DISTANCE TAG tables. Pre-upgrade SQL using `MIN_TIME`, `MAX_TIME` or `RECENT_ROW_TIME`
may report a missing column.

### Symptoms {#symptoms-3}

- Existing `*_TIME` columns cannot be queried in BASE DISTANCE statistics after upgrade.
- Older servers may interpret distances as `DATETIME`, displaying meaningless dates.
- In Cluster Edition, a leading `HOSTNAME` column shifts later columns if you read the result in Standard Edition column order.

### Diagnosis {#diagnosis}

Use machsql to check both the table axis and the actual statistics view schema.

```text
DESC ch5_error_distance;
DESC V$CH5_ERROR_DISTANCE_STAT;
```

For BASE DISTANCE, `MIN_DISTANCE`, `MAX_DISTANCE`, `MIN_VALUE_DISTANCE`,
`MAX_VALUE_DISTANCE`, and `RECENT_ROW_DISTANCE` should use the original distance
type. Cluster adds `HOSTNAME VARCHAR(64)` as the first column.

### Resolution {#resolution-3}

1. Replace old `*_TIME` SQL names with corresponding `*_DISTANCE` names.
2. In the SDK, specify the actual distance type for the axis value, one of `DOUBLE`, `LONG` or `ULONG`.
3. Read Cluster results by column name or verify the order including `HOSTNAME`.
4. BASE TIME TAG queries retain the existing `*_TIME DATETIME` schema.

See [Statistics views by TAG](/dbms/tables/tag/query-analysis/#tag-stat-axis-schema) for
the full column mapping and Cluster Edition aggregation precautions.

<a id="limitations-tag"></a>

## Constraints and precautions {#constraints-and-precautions}

<a id="feature-support-ref"></a>

### Feature support {#feature-support}

| Feature | Status |
|------|------|
| Time-series DATA UPDATE | Supported in Standard Edition when both tag and BASETIME predicates are present |
| Metadata UPDATE | Supported (`UPDATE ... METADATA`) |
| DELETE | Supported (`BEFORE`, tag/axis predicates, or full deletion) |
| Multiple PRIMARY KEY columns | Unsupported. Only one column is allowed. |
| BASETIME and BASEDISTANCE together | Unsupported |
| ALTER ADD/DROP on ordinary TAG DATA columns | Unsupported |
| ALTER ADD/DROP on TAG METADATA columns | Supported in Standard Edition |

### Tag count limits {#tag-count-limits}

- System settings limit the number of tags per TAG table.
- More tags increase tag-index and metadata memory use. Measure query and ingestion
  performance with production-scale data.
- Reuse a tag name for repeated measurements of one subject. A unique name per record is a design pitfall. See [One table per sensor](/dbms/schema-design/table-types-patterns-type-anti/#per-sensor-create).

<a id="late-arrivals-ref"></a>

### Late arrivals {#late-arrivals}

- Within the supported time range, the BASETIME column accepts earlier timestamps.
- Measure ingestion rates and query performance separately for workloads with
  substantial late-arriving data.

### Cluster Edition support {#cluster-edition-support}

Cluster Edition supports TAG tables.

However, TAG data UPDATE is Standard Edition only and is not supported in Cluster.

### Summary {#summary}

```
TAG table = sensor name (PK) + time or distance axis + measurements
- INSERT/APPEND: O
- UPDATE requires a tag and BASETIME condition for DATA in Standard Edition. Use separate SQL for METADATA.
- DELETE  O (BEFORE or a tag and axis condition)
- METADATA  O (separate attributes with UPDATE support)
```

---

**Read Next**
- [TRANSACTION Table Design](/dbms/tables/transaction/)

### Metadata changes that fail {#metadata-conflict}

If `UPDATE ... METADATA` raises `ERR-02031` during `TABLE_REFRESH` or a metadata column addition or drop, retry the update once that operation ends.
A duplicate automatic index name `_<TAG>_META_<COLUMN>` raises `ERR-02058` before the column is added. The table remains available. Resolve the name conflict and retry.
If reads are also blocked, follow the [recovery steps by error](/dbms/sql/syntax/execute-procedure-syntax/#refresh-recovery).

## Clean up the exercise {#clean-up-the-exercise}

Verify successful changes with SELECT, then remove only the exercise tables.

```sql
SELECT name, time, value, status FROM ch5_error_time ORDER BY name, time;
DROP TABLE ch5_error_time;
DROP TABLE ch5_error_distance;
```
