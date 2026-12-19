---
type: dbms
title: Join LOOKUP sensors to TAG and LOG data
weight: 50
toc: true
description: Link a reading of 23.5 to an active sensor in Seoul and find out why unregistered or inactive sensors disappear.
nextstep: tables/lookup/index-performance
aliases:
  - /dbms/lookup-table-usage/query-analysis/
  - /dbms-9.0/lookup-table-usage/query-analysis/
---

{{< dbms_since >}}

There are two measurements, but joining to the list of active sensors returns only one. `TEMP-02`
also sent a reading. Its inactive status in the reference table excludes it from the filtered result.

| Sensor | Reference location and state | TAG value | Included in the final join |
|---|---|---:|---|
| `TEMP-01` | Seoul · `ACTIVE` | 23.5 | Example |
| `TEMP-02` | Busan · `INACTIVE` | 19.0 | No |

<a id="original-85-querying-data"></a>

## Prepare example data {#prepare-example-data}

Prepare the following LOOKUP and TAG tables.

```sql
CREATE LOOKUP TABLE ch9_query_master (
    sensor_id VARCHAR(32) PRIMARY KEY,
    site      VARCHAR(32),
    unit      VARCHAR(16),
    status    VARCHAR(16)
);

INSERT INTO ch9_query_master VALUES ('TEMP-01', 'SEOUL', 'C', 'ACTIVE');
INSERT INTO ch9_query_master VALUES ('TEMP-02', 'BUSAN', 'C', 'INACTIVE');

CREATE TAG TABLE ch9_query_data (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch9_query_data VALUES ('TEMP-01', TO_DATE('2026-01-01 00:00:00'), 23.5);
INSERT INTO ch9_query_data VALUES ('TEMP-02', TO_DATE('2026-01-01 00:00:00'), 19.0);
```

<a id="query-lookup-primary-key"></a>

## PRIMARY KEY lookups {#primary-key-lookups}

Use a `PRIMARY KEY` predicate for single-row queries.

```sql
SELECT sensor_id, site, unit, status
FROM ch9_query_master
WHERE sensor_id = 'TEMP-01';
```

<a id="query-lookup-condition"></a>

## Queries with general predicates {#queries-with-general-predicates}

This time, search by installation location and operating status without specifying a name. One
sensor in Seoul, `TEMP-01`, matches.

```sql
SELECT sensor_id, site, unit
FROM ch9_query_master
WHERE site = 'SEOUL'
  AND status = 'ACTIVE';
```

Indexes can be added to frequently used ordinary predicate columns. For design and creation, see
[Indexes](/dbms/tables/lookup/index-performance/).

<a id="query-lookup-join"></a>

<a id="join-with-tag-and-log-tables-ref"></a>

## JOIN with TAG and LOG tables {#join-with-tag-and-log-tables}

LOOKUP tables commonly add descriptive information to source data in TAG or LOG tables.

```sql
SELECT d.name, m.site, m.unit, d.time, d.value
FROM ch9_query_data d
JOIN ch9_query_master m ON d.name = m.sensor_id
WHERE m.status = 'ACTIVE';
```

The last join returns `TEMP-01`, its location `SEOUL`, unit `C`, original timestamp and value 23.5.
The [LOG and LOOKUP join](/dbms/tables/log/query-analysis/#original-85-simple-join) also
omits devices missing from the reference table. To retain unregistered rows, see the [LEFT JOIN example](/dbms/tables/transaction/join-relational-query/#join-design-rdb)
with the source on the left.

Changing a status in the reference table can affect future queries of past measurements. [Changing a threshold](/dbms/tables/lookup/patterns-scenarios/#lookup-pattern-threshold)
demonstrates the same effect.

<a id="query-lookup-analysis-pattern"></a>

## Analysis patterns {#analysis-patterns}

Keep reference values for analysis in LOOKUP. The following examples show how these values relate
to the source data.

| Pattern | Description |
|------|------|
| Code translation | Convert status codes, alarm codes, and device types to labels |
| Reference-value comparison | JOIN readings with the threshold table to check for violations |
| Grouping criteria | Provide aggregation keys such as location, department, or line |
| Current settings | Apply settings that change during operation at query time |

Similarly, join a threshold LOOKUP table with source TAG data to detect values above a threshold.
Restrict large TAG or LOG time ranges before joining.

```sql
DROP TABLE ch9_query_data CASCADE;
DROP TABLE ch9_query_master;
```

<a id="query-lookup-performance"></a>

## Query performance criteria {#query-performance-criteria}

- Use `PRIMARY KEY` or indexed columns for single-row lookups and join keys.
- Consider secondary indexes for ordinary columns frequently used in predicates.
- Narrow the source time range before joining large source datasets.
- Store reference data in LOOKUP and long-term source data in TAG or LOG.
