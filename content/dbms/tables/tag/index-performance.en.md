---
type: dbms
title: Choose an index for a TAG query
weight: 60
toc: true
description: Narrow the tag name and axis range first, then distinguish filters on values, metadata, and JSON paths.
nextstep: tables/tag/operations-lifecycle
aliases:
  - /dbms/tag-table-usage/index-performance/
  - /dbms-9.0/tag-table-usage/index-performance/
---

{{< dbms_since >}}

“Which sensors on line A exceeded 80?” and “Which sensors reported an alarm?” are different questions.
The first combines location and measurement. The second looks up `state` in each reading’s JSON
document. Check why the results differ, then compare the access paths for each predicate with `EXPLAIN`.

In the example, the 95.0 reading for `TEMP-02` appears in the alarm search but is excluded by the
location filter. Choose secondary indexes after checking that the predicates and ranges match your intent.

<a id="index-tuning-tag"></a>
<a id="original-85-tag-indexes"></a>

## Basic query paths {#basic-query-paths}

TAG tables automatically manage structures for queries by `PRIMARY KEY` tag
name and `BASETIME` or `BASEDISTANCE`. Applications should not depend on
generated system-object names or storage stages.

| Query condition | Tuning direction |
| --- | --- |
| Axis range of one tag | Specify both the tag name and axis range |
| Same time range for multiple tags | Limit time first and manage target tag count |
| Metadata attributes | Define TAG `METADATA` columns |
| Repeated time aggregation | Consider ROLLUP |
| Value-driven queries | Validate secondary value indexes with execution plans |

Broad queries without tag or axis limits read more data. Check `EXPLAIN` and
execution time with actual volumes instead of assuming constant speed.

## METADATA columns {#metadata-columns}

Use `METADATA` columns for attributes defined once per tag, such as installation location and device
type. Regular scalar METADATA columns have automatic search indexes. A JSON column has no automatic
index, so define indexes on the JSON paths you need. Numeric ARRAY metadata columns support neither
automatic nor explicit indexes. See [TAG metadata](/dbms/tables/tag/tag-metadata/) for details.

Putting time-series values or frequently changing status in METADATA obscures
update semantics. Depending on the value, consider TAG DATA columns, LOOKUP,
VOLATILE, or TRANSACTION tables (Standard Edition only).

<a id="secondary-indexes-on-value-columns-ref"></a>

## Secondary indexes on value columns {#secondary-indexes-on-value-columns}

For frequent value filters, consider an `INDEX_TYPE TAG` secondary index. Extra indexes raise ingestion
and storage costs. Compare representative queries before and after creating one.

Use an isolated environment where the example names are available. This exercise creates indexes
on values and JSON paths, checks the plans and removes the objects. The small sample verifies syntax
and results. It cannot establish a performance advantage.

```sql
CREATE TAG TABLE ch5_index_tag (
    name    VARCHAR(32) PRIMARY KEY,
    time    DATETIME BASETIME,
    value   DOUBLE,
    payload JSON
) METADATA (
    location VARCHAR(64)
);

INSERT INTO ch5_index_tag METADATA VALUES ('TEMP-01', 'LINE-A');
INSERT INTO ch5_index_tag METADATA VALUES ('TEMP-02', 'LINE-B');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'),
     10.0, '{"state":"normal"}');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'),
     90.0, '{"state":"alarm"}');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-02', TO_DATE('2026-01-01 00:02:00', 'YYYY-MM-DD HH24:MI:SS'),
     95.0, '{"state":"alarm"}');

CREATE INDEX idx_ch5_index_tag_value
    ON ch5_index_tag (value) INDEX_TYPE TAG;
CREATE INDEX idx_ch5_index_tag_json
    ON ch5_index_tag (payload->'$.state');

EXPLAIN SELECT name, time, value
  FROM ch5_index_tag
 WHERE name = 'TEMP-01'
   AND time BETWEEN TO_DATE('2026-01-01', 'YYYY-MM-DD')
                AND TO_DATE('2026-01-02', 'YYYY-MM-DD')
   AND value > 80.0;

SELECT name, value FROM ch5_index_tag
 WHERE location = 'LINE-A' AND value > 80.0
 ORDER BY name, time;
SELECT name, value FROM ch5_index_tag
 WHERE payload->'$.state' = 'alarm'
 ORDER BY name, time;

DROP INDEX idx_ch5_index_tag_json;
DROP INDEX idx_ch5_index_tag_value;
DROP TABLE ch5_index_tag;
```

The first SELECT returns one reading, 90.0 for TEMP-01. The second returns 90.0 for TEMP-01 and
95.0 for TEMP-02. Verify identical query results before and after index creation. At production
scale, compare ingestion cost and index size alongside query time.

Match JSON path result types to comparison value types, and use `EXPLAIN`
to check whether the intended path uses an index.

## Tuning methods that do not apply {#tuning-methods-that-do-not-apply}

- Do not create separate indexes on TAG axis columns.
- Do not apply the LOG `MINMAX_CACHE_SIZE` setting to TAG value columns.
- Consider ROLLUP for repeated broad-period aggregation instead of relying
  only on secondary indexes.

See the [SQL Syntax Reference](/dbms/sql/syntax/) for index syntax
and [Query Tuning](/dbms/operations/tuning/performance-query-tuning/) for
measurement and tuning procedures.
