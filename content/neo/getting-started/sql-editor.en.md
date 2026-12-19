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

```sql
-- env: named.name='my-car'
SELECT * FROM example WHERE name = :name;
-- env: reset
```

The editor keeps the values for subsequent statements. Adding a new argument leaves earlier values in place. Clear them with `-- env: reset` when finished.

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
