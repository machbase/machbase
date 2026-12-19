---
type: dbms
title: Create, change, and drop a ROLLUP
weight: 30
toc: true
description: Add an aggregate to an existing TAG or create one with WITH ROLLUP. Check name conflicts and dependencies.
nextstep: tables/rollup/query-syntax-rollup
aliases:
  - /dbms/tag-rollup-usage/create-delete-rollup/
  - /dbms-9.0/tag-rollup-usage/create-delete-rollup/
---

{{< dbms_since >}}

Decide whether to add just the aggregates you need to an existing sensor table or set up the default
hierarchy while creating a new TAG table. If historical readings may need correction, check [rebuild support](/dbms/tables/rollup/rollup-rebuild/)
before creation.

| Task | Syntax |
|---|---|
| Aggregate one numeric column of an existing TAG table | Specify `CREATE ROLLUP … ON` and the target column |
| Combine per-second aggregates into minute intervals | Specify `CREATE ROLLUP … FROM` and the name of the lower-level aggregate |
| Set up the default hierarchy during TAG creation | Specify [WITH ROLLUP](#rollup-auto) and `SUMMARIZED` |
| Change the interval for an aggregate with the same name | Check [dependent objects](#rollup-drop) and switch to a new definition |

<a id="create-delete-rollup"></a>

## Creation syntax {#creation-syntax}

```text
CREATE ROLLUP [IF NOT EXISTS] name
  ON source_tag [(column_or_json_path)]
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)]
  [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
  [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
  FROM source_rollup
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)]
  [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
  [WHERE predicate];
```

EXTENSION supports ORDER BY starting in 8.5.13 for the 8.5 series and 8.7.3 for the 8.7 series.
The first key must be the source BASETIME. A FROM layer inherits omitted keys. Explicit keys must
match the lower layer’s definition. Automatic creation using WITH ROLLUP does not accept ORDER
BY. For key and edition restrictions, see [Ordered FIRST/LAST](/dbms/tables/rollup/extension-rollup/#composite-first-last).

Do not put an additional name after EXTENSION. CREATE accepts SEC, MIN and HOUR. Other units such
as DAY and MONTH are for query functions. The interval must be positive, with a current maximum
equivalent to 365 days. Also check the source, hierarchy and aggregation mode requirements.

| Target | Requirement |
|---|---|
| Regular numeric column | Specify a supported numeric type. SUMMARIZED is optional. |
| JSON path | Specify the JSON column and a valid path |
| Entire JSON document | Requires a JSON SUMMARIZED column |
| Automatic creation using WITH ROLLUP | Third column must be marked SUMMARIZED |
| METADATA, distance-based TAG or non-TAG table | Unsupported as a regular ROLLUP target |

<a id="creation-duplicate-name-checks-and-queries-ref"></a>

## Creation, duplicate-name checks, and queries {#creation-duplicate-name-checks-and-queries}

```sql
CREATE TAG TABLE ch6_create (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP IF NOT EXISTS ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
CREATE ROLLUP IF NOT EXISTS ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_create VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_create);
ALTER ROLLUP ch6_create_ru FORCE;
SELECT DISTINCT ROLLUP_NAME, COLUMN_NAME, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CREATE_RU';
SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_create WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

Creating the same name again preserves the existing definition. IF NOT EXISTS neither changes the
definition nor checks that it matches. Invalid SQL and source validation can still raise errors.
Both interval columns show 60000 ms. The query returns an average of 15 at 00:00 and 30 at 00:01.

This statement demonstrates an error. Reusing the earlier name `ch6_create_ru` without `IF NOT EXISTS`
raises `ERR-02024`. Skip it for the successful exercise.

```sql
CREATE ROLLUP ch6_create_ru ON ch6_create(value) INTERVAL 1 MIN;
```

<a id="rollup-auto"></a>

## Automatic creation using WITH ROLLUP {#automatic-creation-using-with-rollup}

Creating the separate table below automatically sets up the default SEC → MIN → HOUR hierarchy.

```sql
CREATE TAG TABLE ch6_auto (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) WITH ROLLUP (SEC);
SELECT DISTINCT ROLLUP_NAME, ROOT_TABLE, INTERVAL_TIME, EXT_TYPE
  FROM V$ROLLUP WHERE ROOT_TABLE = 'CH6_AUTO'
 ORDER BY INTERVAL_TIME;
```

Three rows appear with INTERVAL_TIME values of 1000, 60000 and 3600000.

Use `WITH ROLLUP (SEC) EXTENSION` to create EXTENSION automatically. Verify the generated names
in V$ROLLUP. Name conflicts may need explicit resolution.

The argument determines which levels are created. `(SEC)` creates three levels, SEC, MIN and HOUR. `(MIN)`
creates MIN and HOUR. `(HOUR)` creates only HOUR. Omitting the argument is equivalent to `(SEC)`.
In this hierarchy only the first level reads the original TAG table. Each later level reads the
preceding ROLLUP. The argument must be SEC, MIN or HOUR. Units such as DAY accepted by the query
function cause an error here.

<a id="rollup-drop"></a>

## Deleting and changing definitions {#deleting-and-changing-definitions}

Remove upper-level dependents before a source referenced by another ROLLUP. A Custom target TAG
cannot be dropped before its job. To change a definition, account for readers and reaggregation
time, then switch to a new object or remove and recreate the existing definition.

```sql
DROP ROLLUP ch6_create_ru;
DROP TABLE ch6_create;
DROP TABLE ch6_auto CASCADE;
```

The final CASCADE also removes this exercise's automatic ROLLUPs. Do not use it as the default for
ordinary production cleanup. CASCADE on a Custom source can remove associated jobs, but does not
automatically delete user target TAG tables.

Conditional, extension, JSON, and Custom exercises are provided independently in their sections. For
full syntax, see the [SQL reference](/dbms/sql/syntax/rollup-syntax/).
