---
type: dbms
title: Delete, retain, and deduplicate TAG readings
weight: 70
toc: true
description: Delete observation rows separately from tag registrations and check which retransmitted readings are retained.
nextstep: tables/tag/tag-data-update-correction
aliases:
  - /neo/sql/remove-duplicate/
  - /dbms/tag-table-usage/operations-lifecycle/
  - /dbms-9.0/tag-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

Deleting old readings, receiving a packet again and correcting a bad value call for different operations.
Start with the outcome you need.

| Desired outcome | Task |
|---|---|
| Delete observations through yesterday and keep sensor registrations | Check the DATA deletion range below, then schedule regular cleanup with a [retention policy](/dbms/operations/admin/policy-data-retention/) |
| Retain only the first reading when observations are resent | Set the detection window in Standard Edition’s [automatic deduplication](#original-85-duplication-removal) |
| Adopt a later corrected value | Specify targets and replacement values in [Data correction](/dbms/tables/tag/tag-data-update-correction/) |
| Preserve historical monthly statistics after deleting raw data | Set separate retention periods for the source and [ROLLUP](/dbms/tables/rollup/) and check the rebuild range |

<a id="original-85-deleting-data"></a>

## Delete TAG data {#delete-tag-data}

Limit deletion with tag identifiers and axis predicates. The following table shows common choices
for a time-based TAG table.

| Purpose | Condition |
| --- | --- |
| Delete all readings for one tag | Match the tag `PRIMARY KEY` |
| Delete a time range for one tag | Matching tag and BASETIME range |
| Delete old data for all tags | BASETIME predicate or `BEFORE` |
| Delete all table data | TAG `DELETE` without predicates |

This example creates a separate test table, checks deletion scope, and cleans up.

```sql
CREATE TAG TABLE ch5_lifecycle (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
);

INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0001', TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2.0);
INSERT INTO ch5_lifecycle VALUES
    ('TAG_0002', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3.0);

DELETE FROM ch5_lifecycle
 WHERE name = 'TAG_0001'
   AND time < TO_DATE('2026-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');

SELECT name, time, value
  FROM ch5_lifecycle
 ORDER BY name, time;

DELETE FROM ch5_lifecycle;
SELECT COUNT(*) FROM ch5_lifecycle;
DROP TABLE ch5_lifecycle;
```

The first `DELETE` removes only the row matching **both** the name and the time condition.

| Tag | Date | Value | Result of the first deletion |
|---|---|---|---|
| `TAG_0001` | January 1 | 1.0 | Deleted because both conditions match |
| `TAG_0001` | January 2 | 2.0 | Retained because the time equals the `<` boundary |
| `TAG_0002` | January 1 | 3.0 | Retained because the name differs |

The second `DELETE` has no predicate. It removes the remaining two rows and `COUNT(*)` becomes 0.
METADATA remains intact. To remove tag registrations too, check the conditions for [deleting METADATA](/dbms/tables/tag/tag-metadata/).

See [TAG DELETE Syntax](/dbms/sql/syntax/dml-syntax/) for operators
and Edition support. Use [Retention Policies](/dbms/operations/admin/policy-data-retention/)
when deletion must run periodically.

### Handle ROLLUP data {#handle-rollup-data}

Deleting source rows leaves existing ROLLUP results unchanged. To preserve historical aggregates,
avoid rebuilding periods where the source is gone. If you removed incorrect rows and also need
to correct reports, check which source rows remain and [which levels support rebuilding](/dbms/tables/rollup/rollup-rebuild/).
Use supported retention policies for scheduled cleanup in place of repeatedly running ROLLUP deletion commands.

- [Partial ROLLUP Deletion and Rebuild](/dbms/tables/rollup/rollup-rebuild/)
- [Rebuild ROLLUP After TAG Correction](/dbms/tables/tag/tag-data-update-correction/)

### Checks after an interrupted delete {#delete-recovery}

Cancellation or failure does not restore rows already deleted. In 9.0 the server does not replay a failed or canceled deletion range on restart.
After an unexpected shutdown, wait for recovery and check the affected interval, rows just beyond the cutoff and new rows for the same tag separately. Retry only the remaining range under the [deletion rules](/dbms/sql/syntax/dml-syntax/).

<a id="original-85-duplication-removal"></a>

## Automatic deduplication {#automatic-deduplication}

`TAG_DUPLICATE_CHECK_DURATION` sets the duplicate detection window in minutes. Standard Edition
accepts 0–43200 minutes. A value of 0 disables the check. Cluster Edition accepts only 0, so run
the exercise below only in Standard Edition.

Within the window measured against server time, matching tag names and axis values identify duplicates
even if DATA values differ. The first row received is retained. Deduplication runs during indexing
and duplicate cleanup. The Append success count does not yet reflect the final row count. Late
arrivals outside the window can escape detection. Use a separate mechanism if business keys must be unique.

```sql
CREATE TAG TABLE ch5_dedup (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
) TAG_DUPLICATE_CHECK_DURATION = 1440;

INSERT INTO ch5_dedup VALUES ('TAG_0001', NOW, 1.0);
INSERT INTO ch5_dedup SELECT name, time, value FROM ch5_dedup;

EXEC TABLE_FLUSH(ch5_dedup);
EXEC INDEX_FLUSH(ch5_dedup);

SELECT name, time, value
  FROM ch5_dedup
 WHERE name = 'TAG_0001';

ALTER TABLE ch5_dedup SET TAG_DUPLICATE_CHECK_DURATION = 60;
DROP TABLE ch5_dedup;
```

The second insert copies the first row, including its exact axis timestamp. This exercise assumes
no concurrent production input. Wait for the storage buffer and index processing, then check that
one row remains. Avoid calling both flush operations after each row in a normal collection loop.

Check full properties and restrictions against the current
[CREATE TAG TABLE Syntax](/dbms/sql/syntax/ddl-syntax/). Data already
deleted by retention is no longer available for duplicate comparison.

## Operational checklist {#operational-checklist}

1. Define raw and ROLLUP retention periods separately.
2. Measure maximum arrival delay to choose a duplicate-check interval.
3. Before deleting or correcting, use `SELECT` to verify the tag and time range.
4. Validate ROLLUP and representative queries after bulk changes.
5. Monitor input volume, disk use, and retention execution together.
