---
title: "Store and query real-time data"
linkTitle: "Storage and SQL"
weight: 50
toc: true
---

Identify each symbol, server or vehicle so readings from different sources stay separate.
Each exercise includes SQL to create tables and verify the result.

{{< sector-links "load" >}}

## Worked example · Pump vibration {#pump}

Store the fixed values from the [first dashboard](/neo/getting-started/first-dashboard/) in the embedded DBMS.
`PUMP_07` identifies the pump, `TIME` is the measurement time and `VALUE` is vibration velocity in mm/s.

## Choose one loading path {#setup}

- **Already used HTTP?** Go directly to the checks below.
- **First time?** Open [pump.sql](/assets/industrial/pump.sql) in the [SQL editor](/neo/getting-started/sql-editor/).
  Select the entire script and run it once in an empty test database. It creates a table and inserts eight rows.
- **Using a standalone DBMS?** Follow the [matching SQL exercise](/dbms/getting-started/pump/).
  Rows written to a separate server do not automatically appear in Neo.

If `EDGE_PUMP` exists, leave the table intact and do not rerun the setup. Check the [schema](/assets/industrial/pump-create.sql) and tag.
If the name belongs to another table, switch to a separate test database.

## Check the result {#check}

```sql
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

```sql
SELECT TIME, VALUE FROM EDGE_PUMP
WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

Expect `N=8`, `LOW_V=2.1`, `PEAK=7.8` and `MEAN_V=3.25`. The fourth row of the second query is the peak.
The filter excludes `PUMP_08`. If you see 16 rows, check whether the file was submitted twice.

## Next steps {#next}

- Change the tag using [named arguments](/neo/getting-started/sql-editor/#named-args).
- Inspect a range in [Tag Analyzer](/neo/analysis/) and build a [Dashboard](/neo/visualization/) panel.
- See the [SQL reference](/dbms/sql/) for syntax and functions and the [TAG guide](/dbms/tables/tag/) for schema design.
