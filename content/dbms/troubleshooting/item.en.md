---
type: dbms
title: "Failed loads and missing rows"
weight: 30
toc: true
description: "Find out where each tool reads files and records failures. Check which rows were stored and retry only the missing ones."
aliases:
  - /dbms-9.0/troubleshooting/item/
---

{{< dbms_since >}}

| Operation | Where the source is read | Evidence to collect first |
|---|---|---|
| `INSERT` or APPEND | Application | [Request errors and applied changes](#failure), input sequence and batch boundaries |
| `machloader -i` | Host running machloader | [Execution log and rejected-row file](#failure-csv-import) |
| `VALIDATE COPY` or `COPY FROM FILE` | Database server | [Diagnostic views on the same physical connection](#check-insert) |
| `COPY TO FILE` | Database server writing to a file | [Final state of the target file or remote object](/dbms/files/export/troubleshooting/) |

<a id="failure"></a>

## Ingestion fails {#ingestion-fails}

First record the complete client error, target database and table, input method and last successful row. Compare the full message and code in the [error reference](/dbms/reference/error-codes/). Replace `target_table` below with the actual table name. `DESC` is a machsql command.

```sql
DESC target_table;
SELECT NAME, TYPE, COLCOUNT
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

Check these items first.

- Input column count, order, types and whether NULL is allowed
- Current database and table owner
- User `CONNECT` and table `INSERT` privileges
- Time string format and connection time zone
- File system space and `V$STORAGE_USAGE`
- Append API return values, failed rows, and flush results

Support for out-of-order timestamps and UPDATE or DELETE conditions depends on the table type. Check the restrictions in the guide to that table type.

<a id="failure-csv-import"></a>

<a id="when-a-csv-import-with-machloader-fails-ref"></a>

## When a CSV import with machloader fails {#when-a-csv-import-with-machloader-fails}

Check the options in the installed package with `machloader -h`. `-i` selects import mode. Specify the file with `-d`. This example assumes a file without a header. If the first line contains column names, include `-H` too. Set `MACH_SAMPLE_PASSWORD` to the password for the test account.

```bash
machloader -h
machloader -s 127.0.0.1 -P 5656 -u app_user -p "$MACH_SAMPLE_PASSWORD" \
  -t target_table -i -d /data/input.csv \
  -b /data/input.bad -l /data/input.log
```

Reproduce the failure with a small file using these steps.

1. Check the absolute path and read permissions on the host running machloader.
2. Compare the column count in one CSV record with the output of `DESC target_table`.
3. Check encoding names against the current help. Available names include `UTF8`, `MS949`, `KSC5601`, and `EUCJP`.
4. Match delimiter and quote options to the actual file.
5. Specify both the target column name and format in date format options.
6. Correct the first rejected row in the bad file, then load it into a separate validation table.

For exact `-F` syntax and loader options, use the [machloader Command and Option Reference](/dbms/reference/command-line-tools/machloader/). When retrying after partial success, check the already ingested range to prevent duplicates.

## When COPY or INSERT SELECT loads only some rows {#check-insert}

If `FROM FILE '@SYS.PLC_DATA/…'` fails before the file opens, check the [stage status and READ grant](/dbms/files/stage/operations/) and INSERT on the target table. If the file opened, inspect the following results in the same session.

{{< dbms_since "v9.0.0" >}}

In Standard Edition, keep **the physical connection you used for validation or loading**. If you return it to the pool or run another `VALIDATE` or `ON ERROR IGNORE` operation first, earlier error details may become unavailable.

1. Check `EXECUTION_ID`, `TARGET_TABLE` and `EXECUTION_MODE` in [V$INSERT_RESULT](/dbms/reference/system-catalog/virtual-table-full/#insert-errors). Earlier validation results can remain after a default load, `ON ERROR STOP` or a failure before execution.
2. Read [STATUS and APPLY_STATUS](/dbms/sql/syntax/validate/#apply) together. `NOT_APPLIED` means validation ended without applying rows. `PENDING_COMMIT` is awaiting commit. For `PARTIAL` or `UNKNOWN`, first reconcile the target rows and keys.
3. Check counts by cause in `V$INSERT_ERROR_SUMMARY`. Use `SOURCE` and `START_LINE` in `V$INSERT_ERRORS` to locate the source record. Details cover only the first 1,000 rejections. Read `V$INSERT_RESULT.REJECTED_ROWS` for the total.
4. Distinguish duplicates within the input from conflicts with keys already in the table. Correct and revalidate only rows that are missing. See [Actions by cause](/dbms/files/read/troubleshooting/#load-errors) for guidance.

### Only 2 of the file’s 5 rows were stored {#only-2-of-the-files-5-rows-were-stored}

{{< dbms-lab "validate" "Compare validation alone with saving valid rows first" >}}

Switch modes to see when the same 2 valid rows reach the table. `VALIDATE COPY` and `COPY with error collection` pass the same number of rows, but insert 0 and 2 rows respectively.

In the [validation and retry exercise](/dbms/ingestion/validate-load/), if one ID fails numeric conversion, `SELECT_ROWS` is 4. One excessive length and one duplicate ID then leave 2 valid rows. Correct and insert only the two missing values, skipping the duplicate. Verify that the target contains IDs 1, 2, 3 and 4. Avoid reloading all 5 original rows.

### Rows rejected because of empty strings {#rows-rejected-because-of-empty-strings}

`EMPTY_UNSUPPORTED` indicates that the target cannot store an empty value. `NOT_NULL_VIOLATION` indicates that SQL NULL was sent to a column that disallows NULL. If your business distinguishes empty strings from missing values, decide [how to store empty fields](/dbms/files/read/formats/csv/#empty-load) before converting them in bulk.

### When you need the offending value {#when-you-need-the-offending-value}

The default settings already collect diagnostics. Enable [previews](/dbms/sql/syntax/system-session-alter-syntax/#insert-preview) just before the next validation only if you need to see actual input values. Review the results and clear the diagnostics before returning the connection to the pool.
