---
title: SQL editor
type: docs
weight: 16
toc: true
---

See the [DBMS SQL reference](/dbms/sql/) for syntax and functions. Use the Neo web editor to run a query, plot the results, and download them as CSV.

## Open the editor and run a query {#run}

Sign in to the [web UI](/neo/getting-started/webui/), open a new tab, and select **SQL**.

{{< figure src="/images/web-sql-pick.png" alt="SQL card in a new tab" width="600" >}}

1. Check the database selector above the editor. The screenshot shows `MACHBASEDB`.
2. Enter a statement ending with a semicolon in the editor on the left.
3. Click <img src="/images/neo/sql-editor/sql_run_icon.png" alt="Run" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> at the upper left or press `Ctrl+Enter` (`Cmd+Enter` on macOS).
4. Check **RESULT** on the right. The console at the bottom shows execution logs and errors.

{{< figure src="/images/web-select.png" alt="SQL editor and results" >}}

## Change input values with Named Args {#named-args}

The editor uses the `-- env:` comment to set values for named arguments. This example selects the `my-car` tag in the `EXAMPLE` table. If you loaded the [CSV import example](/neo/import-export/#example), replace `my-car` with `name-0`.

For each example, **select the whole block** from `-- env:` through `-- env: reset`.
Press `Ctrl+Enter` (`Cmd+Enter` on macOS). If the cursor is on the final `reset` line
with no selection, the editor may show no query results. When you run several queries
together, **RESULT** shows the last result.

```sql
-- env: named.name='my-car'
SELECT * FROM example WHERE name = :name;
-- env: reset
```

The editor keeps the values for subsequent statements. Adding a new argument leaves earlier values in place. Clear them with `-- env: reset` when finished.

### Specify a type for a named argument {#named-arg-types}

The editor passes untyped values in `-- env:` as strings, even when they look like numbers such as
`007`. Use `type(value)` to pass an integer to a function or compare a timestamp with a `DATETIME` column.

```sql
-- env: named.epoch=long(1793577127279628041)
SELECT FROM_TIMESTAMP(:epoch);

-- env: tz=Asia/Seoul named.since=datetime('2026-11-02 10:32:07.197719833')
SELECT name, time, value FROM example
WHERE time >= :since ORDER BY time LIMIT 5;
-- env: reset
```

- `long(...)` passes nanoseconds since the Unix epoch as a 64-bit integer.
  The first query converts that number to a timestamp with `FROM_TIMESTAMP`.
- `datetime(...)` passes a timestamp directly. The second query returns the first five readings
  at or after the specified time in Seoul.
- Quote the date and time inside the parentheses if they contain a space. Without an offset, the
  editor uses `tz` at the time you declare the argument, or UTC if `tz` is unset.
  An explicit offset takes precedence, as in `datetime(2026-11-02T10:32:07+09:00)`.

| Type | Aliases | Value |
|---|---|---|
| `short` | `int16` | 16-bit signed integer |
| `ushort` | `uint16` | 16-bit unsigned integer |
| `int` | `integer`, `int32` | 32-bit signed integer |
| `uinteger` | `uint32` | `0` through `4294967294` |
| `long` | `int64` | 64-bit signed integer |
| `ulong` | `uint64` | `0` through `18446744073709551614` |
| `float` | `float32` | Single-precision floating-point number |
| `double` | `float64` | Double-precision floating-point number |
| `datetime` | — | Date and time |
| `string` | — | Quoted text |

Machbase reserves `4294967295` for `uinteger` and `18446744073709551615` for `ulong` to
represent `NULL`. Passing either value as a number causes an error, as does an out-of-range
value such as `short(32768)`.

To pass `long(123)` as text, quote the entire value with `named.label="long(123)"` or use
`named.label=string('long(123)')`. [TQL's `named()` function](/neo/tql/src/#named)
accepts the same types.

## Update and delete one row with the same arguments {#modify-data}

Use the [EXAMPLE table](/neo/api-http/create-drop/#create-table) in a test database.
[Updating time-series data in a TAG table](/dbms/tables/tag/tag-data-update-correction/)
requires Machbase **Standard Edition**. Each statement reuses `:name` and `:time`.
The `int64(...)` argument preserves the timestamp down to the nanosecond.

**1. Check the tag and timestamp**

The count should be `0`. If any rows match, replace `my-car` with an unused tag name
in all three blocks and check again.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
SELECT COUNT(*) AS matches FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**2. Insert and update one row**

Change `value` from `1.50` to `1.61` for the same tag and timestamp.
[`TABLE_FLUSH`](/dbms/sql/syntax/execute-procedure-syntax/#table_flush) flushes the table’s input
buffer so the update can find the new row immediately. You do not need to flush after every
insert in production.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
INSERT INTO example (name, time, value)
VALUES (:name, :time, 1.50);
EXEC TABLE_FLUSH(example);

UPDATE example SET value = 1.61
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**3. Verify the result and delete the test row**

Check that the previous `SELECT` returned only the row you inserted and that its `value` is
`1.61`. Before running `DELETE`, verify that its `WHERE` clause targets the same tag and timestamp.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
DELETE FROM example
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

After deletion, the final `SELECT` returns no rows. `-- env: reset` clears the editor's named arguments.

## Plot the result {#chart}

Select **CHART** in the results panel. The first column supplies the X axis and the second supplies the Y axis. To change them, select the timestamp under **X Axis** and the reading under **Y Axis**, then click ▶.

{{< figure src="/images/web-select-chart.jpg" alt="Line chart and axis selectors" width="560" >}}

## Download CSV {#csv}

Click <img src="/images/neo/sql-editor/sql_download_icon.png" alt="Download CSV" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> at the top right of the results panel. The table shows 50 rows per page. The CSV includes the header and **all rows returned by the query**, using the editor’s time format and time zone.

{{< figure src="/images/neo/sql-editor/web-select-download.png" alt="CSV download button" width="570" >}}

## Editor commands {#commands}

The Neo SQL editor recognizes the following commands. Other clients may use different commands.

### List tables {#show-tables}

```text
show tables;
```

{{< figure src="/images/neo/sql-editor/web-show-tables.png" alt="List tables" >}}

### Inspect columns and indexes {#desc}

```text
desc example;
```

{{< figure src="/images/neo/sql-editor/web-desc-table.png" alt="Inspect columns and indexes" >}}

### List tags in a TAG table {#show-tags}

```text
show tags example;
```

{{< figure src="/images/neo/sql-editor/web-show-tags.png" alt="List tags in a TAG table" >}}

## Related DBMS documentation {#dbms}

- [TAG tables](/dbms/tables/tag/)
- [Per-tag statistics](/dbms/tables/tag/query-analysis/#per-tag-statistics-in-v-table-stat)
- [ROLLUP aggregation](/dbms/tables/rollup/)
- [Automatic deduplication](/dbms/tables/tag/operations-lifecycle/#automatic-deduplication)
- [Reject out-of-range readings with LSL and USL](/dbms/tables/tag/table-structure-schema/#design-lsl-and-usl-limits)
- [Data retention policies](/dbms/operations/admin/policy-data-retention/)
- [Backup, restore, and mount](/dbms/operations/admin/backup-restore-mount/)
