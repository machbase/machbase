---
type: dbms
title: Sample by a fractional rate with SAMPLING
weight: 10
toc: true
description: Use this hint to examine a distribution without transferring the full result. The rate does not fix the row count or time interval.
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/sampling-hint/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/sampling-hint/
---

{{< dbms_since >}}

Use `SAMPLING(0.01)` to retrieve about 1% of the source rows. For 100%, write the floating-point value `1.0` instead of integer `1`. You can also omit the hint to return the full result.

## Syntax {#syntax}

```text
SELECT /*+ SAMPLING(SamplingRate) */ col1, col2, ...
  FROM table_name
 WHERE ...;
```

| Parameter | Description |
|----------|------|
| `SamplingRate` | Floating-point fraction greater than 0 and at most 1 |

Multiply `SamplingRate` by 100 to express it as a percentage.

| SamplingRate | Sampling Percentage |
|--------------|-----------|
| `1.0` | 100% (all data) |
| `0.01` | 1% |
| `0.0001` | 0.01% |
| `0.00001` | 0.001% |

## Examples {#examples}

Read `TAG_99` from `tag(name, time, value)` in the [time-based TAG example](/dbms/sql/syntax/ddl-syntax/#examples). If the tag name column is `t_name`, replace `name` in both the SELECT list and WHERE.

```sql
-- Sample 1% from a range capped at 100,000 matching rows
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## Notes {#notes}

- `SamplingRate` specifies the sampling fraction. It does not set a time interval or a fixed number of rows.
- The number of rows returned can vary between executions. The specified sampling fraction does not guarantee an exact row count.
- A small data set or low sampling fraction can produce an empty result.
- When you combine sampling with `LIMIT` as above, the sample is taken from the rows within that limit. For example, `SAMPLING(0.5)` and `LIMIT 1000` sample about 50% from a range of at most 1,000 matching rows when enough data is available. Sampling does not continue until it has collected 1,000 rows.

## Related documentation {#related-documentation}

- [SUBSAMPLE](/dbms/sql/syntax/subsample-syntax/) selects original observations by target count or interval.
- [SAMPLE BY](/dbms/sql/syntax/sample-fill-syntax/) creates new aggregates for time buckets.
- [SELECT hints](/dbms/sql/syntax/select-hint-syntax/) lists all available hints.
- [ROLLUP syntax](/dbms/sql/syntax/rollup-syntax/) covers precise time-based aggregation.
