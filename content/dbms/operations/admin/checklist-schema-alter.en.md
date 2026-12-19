---
type: dbms
title: "Plan and retry schema changes"
weight: 70
toc: true
description: "Check dependencies and locks before adding or dropping a column in a table that edge devices write to. Learn where to resume after a failure."
aliases:
  - /dbms/operations-configuration-recovery/checklist-schema-alter/
  - /dbms-9.0/operations-configuration-recovery/checklist-schema-alter/
---

{{< dbms_since >}}

First check the impact on dashboards reading the table and collectors writing to it. `target_table`, `sensor_log`, and `sensor_tag` refer to different objects. These are **checklists for separate tasks**. Do not run all the commands in sequence against an empty database. If the target object does not exist, there is nothing here to change.

| Example name | What to check in your environment |
|---|---|
| `target_table`, `'TARGET_TABLE'` | Both names refer to the same table. Replace the table name in the SQL and the name filter in the catalog query. |
| `sensor_log` | The LOG table exists, and its owner and database are correct. |
| `new_col`, `old_col` | The new name must be unused. A column you intend to drop must be in the current schema. These are separate operations. |
| `sensor_id`, `idx_new`, `idx_old` | Confirm that the column to index exists. Check the names and targets of the new index and the existing index to drop separately. |
| `sensor_tag`, `new_policy` | Use the actual names of the table with the current retention job and the replacement policy. |

Run `DESC` and `SHOW INDEX` in `machsql`. With an SDK, query the [table and index metadata](/dbms/reference/system-catalog/).

{{< dbms-path "Change procedure" "Save the schema and data" "Find dependencies" "Apply the change and check errors" "Compare the app and database" >}}

## DDL and prior commits {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

Finish pending changes with `COMMIT` or `ROLLBACK` before running the affected DDL. Check for savepoints, open cursors, and APPEND operations. Earlier changes may already be committed even if the DDL fails because of missing privileges or an object name conflict. Check both the rows and the schema before retrying.

{{< dbms-lab "txn" "Compare writes before and after DDL with the result of ROLLBACK" >}}

Choose `INSERT A` followed by `CREATE TABLE` to commit A. Select `ROLLBACK` at the end to see which rows are rolled back and which objects remain.

