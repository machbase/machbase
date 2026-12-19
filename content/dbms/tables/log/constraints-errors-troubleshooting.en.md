---
type: dbms
title: Diagnose LOG insert, search, and deletion errors
weight: 80
toc: true
description: Check timestamp adjustments, duplicates, KEYWORD indexes, row deletion limits, and retention policies by symptom.
nextstep: tables/log/patterns-scenarios
aliases:
  - /dbms/log-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/log-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

If logs seem to be missing, check the saved event IDs and times before repeating the input. Resending
the same packets can duplicate rows that arrived successfully.

| Symptom | First check |
|---|---|
| Event time differs from the time used for the query | [Arrival time and out-of-order adjustments](/dbms/tables/log/arrival-time-model/) |
| The text exists but a word search misses it | [Tokenization and Korean text search](/dbms/tables/log/text-search-keyword-index/#korean-tokenization-ref) |
| Updating or deleting a specific ID fails | [Supported LOG operations](#limitations-log) |
| Rows from an unexpected date were deleted | [Retention boundary](#troubleshoot-retention-policies-ref) |

<a id="limitations-log"></a>
<a id="feature-support-ref"></a>

<a id="feature-support-ref-2"></a>

## Feature support {#feature-support}

| Request | LOG support | Alternative |
|---|---|---|
| General UPDATE | Unsupported | Design correction events or choose a mutable table |
| DELETE WHERE with arbitrary predicates | Unsupported | BEFORE, OLDEST, EXCEPT, or a different model |
| PRIMARY KEY/UNIQUE constraints | Unsupported | Handle duplicates during collection or choose another table |
| Value/range indexes | LSM supported | Choose according to type and predicate |
| Word search | KEYWORD supported | Create on VARCHAR/TEXT, then use SEARCH/ESEARCH |
| BITMAP analytical indexes | Use only under supported conditions | Check type, encoding, and value distribution |
| ORDER BY/GROUP BY on TEXT itself | Supported in Standard | [ORDER BY TEXT](/dbms/sql/syntax/window-function-over-syntax/#text-partition) inside OVER raises ERR-02353. Check sorting and grouping costs for long values. |

<a id="diagnosis-by-symptom-ref"></a>

## Diagnosis by symptom {#diagnosis-by-symptom}

| Symptom | First check | Action |
|---|---|---|
| Stored arrival time differs from the explicit value | Previous timestamp and TIME_INVERSION_MODE | Check for time adjustment and keep the event time separately |
| SEARCH reports an index error | KEYWORD index on the column | Check type, table, and index name |
| A word exists but is missing from search results | SEARCH tokens and LIKE substrings | Compare both results on one original row |
| Query remains slow after index creation | Plan, build state, and time range | Check indexing progress, then measure representative load |
| Column length change fails | Existing type and new length | Only extend VARCHAR and check the maximum length |
| MINMAX change fails | Whether the type is variable-length | Target only supported fixed-length LOG columns |
| NOT NULL change fails | Existing NULL rows | Distinguish existing-data checks from NOCHECK semantics |
| An event appears multiple times | Source ID, retries, and file reprocessing | Check the retry policy. LOG does not permit arbitrary row deletion. |
| DDL reports a resource-in-use error | DDL conflicts with ingestion or queries | Reschedule operations and check again |

Check the settings with the following query. `SHOW INDEXES` is a machsql command. From an SDK,
run only the preceding `SELECT`.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME IN ('DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE', 'TABLE_SCAN_DIRECTION');
```

```text
SHOW INDEXES;
```

Checking a setting and changing it are separate operations. Do not change production-wide settings
before identifying the cause.

<a id="reproduce-and-resolve-errors-ref"></a>

## Reproduce and resolve errors {#reproduce-and-resolve-errors}

```sql
CREATE LOG TABLE ch7_error (event_id INTEGER, message TEXT);
INSERT INTO ch7_error VALUES (1, 'connection timeout');
SELECT event_id, message FROM ch7_error;
```

The query returns one row. Each SQL statement below is intended to fail. Run only the statement
you want to check, separately from the successful examples.

```sql
-- No KEYWORD index exists.
SELECT event_id FROM ch7_error WHERE message SEARCH 'timeout';

-- LOG does not support general UPDATE or predicate-based DELETE.
UPDATE ch7_error SET message = 'fixed' WHERE event_id = 1;
DELETE FROM ch7_error WHERE event_id = 1;

-- This statement does not convert TEXT to VARCHAR.
ALTER TABLE ch7_error MODIFY COLUMN (message VARCHAR(4096));
```

| Statement to check | Expected error | Cause and next step |
|---|---|---|
| `SEARCH 'timeout'` | `ERR-02116` | No word index exists. Create the KEYWORD index below. |
| `UPDATE … SET message` | `ERR-02278` | Existing LOG rows cannot be updated. Record a correction event with the original ID. |
| `DELETE … WHERE event_id = 1` | `ERR-02189` | LOG cannot delete individual rows using arbitrary predicates. See [time-based cleanup](/dbms/tables/log/operations-lifecycle/) for the deletion range. |
| `MODIFY COLUMN … VARCHAR(4096)` | `ERR-02090` | The original column is TEXT. Use this syntax only to increase an existing VARCHAR length. |

Now create the index and check the supported search path.

```sql
CREATE INDEX ch7_error_msg ON ch7_error(message) INDEX_TYPE KEYWORD;
EXEC TABLE_FLUSH(ch7_error);
EXEC INDEX_FLUSH(ch7_error);

SELECT event_id, message FROM ch7_error
 WHERE message SEARCH 'timeout'
 ORDER BY event_id;

DROP TABLE ch7_error;
```

Row 1 should appear. Standard Edition supports sorting and grouping by TEXT independently of the
KEYWORD index. LOG still does not support a general UPDATE.

<a id="troubleshoot-retention-policies-ref"></a>

## Troubleshoot retention policies {#troubleshoot-retention-policies}

If expired rows remain, check the assigned policy, execution interval, LAST_DELETED_TIME, and actual
`_arrival_time` together. Do not conclude deletion failed based only on `event_time`. For exercises,
see [Operations and Data Lifecycle](/dbms/tables/log/operations-lifecycle/).

If the issue persists, collect the server version and edition, table DDL, failing SQL, complete
error and representative input values. Mask passwords and sensitive log entries before sharing.
A small example that reproduces the issue makes it easier to identify the cause.
