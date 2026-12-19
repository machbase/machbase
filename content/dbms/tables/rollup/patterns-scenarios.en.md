---
type: dbms
title: Compare temperature and pressure by interval
weight: 120
toc: true
description: Aggregate tags with different units separately. Check for overlap where recent readings meet historical ROLLUP data.
nextstep: troubleshooting/rollup
aliases:
  - /dbms/tag-rollup-usage/patterns-scenarios/
  - /dbms-9.0/tag-rollup-usage/patterns-scenarios/
---

{{< dbms_since >}}

During one minute, sensors record temperatures of 20°C and 22°C and a pressure of 1.02 bar. The
report should show a mean temperature of **21°C** and a mean pressure of **1.02 bar**. Group by
name and check sensor units to avoid adding quantities of different kinds.

The sample data uses a fixed date. Use that date in your query too. Changing the filter to the
last 5 minutes can produce an empty result depending on when you run it.

<a id="storage-sensor-data-rollup"></a>

## Source data and interval statistics by sensor {#source-data-and-interval-statistics-by-sensor}

Keep averages separate for different units even when two sensors report at the same instant. This
independent exercise manages current units in metadata and queries aggregates by tag.

### 1. Create and insert {#1-create-and-insert}

```sql
CREATE TAG TABLE ch6_scenario (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
) METADATA (unit VARCHAR(16));
INSERT INTO ch6_scenario METADATA VALUES ('TEMP_01', 'celsius');
INSERT INTO ch6_scenario METADATA VALUES ('PRESS_01', 'bar');
INSERT INTO ch6_scenario VALUES ('TEMP_01', TO_DATE('2026-01-01 10:00:00'), 20);
INSERT INTO ch6_scenario VALUES ('TEMP_01', TO_DATE('2026-01-01 10:00:30'), 22);
INSERT INTO ch6_scenario VALUES ('PRESS_01', TO_DATE('2026-01-01 10:00:00'), 1.02);
CREATE ROLLUP ch6_scenario_ru ON ch6_scenario(value) INTERVAL 1 MIN;
EXEC TABLE_FLUSH(ch6_scenario);
ALTER ROLLUP ch6_scenario_ru FORCE;
```

If you create a ROLLUP after ingestion, it initially aggregates the remaining source data. Check
progress separately, as creating the ROLLUP can finish before that aggregation does.

### 2. Check results {#2-check-results}

```sql
SELECT name, unit FROM ch6_scenario METADATA ORDER BY name;
SELECT name, DATE_TRUNC('minute', time) AS bucket, COUNT(value), AVG(value)
  FROM ch6_scenario GROUP BY name, bucket ORDER BY name, bucket;
SELECT name, rollup('min', 1, time) AS bucket, COUNT(value), AVG(value)
  FROM ch6_scenario GROUP BY name, bucket ORDER BY name, bucket;
```

In machsql, use the command below to check how far aggregation lags. In an SDK, skip this command
and query [V$ROLLUP](/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup).

```text
SHOW ROLLUPGAP;
```

TEMP_01 has 2 samples averaging 21°C. PRESS_01 has 1 sample averaging 1.02 bar. A metadata query
shows the current unit. Changes in a unit over time are not automatically tracked.

### 3. Inspect individual observations {#3-inspect-individual-observations}

If the unit has changed, do not interpret historical aggregates using only the current unit from [METADATA](/dbms/tables/tag/tag-metadata/).

```sql
SELECT name, time, value FROM ch6_scenario
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 10:00:00')
   AND time < TO_DATE('2026-01-01 10:01:00')
 ORDER BY time;
```

The original readings are 20 and 22. Their average of 21 cannot recover either individual value
or the order of arrival.

### 4. Clean up {#4-clean-up}

```sql
DROP ROLLUP ch6_scenario_ru;
DROP TABLE ch6_scenario;
```

<a id="use-cases-rollup"></a>

## ROLLUP examples by workload {#rollup-examples-by-workload}

| Requirement | Design to check |
|---|---|
| Statistics for valid readings | Keep the same filters and candidate hints when comparing with the source |
| OHLC | FIRST/LAST in an extended ROLLUP or reaggregation with auxiliary timestamps in a Custom ROLLUP |
| Multiple-sensor comparison | Use each tag’s unit and identical bucket widths and query ranges |
| Consumption from cumulative meters | Use differences at boundaries and define rules for resets, replacements and gaps. Distinguish these from sample averages. |
| Availability | Distinguish sample ratios from time ratios and define how to handle missing intervals |
| Combining recent source data with long-term aggregates | Split the ranges without overlap where aggregation is known to be complete |

When combining raw and ROLLUP results with UNION ALL, check for overlaps or gaps at the boundary
and for unequal sample counts. Avoid assuming a fixed delay such as “the latest 2 minutes are always
unaggregated.” To merge partial results into an average, pass along both sums and counts of valid values.

Complete feature exercises are available for [Conditional](/dbms/tables/rollup/conditional-rollup/),
[Extension](/dbms/tables/rollup/extension-rollup/), [JSON](/dbms/tables/rollup/json-summarized-rollup/), and
[Custom](/dbms/tables/rollup/custom-rollup/) ROLLUP. If problems arise, first check state and semantics using the
[Diagnostic Sequence](/dbms/troubleshooting/rollup/).