For example, a table replacement that runs DROP, CREATE, and INSERT may fail at CREATE after DROP has taken effect. Keep a copy for recovery. Compare the [commit outcome](/dbms/tables/transaction/transaction/#ddl90) with the current definition and resume only the unfinished steps.

## Pre-change checks {#pre-change-checks}

### 1. Check the table type {#1-check-the-table-type}

```sql
SELECT NAME AS TABLE_NAME, TYPE AS TABLE_TYPE
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

If the result is empty, correct the current database and table name and query again. If `COUNT(*)` returns `ERR-02025` before or after a change, it could not find the target. A table with 0 rows returns one row containing `0` without an error.

If multiple tables have the same name, check the current database and owner before choosing one. ALTER TABLE support varies by type. Check the [table support matrix](/dbms/reference/support-scope-constraints/table-types-type/) first.

### 2. Inspect the current schema {#2-inspect-the-current-schema}

```sql
-- Inspect columns
DESC target_table;

-- Inspect indexes
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

### 3. Check data volume {#3-check-data-volume}

```sql
SELECT COUNT(*) FROM target_table;
```

Schema changes on large tables can take time. Measure duration and locking effects in a test environment, then execute during the service's maintenance window.

### 4. Check retention policy activity {#4-check-retention-policy-activity}

```sql
SELECT * FROM V$RETENTION_JOB WHERE TABLE_NAME = 'TARGET_TABLE';
```

If a retention job is running, wait for it to finish. After finding the policy name in the query above, also record the [retention period and next run time](/dbms/operations/admin/policy-data-retention/#execution-status-check-state-retention).

### 5. Configure the DDL conflict policy {#5-configure-the-ddl-conflict-policy}

Standard Edition can execute DDL concurrently on different objects. DDL on the same or directly related objects conflicts, so first set the permitted wait time for the production deployment session.

```sql
-- Wait up to 10 seconds for a conflicting DDL lock
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;

-- Check each session's setting
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

| Concurrent targets | Result |
|----------------|------|
| Independent tables with different names | Can run concurrently |
| Same object or same name | Conflict |
| Table ALTER/DROP DDL and index DDL for that table | Conflict |
| View DDL and ALTER/DROP DDL on its source table | Conflict |
| TAG table ALTER/DROP DDL and its ROLLUP or retention DDL | Conflict |

Cluster Edition does not provide `DDL_LOCK_TIMEOUT` and uses the existing serialized DDL policy. See [DDL Concurrency and Locking](/dbms/sql/syntax/ddl-syntax/#ddl-concurrency) for details.

---

## Checklist for adding columns {#checklist-for-adding-columns}

- [ ] Is the new column's data type supported by this table type?
- [ ] Check what existing rows will show in the new column. Distinguish columns with a DEFAULT from those without one.
- [ ] Check positional input, applications that use `SELECT *`, and file formats.
- [ ] Check for duplicate column names.

```sql
ALTER TABLE sensor_log ADD COLUMN (new_col DOUBLE);
```

For a nullable LOG column without a default, as in this example, existing rows show NULL. For columns with a default, the result depends on the type and default value. Compare [adding a LOG column](/dbms/tables/log/create-alter-drop/#add-columns-and-defaults-ref) with [TRANSACTION defaults](/dbms/tables/transaction/create-alter-drop/).

---

## Checklist for dropping columns {#checklist-for-dropping-columns}

- [ ] Is the column included in an index? Drop the index first.
- [ ] Do application queries reference the column?
- [ ] Save the values in the column you plan to drop and prepare a recovery method. Recreating the column will not restore its values.

```sql
ALTER TABLE sensor_log DROP COLUMN (old_col);
```

---

## Checklist for index changes {#checklist-for-index-changes}

- [ ] Creating or dropping an index directly affects query performance.
- [ ] Index creation also indexes existing data and can take time on large tables.
- [ ] Consider dropping unused indexes because they slow INSERT operations.
- [ ] With `IF NOT EXISTS`, separately verify the existing index definition for the same name.

```sql
-- Create conditionally during repeat deployments
CREATE INDEX IF NOT EXISTS idx_new ON sensor_log (sensor_id);

-- If the index name is already in use, check the table and columns it covers.
SHOW INDEX idx_new;
```

Dropping an existing index is a separate task. Creating `idx_new` above does not imply that `idx_old` exists. Use `SHOW INDEXES;` to check the name and target before dropping the index. Proceed only if dashboards and batch jobs will be unaffected. On `ERR-02059`, check whether the index is already gone.

```sql
-- Drop an unnecessary index
DROP INDEX idx_old;
```

`IF NOT EXISTS` checks only the index name within the same database and owner. Separately verify that the existing table, columns, index type, and properties match the intended deployment, following [INDEX Syntax](/dbms/sql/syntax/index-syntax/#create-index-if-not-exists).

---

## Checklist for retention policy changes {#checklist-for-retention-policy-changes}

- [ ] Prepare the new policy `new_policy` and record the current policy name before detaching it.
- [ ] Confirm that a shorter retention period can safely remove more data on the next run.
- [ ] Can you reattach the original policy if attaching its replacement fails?

Compare the current and replacement policies first. Replace the names below with the actual names, matching their case.

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'NEW_POLICY';
```

If the first query returns no rows, skip `DROP RETENTION` because there is no policy to detach. If the second returns no rows, **leave the current policy attached** and [prepare the replacement](/dbms/operations/admin/policy-data-retention/#create-retention-policy) first.

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

Confirm that no policy is attached before attaching the new one.

```sql
ALTER TABLE sensor_tag ADD RETENTION new_policy;
```

Query `V$RETENTION_JOB` again to confirm that the table now uses `NEW_POLICY`. `ERR-02703` means there is no job to detach from the table. `ERR-02701` means the specified policy does not exist. If the new policy fails to attach, decide whether to reattach the old one before leaving the table without a retention job.

---

## Handle DDL conflicts {#handle-ddl-conflicts}

With the default `DDL_LOCK_TIMEOUT=0`, a conflict immediately returns `ERR-02031: Resource busy (<object>)`.

1. Retry only `ERR-02031`, with a bounded retry count and wait intervals.
2. Before retrying, query the current state of the target and dependent objects again.
3. After waiting, `already exists` or `table not found` may be returned depending on the preceding DDL.
4. Do not repeatedly retry the same SQL for syntax errors, privilege errors, `already exists`, or `table not found`.
5. Automation using `machsql` must check output for `ERR-` as well as the process exit code.

You can execute DDL again after a lock wait expires or an operation is canceled, but first check whether the preceding operation took effect.

---

## Post-change validation {#post-change-validation}

```sql
-- Verify the schema change
DESC target_table;

-- Check data consistency
SELECT COUNT(*) FROM target_table;

-- Inspect index state
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

Compare the column order, index names, and definitions with the pre-change query results. If ingestion continued, allow for inserts and deletes during the change. Read one existing row and one new row from the application to verify defaults and column mappings. If checks fail, restore the original users’ read and write access before proceeding.

[Data retention policies](/dbms/operations/admin/policy-data-retention/) · [Operations guide](/dbms/operations/admin/)
