---
type: dbms-v2
toc: true
title: Sample data for functions
weight: 1
description: Compare counts, sums, and ranks for five readings of 10, 20, 20, 50, and NULL.
---

{{< dbms_since "v9.0.0" >}} Standard

## Start with five readings {#start-with-five-readings}

Run the [setup SQL](/assets/dbms-v2/functions/setup.sql) once in an empty practice database. If `V2_FN` already exists, leave it intact. Choose another name and update the table references in the examples.

```sql
CREATE TRANSACTION TABLE V2_FN (
    id INTEGER PRIMARY KEY, v DOUBLE, label VARCHAR(12)
);
INSERT INTO V2_FN VALUES (1, 10, 'A');
INSERT INTO V2_FN VALUES (2, 20, 'B');
INSERT INTO V2_FN VALUES (3, 20, 'C');
INSERT INTO V2_FN VALUES (4, 50, 'D');
INSERT INTO V2_FN VALUES (5, NULL, 'E');
```

## Compare with the expected results {#compare-with-the-expected-results}

| What to check | Result | Reason |
|---|---|---|
| [COUNT](/dbms-v2/sql/functions/count/) | 5 rows, 4 readings | One reading is NULL |
| [AVG](/dbms-v2/sql/functions/avg/) | 25 | Divide the sum of the four valid readings, 100, by 4 |
| [ARG_MAX](/dbms-v2/sql/functions/arg-max/) | ID 4 | The row with the maximum value of 50 |
| [LAST](/dbms-v2/sql/functions/last/) | NULL | The value for ID 5 is NULL |
| [LAST_NOT_NULL](/dbms-v2/sql/functions/last-not-null/) | 50 | ID 4 is the last row with a value |
| [RANK](/dbms-v2/sql/functions/rank/) | 1, 2, 2, 4, 5 | The two readings of 20 tie for second place |
| [DENSE_RANK](/dbms-v2/sql/functions/dense-rank/) | 1, 2, 2, 3, 4 | No rank is skipped after a tie |

The result type depends on the input expression and the server version. The short examples on each function page show the type returned by that expression. The last digits of approximate and floating-point values may vary with display precision.

Several functions use the same table in their first example. Once `V2_FN` is ready, you can skip `setup.sql`. To check the data in one query, run `SELECT COUNT(*), COUNT(v), SUM(v) FROM V2_FN;`. The results are 5, 4, and 100.

## Additional data for the reference examples {#additional-data-for-the-reference-examples}

An opening example without `FROM` needs no setup. The five rows above are enough for examples that read `V2_FN`. Download the following data only when a **Syntax and usage** example refers to another table. A block beginning with `Mach>` is a transcript. When typing a query yourself, leave out the prompt and output rows.

Run each setup file once in an empty practice database. If you find a table with the same name, switch to a different practice database. Keep the tables until you have finished every example that shares the data.

Run the command from the directory where you saved each file. Replace `127.0.0.1`, `5656`, and `SYS` with the host, port, and account for your practice database. To use another file, replace `sensors.sql` with its name.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f sensors.sql
```

Every sample table below has the prefix `V2F_`. For example, the full name of `SENSOR_LOG` is `V2F_SENSOR_LOG`.

| File | Names after the `V2F_` prefix |
|---|---|
| `sensors.sql` | SENSOR_LOG, EVENT_LOG, POWER_LOG, API_LOG, WEB_LOG, HOST_METRIC, RAW_TAB, SENSOR_TEXT, LOG_TABLE, USERS |
| `stats.sql` | SUM_TABLE, AVG_TABLE, MIN_TABLE, MAX_TABLE, STDDEV_TABLE, VAR_TABLE, FIRSTLAST_TABLE, SUMSQ_TABLE, CONCAT_TABLE, IPCOUNT_TABLE |
| `clocks.sql` | DATETIME_TABLE, TIME_BINS, EXTRACT_TABLE, DATETIME_TBL, UNIX_TABLE |

### Equipment and event samples {#sensors}

[SQL for the equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql)

Store five sensor readings at one-second intervals, 20, 25, 27, 20, and 28. Each `V2F_SENSOR_LOG` row includes the timestamp for the device and JSON with its temperature and status. The same file prepares additional input for maintenance logs, API latency, power, and other examples.

| Question | Table | Expected result |
|---|---|---|
| What is the median temperature? | `V2F_SENSOR_LOG` | [MEDIAN](/dbms-v2/sql/functions/median/) 25 |
| Which consecutive runs exceed 24? | `V2F_SENSOR_LOG` | [SERIES BY](/dbms-v2/sql/functions/series/) returns two runs with averages of 26 and 28 |
| Which alarm is most frequent? | `V2F_EVENT_LOG` | [MODE](/dbms-v2/sql/functions/mode/) returns alarm code 2 |
| What is the area under the power curve? | `V2F_POWER_LOG` | [AREA](/dbms-v2/sql/functions/area/) 48 kW·s |

### Samples for checking aggregates {#stats}

[Aggregate setup SQL](/assets/dbms-v2/en/functions/stats.sql)

Use [Choose an aggregate function](/dbms-v2/sql/functions/aggregation/) to calculate several statistics on the same input. In `V2F_STDDEV_TABLE`, group 1 contains 1 and 2, and group 2 contains 5 and 6. The means differ, but the spacing is identical. Both groups have a population standard deviation of 0.5 and a sample standard deviation of about 0.707107.

### Time conversion samples {#clocks}

[Date and time bucket setup SQL](/assets/dbms-v2/en/functions/clocks.sql)

The times in `V2F_TIME_BINS` are 09:00:00, 09:00:01, 09:00:03, and 09:01:03. With [DATE_TRUNC](/dbms-v2/sql/functions/datetime/#date_trunc) and two-second buckets, the readings at seconds 00 and 01 fall in the same bucket. A two-minute interval puts all four rows in a single bucket.

## Clean up {#clean-up}

Choose the cleanup SQL that matches the setup file you used. Check the table names and drop only those you created. Drop any views that depend on `V2F_SENSOR_LOG` first.

- [Five readings and V2_FN](/assets/dbms-v2/functions/cleanup.sql)
- [10 equipment and event sample tables](/assets/dbms-v2/en/functions/sensors-cleanup.sql)
- [10 tables for checking aggregates](/assets/dbms-v2/en/functions/stats-cleanup.sql)
- [5 time conversion sample tables](/assets/dbms-v2/en/functions/clocks-cleanup.sql)
