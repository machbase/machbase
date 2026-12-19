---
type: dbms
title: ROLLUP for a JSON path or an entire document
weight: 80
toc: true
description: Average the two numeric samples in three documents. Distinguish a JSON field containing null from a SQL NULL input.
nextstep: tables/rollup/custom-rollup
aliases:
  - /dbms/tag-rollup-usage/json-summarized-rollup/
  - /dbms-9.0/tag-rollup-usage/json-summarized-rollup/
---

{{< dbms_since >}}

A device sent three JSON documents, but only two contain a number at `metric`. Distinguish the
document count from the number of values used in the average.

| Measurement time | Input value | Stored document | Included in the `metric` average |
|---|---|---|---|
| 00:00:00 | Document containing the number 10 | Example | 10 |
| 00:00:10 | Document containing the number 20 | Example | 20 |
| 00:00:20 | Document whose `metric` is JSON `null` | Example | Excluded |
| 00:00:30 | SQL NULL for the whole document | [Insert rejected](#json-column-null) | Excluded |

After inserting the first three rows, the [whole-document aggregate](#json-rollup-count) counts **3**
documents. The `metric` path has **2 numeric values**, so the average is (10 + 20) ÷ 2 = **15**.

<a id="json-summarized-rollup"></a>

## JSON path and whole-document aggregation {#json-path-and-whole-document-aggregation}

JSON path ROLLUP aggregates numeric values at a specified path. Full-document ROLLUP maintains
statistics for numeric paths in a JSON SUMMARIZED column. Do not treat missing paths, JSON null, SQL
NULL, and arrays as equivalent samples.

## Preparation {#preparation}

```sql
CREATE TAG TABLE ch6_json (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value JSON SUMMARIZED
);
CREATE ROLLUP ch6_json_metric ON ch6_json(value.metric) INTERVAL 1 MIN;
CREATE ROLLUP ch6_json_whole ON ch6_json(value) INTERVAL 1 MIN;
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:00'),
    '{"metric":10,"nested":{"x":2},"status":"OK","items":[1,2]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:10'),
    '{"metric":20,"nested":{"x":4},"status":"WARN","items":[3,4]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:20'),
    '{"metric":null,"status":false}');
EXEC TABLE_FLUSH(ch6_json);
ALTER ROLLUP ch6_json_metric FORCE;
ALTER ROLLUP ch6_json_whole FORCE;
```

<a id="json-column-null"></a>

### Distinguish JSON null from SQL NULL {#distinguish-json-null-from-sql-null}

The third document is `{"metric":null,"status":false}`. It is stored because the document itself
exists. Only the numeric aggregate for the `metric` path excludes it.

This **optional exercise demonstrates a failure**. In Machbase 9.0, inserting SQL NULL into the `value JSON SUMMARIZED`
column defined above raises `ERR-01345`. The source stays at three rows, so skipping this statement
leaves all later results unchanged.

```sql
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), NULL);
```

See the [TRANSACTION backup and restore example](/dbms/operations/admin/backup-restore-mount/#backup-practice)
to compare SQL NULL with JSON `null` stored in a regular JSON column.

## Compare path aggregates {#compare-path-aggregates}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(JSON_EXTRACT_DOUBLE(value, '$.metric')),
       AVG(JSON_EXTRACT_DOUBLE(value, '$.metric'))
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket,
       COUNT(value.metric), AVG(value.metric)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket, AVG(value->'$.metric')
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

The valid numbers at `metric` are 10 and 20, giving an average of 15. `value.metric` and `value->'$.metric'`
refer to the same path. Selecting a specific array element by path does not cause the whole-document
aggregate to expand arrays automatically. For example, you can declare `value.items[0]."metric-id"`
after checking that your JSON documents have this structure and contain numeric samples there.

<a id="json-rollup-count"></a>

## Whole-document aggregation and COUNT {#whole-document-aggregation-and-count}

```sql
SELECT COUNT(*) AS raw_rows, COUNT(value) AS raw_documents FROM ch6_json;

SELECT /*+ ROLLUP_TABLE(ch6_json_whole) */
       rollup('min', 1, time) AS bucket,
       COUNT(value), AVG(value), MIN(value), MAX(value), SUM(value)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

| Aggregate target | Result | Interpretation |
|---|---:|---|
| Source `COUNT(*)` | 3 | Three rows stored successfully |
| Source `COUNT(value)` | 3 | All three rows have JSON documents |
| Whole-document ROLLUP `COUNT(value)` | 3 | Sum of stored document counts |
| ROLLUP `COUNT(value.metric)` on the `metric` path | 2 | Two documents with a number at that path |

Do not use the total document count as the denominator for a specific path. Treating JSON `null`
as zero would give an incorrect average of 10.

AVG returns 15 for metric and 3 for nested.x. Each path uses its own valid numeric samples. Numeric
aggregates exclude strings, booleans, JSON nulls and arrays. Nonnumeric paths can appear as null
or be omitted. When comparing JSON, allow for different key orders in serialization. Test documents
that have no numeric paths separately.

JSON path and full-document aggregation use different candidate modes. Do not assume forcing a
ROLLUP from another mode with a hint gives equivalent results. Invalid JSON causes an ingestion
error.

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_json_whole;
DROP ROLLUP ch6_json_metric;
DROP TABLE ch6_json;
```
