---
type: dbms
title: Modify LOOKUP rows with predicates
weight: 130
toc: true
description: Activate two devices in Seoul, remove a retired device, and compare what happens when UPDATE or DELETE omits WHERE.
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/predicate-update-delete/
  - /dbms/lookup-table-usage/privilege-predicate-performance/
  - /dbms-9.0/lookup-table-usage/predicate-update-delete/
  - /dbms-9.0/lookup-table-usage/privilege-predicate-performance/
---

{{< dbms_since "v8.7.0" >}}

Activate all equipment in Seoul that is ready to run. Only two of the four devices match both the
location and state. Delete one retired device with a separate predicate.

| Equipment | Region | State | After changes |
|---|---|---|---|
| EQ-01 | Seoul | `READY` | `ACTIVE`, score 20 |
| EQ-02 | Seoul | `READY` | `ACTIVE`, score 30 |
| EQ-03 | Seoul | `RETIRED` | Skipped by the update, then deleted |
| EQ-04 | Busan | `READY` | Unchanged because it is in Busan |

{{< callout type="warning" >}}
LOOKUP `UPDATE` requires `WHERE`. Omitting it in `DELETE` **deletes every row**. Check the device
list and row count with the same predicate first.
{{< /callout >}}

```sql
CREATE LOOKUP TABLE ch9_predicate (
    equip_id VARCHAR(32) PRIMARY KEY,
    site     VARCHAR(16),
    status   VARCHAR(16),
    score    INTEGER
);

INSERT INTO ch9_predicate VALUES ('EQ-01', 'SEOUL', 'READY',   10);
INSERT INTO ch9_predicate VALUES ('EQ-02', 'SEOUL', 'READY',   20);
INSERT INTO ch9_predicate VALUES ('EQ-03', 'SEOUL', 'RETIRED', 30);
INSERT INTO ch9_predicate VALUES ('EQ-04', 'BUSAN', 'READY',   40);
```

<a id="condition-lookup-update"></a>

## UPDATE {#update}

All matching rows are updated. `SET` expressions can reference current row values, but the primary
key column itself cannot be changed.

A LOOKUP UPDATE requires a `WHERE` clause. Even to update all rows, supply a supported predicate.
DELETE can remove all rows without `WHERE`.

```sql
-- Count affected rows before the change.
SELECT COUNT(*) FROM ch9_predicate
 WHERE site = 'SEOUL' AND status = 'READY';

UPDATE ch9_predicate
   SET status = 'ACTIVE', score = score + 10
 WHERE site = 'SEOUL' AND status = 'READY';

SELECT equip_id, site, status, score FROM ch9_predicate ORDER BY equip_id;
```

COUNT is 2. Only EQ-01 and EQ-02 change to `ACTIVE`, with scores of 20 and 30. EQ-03 is in SEOUL
but has a different status. EQ-04 is READY but at another site. Neither changes.

<a id="condition-lookup-delete"></a>

## DELETE {#delete}

All matching rows are deleted. Omitting `WHERE` deletes every row in the table.

```sql
SELECT COUNT(*) FROM ch9_predicate WHERE status = 'RETIRED';

DELETE FROM ch9_predicate WHERE status = 'RETIRED';

SELECT equip_id, status FROM ch9_predicate ORDER BY equip_id;
```

COUNT returns 1. Deleting EQ-03 leaves three rows.

<a id="design-condition-lookup-update-delete"></a>

## Predicate design guidelines {#predicate-design-guidelines}

1. Use primary key predicates for single-row changes.
2. Before a bulk change, run `SELECT COUNT(*)` with the same predicate to check how many rows will be affected.
3. Consider extracting frequently filtered JSON values into ordinary indexed columns.
4. To change a primary key, delete the existing row and insert it with the new key.

Check the SQL reference for the precise scope of supported operators and JSON predicates.

- [LOOKUP predicate UPDATE](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)
- [LOOKUP predicate DELETE](/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)

## Permissions and performance {#permissions-and-performance}

UPDATE and DELETE require the respective `UPDATE` and `DELETE` privileges on the table. Grant `SELECT`
as well only if the application queries the values before or after a change. See [Privilege management](/dbms/operations/security/privileges/)
for the targets and privilege names.

Equality on the primary key locates one row directly. A general predicate collects every matching
row. For repeated single-row changes, use a prepared statement and bind parameters. For bulk changes,
measure the matching row count and execution time with the same predicate in a test environment.

```sql
DROP TABLE ch9_predicate;
```
