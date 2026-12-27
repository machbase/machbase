---
type: dbms
title: Control ingestion, indexes, and rollups with EXEC
weight: 240
toc: true
description: Find the commands and checks for flushing buffers, waiting for indexes, and rebuilding historical aggregates.
aliases:
  - /dbms/reference/sql/syntax/execute-procedure-syntax/
  - /dbms-9.0/reference/sql/syntax/execute-procedure-syntax/
---

{{< dbms_since >}}

If a reading is missing just after collection, identify the operation still in progress. Ingestion, index construction, and rollup processing can finish at different times.

| Operation to check | Command | Verify after completion |
|---|---|---|
| Flush the input buffer to storage | [TABLE_FLUSH](#table-flush) | Row count and latest input in the target table |
| Wait for index construction | [INDEX_FLUSH](#index-flush) | Results for the same indexed predicate |
| Reload LOOKUP data or recover TAG metadata | [TABLE_REFRESH](#table-refresh) | Row count and representative keys |
| Wait for the rollup to catch up with new input | [ROLLUP_FORCE](#rollup-force) | Gap at each stage in [SHOW ROLLUPGAP](#show-rollupgap) |
| Correct erroneous historical readings | [ROLLUP_REBUILD](#rollup-rebuild) | Source readings and stored aggregates for the corrected interval |

## Common EXEC form {#common-exec-form}

{{< sql_syntax name="execute" >}}

```text
execute_procedure_stmt ::=
    'EXEC' procedure_name [ '(' argument_list ')' ]
```

Each procedure has its own argument count. Omit the parentheses for a procedure with no arguments. A missing name, incorrect argument count or type, or nonexistent target object causes an error.

<a id="table-flush"></a>

## TABLE_FLUSH {#table_flush}

```text
EXEC TABLE_FLUSH(table_name);
```

| Item | Contract |
|---|---|
| Argument | One table name |
| Edition | Standard, Cluster |
| Behavior | Flush pending storage and input buffers |
| Return value | Success or error only, with no result set |
| Error | Missing or inaccessible table, or a buffer flush failure |

Use this procedure when you need an explicit flush. Commit the transaction with `COMMIT` and check visibility from other sessions separately. Calling the procedure for each row causes repeated storage writes.

<a id="index-flush"></a>

## INDEX_FLUSH {#index_flush}

```text
EXEC INDEX_FLUSH(table_name);
EXEC INDEX_FLUSH(table_name, index_name);
```

Providing only a table name waits for all indexes on the table. Add an index name to wait for that index alone. Naming an index on another table causes an error. There is no result set. For search indexes on TRANSACTION tables, use [ALTER INDEX ... WAIT](/dbms/sql/syntax/index-syntax/#create-an-index-and-check-completion).

<a id="table-refresh"></a>

## TABLE_REFRESH {#table_refresh}

```text
EXEC TABLE_REFRESH(table_name);
```

| Item | Contract |
|---|---|
| Argument | One LOOKUP name. For TAG recovery on Standard, use the metadata table named in the error. |
| Edition | Standard, Cluster |
| Behavior | Reload the LOOKUP table in memory from disk |
| Name scope | A table in the current database. `owner.table` is accepted. |
| Privilege | Table owner or an administrator with the required privilege |
| Write restriction | Unavailable in a READ ONLY database |
| Return value | Success or error only, with no result set |
| Error | Unsupported table, missing target or write restriction |

Before execution, check for ongoing LOOKUP changes and possible effects on queries. Afterward, query the row count and representative keys again.

### Recover a table blocked after a failed reload {#refresh-recovery}

On Standard, a failed LOOKUP column addition, TAG metadata change or reload can block access. Check the error before repeating DDL because the schema may already have changed.

| Diagnostic | Next action |
|---|---|
| `ERR-02317` + `run EXEC TABLE_REFRESH(...)` | Resolve memory or timeout issues and use the exact name shown |
| `ERR-02031` | Retry after the competing operation finishes |
| `ERR-02366` during TAG schema recovery | Restart to recover the index, then compare stored rows with indexed queries |

Run the following example only when the message for `SENSOR` specifies `_SENSOR_META`.

```sql
EXEC TABLE_REFRESH(_SENSOR_META);
```

Success unblocks both tables. Verify with `DESC` and a representative key lookup. A failed reload leaves access blocked.

<a id="freeze-tag-index"></a>

## FREEZE_TAG_INDEX and UNFREEZE_TAG_INDEX {#freeze-tag-index-and-unfreeze-tag-index}

```text
EXEC FREEZE_TAG_INDEX(tag_table_name);
EXEC UNFREEZE_TAG_INDEX(tag_table_name);
```

Temporarily pause and resume TAG index maintenance. Each procedure takes one TAG table name and returns success or an error without a result set. Ordinary inserts do not require these calls. If maintenance fails, run `UNFREEZE_TAG_INDEX` and check that maintenance is no longer paused.

<a id="rollup-start-stop"></a>

## ROLLUP_START and ROLLUP_STOP {#rollup-start-and-rollup-stop}

```text
EXEC ROLLUP_START;
EXEC ROLLUP_START(rollup_name);

EXEC ROLLUP_STOP;
EXEC ROLLUP_STOP(rollup_name);
```

Choose one of the four examples. A name targets just that ROLLUP. Omitting it controls rollups in the current user's scope. When SYS omits the name, jobs belonging to other users can also be affected. Specify the actual name to control just one job.

A nonexistent ROLLUP, START on an already started target, or STOP on an already stopped target
causes an error. Verify the change with `V$ROLLUP.RUN_STATE`.

<a id="rollup-force"></a>

## ROLLUP_FORCE {#rollup_force}

```text
EXEC ROLLUP_FORCE;
EXEC ROLLUP_FORCE(rollup_name);
```

The no-argument form processes the current user's default SEC → MIN → HOUR hierarchy. Specifying a name waits until that ROLLUP processes the source up to the current `END_RID`. Start any stopped ROLLUP first and verify its state.

After completion, check every relevant source-stage gap with `V$ROLLUP` and `SHOW ROLLUPGAP`.

<a id="rollup-rebuild"></a>

## ROLLUP_REBUILD {#rollup_rebuild}

This Standard-only procedure takes the source TAG table, tag name, start time, and end time. See the [ROLLUP_REBUILD range example](/dbms/sql/syntax/rollup-rebuild-syntax/) for why both intervals are recomputed if the start and end fall in different minutes.

## SHOW ROLLUPGAP {#show-rollupgap}

```sql
SHOW ROLLUPGAP;
```

`SHOW ROLLUPGAP` is a **machsql command**. Do not send this string through the general SQL execution API in JDBC, ODBC, or other SDKs.

Standard displays the source and ROLLUP tables, the source END_RID and ROLLUP END_RID, `GAP`, state, and wakeup time. Cluster adds `HOSTNAME` for per-node status. `GAP = SRC_END_RID - ROLLUP_END_RID`. Check that every source-to-ROLLUP row has a gap of 0 before concluding that the full hierarchy has caught up. For example, a gap of 0 for seconds to minutes and 12 for minutes to hours means some input is still missing from the hourly aggregate. A `GAP` of 0 does not confirm that corrections to previously aggregated data have been applied.

## Related documentation {#related-documentation}

- [ROLLUP Operations and Status](/dbms/tables/rollup/ingestion-control-rollup/)
- [V$ROLLUP Reference](/dbms/reference/system-catalog/vrollup/)
- [machsql Commands](/dbms/reference/command-line-tools/machsql/)
