---
type: dbms
title: Ingest data and export files from an application
weight: 100
toc: true
description: Choose an input method for readings held in your application, on the client, or on the server. Compare validation results with stored and exported rows.
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/data-input-load-export/
  - /dbms/application-integration/data-input-load-export/
  - /dbms-9.0/development-tools-integration/data-input-load-export/
  - /dbms-9.0/application-integration/data-input-load-export/
---

**Ingestion** stores values from the application or a file as rows in a table. **Export** writes
selected rows to a file another program can read. Check the stored rows for an import and the
contents of the file for an export.

{{< dbms_since >}}

To import temperature logs or send them to another system, first identify **which process opens the file**. For some commands entered in `machsql` on a laptop, the server must be able to resolve the path itself.

{{< dbms-path "Retry failed input safely" "Count source rows" "Validate" "Load rows" "Reconcile successes and failures" "Retry only missing rows" >}}

| Current data location | Start with |
|---|---|
| Sensor collector memory | [Single SQL statement](#sql-insert) or [continuous Append](#append) |
| Share or query a local file | [PUT → READ](/dbms/stage/transfer/) or [SDK transfer](/dbms/connect/stage-transfer/) |
| CSV on an application host or operator's PC | [machloader](#import-machloader) or [CSV tools](#import-csvimport) |
| File accessible directly to the DBMS | [Validate and load](#validate-file), [LOAD DATA INFILE](#load-data-infile) |
| Query result in Machbase | [Export to a file](#export) |

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/) · [Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/)

For arguments and options, see [Ingest data](/dbms/ingestion/) and [Command-line tools](/dbms/reference/command-line-tools/).

<a id="selection-input-method"></a>

## Choose an input method {#choose-an-input-method}

<a id="selection-input-method-table-types-type"></a>

| Method | Suitable for | Main checks |
|------|-------------|-------------|
| Single INSERT | Small inputs, immediate error checks | Affected rows, generated ID |
| Prepared batch | Repeated execution of one SQL statement | Per-item results, failure position |
| Append API | Continuous bulk TAG/LOG collection | Server responses, success/failure counts |
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | Validate server files or query results without writing data | Validation result and session diagnostics |
| `COPY ... FROM FILE`, `INSERT ... SELECT` | Load server files or query results | Rows actually inserted and reasons for rejection |
| `LOAD DATA INFILE` | Loading server-accessible files | Server file permissions, input count |
| `machloader`, `csvimport` | Loading client files | Logs, error-row files, input/failure counts |

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

### Compare paths and tools {#compare-paths-and-tools}

| Path/tool | Execution location and purpose |
|---|---|
| SDK Append | Application continuously sends multiple TAG/LOG rows |
| SQL INSERT | Small inputs and ordinary SQL integration |
| `LOAD DATA INFILE` | SQL loads a file accessible to the server |
| `machloader` | Detailed control of client file mapping, logs, and error-row files |
| `csvimport`, `csvexport` | Simple CSV input/output wrappers |
| `tagmetaimport` | Register metadata for new tags in bulk |

`tagmetaimport` inserts metadata. Write measurements separately to the TAG table. Existing names cause duplicate errors, so use SQL to update existing metadata. See [Diagnose duplicate tag names](/dbms/reference/command-line-tools/tagmetaimport/#behavior).

<a id="selection-input-method-selection-input-method-guide"></a>

Use TAG or LOG for time-series/events requiring preservation of original data. Use
TRANSACTION for relational changes, LOOKUP for small reference data, and VOLATILE
for rebuildable in-memory caches. After choosing a table, select the input method
based on expected counts, latency tolerance, retry scope, and duplicate policy.

<a id="sql"></a>
<a id="insert"></a>

## SQL INSERT {#sql-insert}

Create a new LOG table in the practice database. Stop if the name is in use or creation fails. If you choose another name, use it throughout the SQL that follows.

```sql
CREATE LOG TABLE integration_insert_demo (
    event_time DATETIME,
    sensor_id  VARCHAR(32),
    value      DOUBLE
);
```

After creating the table successfully, insert a row and query it.

```sql
INSERT INTO integration_insert_demo
VALUES (TO_DATE('2026-01-01 00:00:00'), 'TEMP-01', 25.3);

SELECT sensor_id, value
FROM integration_insert_demo;
```

One row displays `TEMP-01` and `25.3`. After checking the result, drop only the table you created for this exercise.

```sql
DROP TABLE integration_insert_demo;
```

In applications, bind values as prepared parameters and check returned affected-row counts.

<a id="append"></a>
<a id="sql-append"></a>

## Append API {#append-api}

In an Append session, open the table through the SDK, send multiple rows, then flush and close. Match column order and types to the target schema and use a separate connection for ordinary queries. A successful send does not guarantee that every row was stored. Compare the final response with the row count on the server as shown in the [JDBC](/dbms/connect/jdbc/append-api/), [Python](/dbms/connect/python/#append), and [Go](/dbms/connect/go/#appender) examples.

Machbase DBMS 8.7.0 can select input columns or `ARRAY` elements at Append Open. Use
SDK sparse ARRAY objects when positions vary by row. See
[Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/) for selection criteria,
APIs, and validation examples.

## Validate a server file before loading it {#validate-file}

{{< dbms_since "v9.0.0" >}}

Use one connection to [prepare the file](/dbms/ingestion/validate-load/#prepare) and [validate it and inspect rejected rows](/dbms/ingestion/validate-load/#validate).

| Call | Data changes | Read the result |
|---|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | None | Read the single validation summary row. |
| `COPY ... FROM FILE`, `INSERT ... SELECT` | Yes | Check the execution result. If errors were collected, read the diagnostics on the same session. |
| `COPY ... TO FILE` | File output | Check completion status and the output file. The exported rows are in the file rather than a SELECT result set. |

Consider five input rows with one invalid number, one value that exceeds a column's length, and one duplicate key. Validation reports two valid rows, three rejections, and zero inserts. To store the two valid rows first, choose separate policies for read errors and target row errors as in [Partial loading](/dbms/ingestion/validate-load/#load). `on_error=skip` and `ON ERROR IGNORE` apply at different stages.

Before switching connections, check `V$INSERT_RESULT`, `V$INSERT_ERRORS`, and `V$INSERT_ERROR_SUMMARY`. The next validation or error-collecting operation can replace the current diagnostics. See [Read results from an SDK](/dbms/files/read/clients/#validate-client).

<a id="sql-load-data-infile"></a>

## LOAD DATA INFILE {#load-data-infile}

`LOAD DATA INFILE` loads files that the server can access. The server process resolves the file paths. Check each of the following before you start.

- The file exists on the server host.
- The server process account can read it.
- Delimiters, quoting, encoding, and date format match the source.
- Log/error-row file locations are defined for identifying failed rows.

See [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/) for syntax
and supported options.

<a id="file"></a>
<a id="file-csv"></a>
<a id="file-file-csv"></a>

## Prepare CSV files {#prepare-csv-files}

Run these file tools in the terminal where you set the four [shared connection variables](/dbms/connect/#common-connection-information). `SENSOR_LOG` is the target table. Replace `/data` with a path on the machine running the tool. The `-p` argument can be visible in the operating system's process list. Use it only in an isolated practice environment where credentials will not be exposed.

Decide whether the first row is a header, and keep column count and order consistent.
Test NULLs, empty strings, strings with delimiters, line breaks, and DATETIME formats
using sample files. Validate schemas and conversion rules on a small sample before
loading a large file.

<a id="import-machloader"></a>
<a id="file-import-machloader"></a>

## Import with machloader {#import-with-machloader}

This example reads a file without a header. The CSV column order must match that of the existing target table.

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -i -t SENSOR_LOG -d /data/sensor.csv \
  -l /data/sensor.log -b /data/sensor.bad
```

Use `-H` for headers, `-D` for a non-comma delimiter, and `-F` for a different date
format. See [machloader](/dbms/reference/command-line-tools/machloader/) for all options.

<a id="import-csvimport"></a>
<a id="file-import-csvimport"></a>

## Import with csvimport {#import-with-csvimport}

`csvimport` simplifies common CSV options in machloader. This example uses a file with a header. `-H` skips the first row and preserves the input column order. It does not reorder columns by name. Loading a file you already imported above can duplicate the rows.

```bash
"$MACHBASE_HOME/bin/csvimport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor.csv -H \
  -l /data/sensor.log -b /data/sensor.bad
```

Automatic creation with `-C` may not assign the intended business type to every
column. For production loads, create the table explicitly and verify its schema first.

<a id="export"></a>

## Choose an export method {#choose-an-export-method}

| Method | Suitable for |
|------|-------------|
| [COPY TO FILE](/dbms/sql/syntax/copy-syntax/) (9.0.0) | Use COPY to save a SELECT result as one local file, S3 object or HTTPS upload. |
| `SAVE DATA INTO` | Create server files with SQL filters and selected columns |
| `machloader -o` | Table exports with detailed options |
| `csvexport` | Simple CSV export |
| SDK SELECT | Application transforms or transmits rows |

<a id="export-ownership"></a>
<a id="export-export-ownership"></a>

## File ownership and paths {#file-ownership-and-paths}

`SAVE DATA INTO` paths and permissions are relative to the server process. Files from
machloader and csvexport use the OS account running the tool. Avoid relative paths,
and check overwrite policy and available disk space first.

## DFE · COPY {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

The server creates one file from a SELECT. Use READ to convert files or query a table directly. Desktop tools should use a fresh server-side path for each local export.

[Convert files with DFQ and DFE](/dbms/files/export/conversion/) · [Export tables and save analysis results](/dbms/files/export/table-export/) · [Run COPY in an application](/dbms/files/export/clients/)

<a id="export-sql-save-data-into"></a>
<a id="export-export-sql-save-data-into"></a>

## SAVE DATA INTO {#save-data-into}

Use this to export filtered SQL results. Before running against a production path,
verify file creation, encoding, and headers with small results in a separate test
location. See [SAVE DATA INTO](/dbms/sql/syntax/save-data-into-syntax/) for full syntax.

<a id="export-machloader"></a>
<a id="export-export-machloader"></a>

## Export with machloader {#export-with-machloader}

`-o` selects export mode. Choose either this example or the `csvexport` example below. Specify a new path to avoid overwriting an existing file and check write access to the directory.

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -o -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

<a id="export-csvexport"></a>
<a id="export-export-csvexport"></a>

## Export with csvexport {#export-with-csvexport}

```bash
"$MACHBASE_HOME/bin/csvexport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

In both export examples, `-H` writes column names on the first line. Compare the summary count with the number of data rows, excluding the header. See [Import and export CSV](/dbms/reference/command-line-tools/csvimport-csvexport/) for a sample file.

<a id="error-handling"></a>
<a id="batch"></a>
<a id="error-handling-batch"></a>

## Batch processing {#batch-processing}

- Load-test batch sizes against row size and latency requirements.
- Record each batch's source offset and successful target count.
- On partial failure, isolate and retry failed rows instead of the whole batch.
- Define business keys and duplicate policies for safe row retransmission.

<a id="error-handling-bulk"></a>
<a id="error-handling-error-handling-bulk"></a>

## Handle bulk ingestion errors {#handle-bulk-ingestion-errors}

1. Check the tool exit code and summary counts.
2. Find the server error code and first failure cause in logs.
3. Compare error-row column counts, types, NULLs, date formats, and encoding with the source.
4. Retest a small corrected file, then reload only failed rows.
5. Verify final table counts, time ranges, and sample rows.

Logs and error-row files may contain credentials or raw sensitive data. Set access
permissions and retention periods.

## Native 4.0.5 and APPEND {#native-4-0-5-and-append}

{{< dbms_since "v9.0.0" >}}

The 9.0 server and SDK handle variable lengths and large ARRAY metadata. For SQLCLI APPEND, mBoolean
accepts 0 or 1, mDateOnly counts days since 2000-01-01 and mTimeNanos counts nanoseconds since
midnight.

[SDK coverage](/dbms/connect/sdk-support-scope/)

## ISO input and range queries {#append90}

{{< dbms_since "v9.0.0" >}}

An explicit offset takes precedence. The exclusive upper bound leaves only the first row with
`1714978800123456789` nanoseconds.

```sql
CREATE LOG TABLE MB90_iso_readings (sensor VARCHAR(20), tm DATETIME, value DOUBLE);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06T07:00:00.123456789Z', 20.5);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06 16:00:01+09:00', 21.0);
SELECT sensor, TO_TIMESTAMP(tm) AS ns, value
  FROM MB90_iso_readings
 WHERE sensor = 'a'
   AND tm >= '2024-05-06T07:00:00Z'
   AND tm <  '2024-05-06T07:00:01Z';
```

You can pass the same format to APPEND on an open Python connection `conn`.

```python
conn.append("MB90_ISO_READINGS", [
    ("b", "2024-05-06T07:00:00.123456789Z", 22.0),
    ("b", "2024-05-06T16:00:01+09:00", 23.0),
])
```

| SDK | DATETIME |
|---|---|
| SQLCLI / ODBC | `SQL_APPEND_DATETIME_STRING`, `mDateStr`, `mFormatStr = "YYYY-MM-DD HH24:MI:SS"` |
| JDBC | APPEND, String |
| Node.js | `appendOpen`, `appendBatch`, `{ name: 'TM', type: 'datetime' }` |
| .NET | `AppendData`, String |

APPEND can convert values on the client first, so upgrade the server and SDK together. Specify an explicit offset for older servers and disable the .NET option that truncates to milliseconds. Store the time of a past observation in a DATETIME column separately from `_ARRIVAL_TIME`, which preserves arrival order.

Drop only the table you created for this date and time exercise.

```sql
DROP TABLE MB90_iso_readings;
```
