---
type: dbms
title: Query LOOKUP JSON and update matching rows
weight: 120
toc: true
description: Select sensor units, alarm levels, and thresholds, compare numbers, and decide which fields deserve their own columns.
nextstep: tables/lookup/predicate-update-delete
aliases:
  - /dbms/lookup-table-usage/json-column-query/
  - /dbms-9.0/lookup-table-usage/json-column-query/
---

{{< dbms_since >}}

When settings vary by device, store shared fields such as sensor ID and location in regular columns
and the detailed settings in JSON. Read the following three values from the settings document for `TEMP-01`.

| Value needed | Path | Comparison |
|---|---|---|
| Unit | `$.unit` | Equal to the string `celsius` |
| Alarm level | `$.level` | Integer greater than or equal to 3 |
| Upper limit | `$.threshold.high` | Floating-point value above 80.0 |

Keep the primary key in a separate column. You can [extract numbers by path](#design-column-lookup-json),
but if you need an index on a frequently used path, [move its value into a regular column](#lookup-json-design-criteria).

<a id="condition-query-lookup-json"></a>

## Query JSON in LOOKUP with predicates {#query-json-in-lookup-with-predicates}

LOOKUP supports `JSON` for ordinary columns. Use JSON columns to store flexible attributes alongside
reference data.

```sql
CREATE LOOKUP TABLE ch9_json (
    sensor_id VARCHAR(80) PRIMARY KEY,
    location  VARCHAR(200),
    config    JSON
);

INSERT INTO ch9_json VALUES (
    'TEMP-01',
    'factory1',
    '{"unit":"celsius","level":3,"threshold":{"high":90.0}}'
);

SELECT sensor_id, config
FROM ch9_json
WHERE config->'$.unit' = 'celsius';
```

<a id="design-column-lookup-json"></a>

## Type-specific JSON predicates {#type-specific-json-predicates}

Use type-specific JSON extraction functions to compare numeric values as numbers.

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') >= 3
  AND JSON_EXTRACT_DOUBLE(config, '$.threshold.high') > 80.0;
```

You can also inspect the JSON structure itself.

```sql
SELECT sensor_id
FROM ch9_json
WHERE JSON_IS_VALID(config) = 1
  AND JSON_TYPEOF(config, '$.threshold') = 'Object';
```

Each predicate above returns one row for `TEMP-01`. The temperature unit is `celsius`, the alarm
level is 3 and the upper limit is the number 90.0 inside the `threshold` object.

<a id="lookup-json-serialized-string"></a>

## PRIMARY KEY restriction {#primary-key-restriction}

LOOKUP can store JSON columns, but JSON cannot be a `PRIMARY KEY`. Use a stable ordinary type such
as `INTEGER`, `LONG`, or `VARCHAR` for row identifiers.

This statement demonstrates an error. If `ERR-02252` occurs, check the type of the primary key
column. To continue the successful exercise, skip the statement and use the definition of `ch9_json_ok` below.

```sql
-- This fails because a JSON column cannot be the PRIMARY KEY.
CREATE LOOKUP TABLE ch9_json_bad (
    config JSON PRIMARY KEY,
    note   VARCHAR(80)
);
```

```sql
-- Use a separate identifier as the PRIMARY KEY.
CREATE LOOKUP TABLE ch9_json_ok (
    sensor_id VARCHAR(80) PRIMARY KEY,
    config    JSON,
    note      VARCHAR(80)
);
```

<a id="lookup-json-design-criteria"></a>

## Design criteria {#design-criteria}

| Situation | Recommended approach |
|------|----------|
| Values frequently used in joins/searches | Separate columns |
| Flexible attributes that differ by device | JSON column |
| Numeric predicate queries | Extract into ordinary numeric columns |
| primary key | Use a stable identifier column |
| Frequent path queries | Extract into separate columns |

Dedicated JSON path indexes are unsupported. For frequent predicates, first consider extracting the
values into separate indexed columns.

```sql
CREATE LOOKUP TABLE ch9_json_fast (
    sensor_id VARCHAR(80) PRIMARY KEY,
    unit      VARCHAR(16),
    level     INTEGER,
    config    JSON
);

CREATE INDEX ch9_json_unit_idx ON ch9_json_fast(unit);
```

<a id="lookup-json-update-delete"></a>

<a id="update-and-delete-predicates-ref"></a>

## UPDATE and DELETE predicates {#update-and-delete-predicates}

```sql
UPDATE ch9_json
SET location = 'factory2'
WHERE config->'$.unit' = 'celsius';

DELETE FROM ch9_json
WHERE JSON_EXTRACT_INTEGER(config, '$.level') < 2;
```

Here, `TEMP-01` has the unit `celsius` and its location changes to `factory2`. Its alarm level
is 3, so it survives the final deletion, which affects only rows with a level below 2. In production, [check the affected rows with the same predicate first](/dbms/tables/lookup/predicate-update-delete/).

<a id="lookup-json-limitations"></a>

Clean up the example objects as follows. `ch9_json_bad` is excluded because its creation intentionally fails.

```sql
DROP TABLE ch9_json_fast;
DROP TABLE ch9_json_ok;
DROP TABLE ch9_json;
```

## Considerations {#considerations}

- LOOKUP supports JSON as an ordinary column.
- JSON cannot be a primary key.
- Dedicated JSON path indexes are unsupported.
- Extract frequently searched values into ordinary LOOKUP columns.
- Consider TRANSACTION or TAG tables if JSON path indexes are required.
