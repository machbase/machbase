---
type: dbms
title: Query and analyze data
weight: 90
toc: true
description: Choose the SQL that answers your question. What was the state at a given time? How much did it change? Which observations should you keep?
aliases:
  - /dbms/time-series-sql/
  - /dbms-9.0/time-series-sql/
---

A **query** selects the rows and columns that answer a question. **Time-series analysis** uses
the order and spacing of observations to explain how values change. From one set of temperature
readings, the latest value shows the current state and hourly averages reveal the daily pattern.

**Aggregation** summarizes several observations with a value such as a mean or maximum.
**Interpolation** estimates a missing value from nearby observations. **Subsampling** selects
fewer original points for a chart. Decide whether the result should be a measurement, a summary
or an estimate.

A motor stops at 21 seconds. The readings on either side are at 18 and 22 seconds, so the nearest reading comes **after** the motor stopped. [Choose a JOIN](/dbms/query/joins/) based on whether you need the last actual reading before the stop or an estimate between the two readings.

| Question at 21 seconds | Time selected | Value |
|---|---|---:|
| Last reading before the stop | 18 s | 324 |
| Nearest measurement on either side | 22 s | 484 |
| Estimate by linear interpolation | 21 s | 444 |

{{< dbms-cards >}}
query/joins|Match events with sensor readings|Match readings taken at different times or interpolate a value
query/latest|Latest state of each sensor|Find the last reading of each sensor even when their timestamps differ
query/sample|Statistics by time interval|Choose a start time and decide how to handle empty intervals
query/subsample|Plot a subset of the original readings|Compare six methods for preserving bends and extremes in a waveform
query/rows|Running totals and moving averages|Choose how many previous rows to include with the current row
query/time-zones|Time zone conversion|Find the local time of an event in Seoul and New York
{{< /dbms-cards >}}

{{< dbms_since "v9.0.0" >}} These exercises use Standard Edition. The charts show results for the sample inputs. You can explore them without connecting to a server or changing any data.

Start by **selecting 21 seconds on the chart**. Then choose the setup below for the exercise you want to try.

| Task | What you need |
|---|---|
| Query your first three temperature readings and calculate the average | `V2_TEMPS` from [SELECT basics](/dbms/query/select/) |
| Compare alarms with measurements, find gaps, and select points to plot | The `TS13_` tables from [Set up the shared exercises](#exercise-setup) |
| Join on plant and equipment IDs and compare tie rules and window expressions | If an example has its own setup file, use the tables in that file |

For quotes at execution time, server load before errors and force at a joint position, choose the time
direction and tolerance first. Follow the SQL and results below.

{{< sector-links "analyze" >}}

## Contents {#contents}

| Section | Content |
|---|---|
| [Time-Series JOIN](/dbms/query/joins/) | State at an event, interpolation, time windows, and change points · [Join two sensors on the same device](/dbms/query/joins/splice/#single-key) · [Identify both plant and equipment](/dbms/query/joins/interpolate/#factory-device) |
| [LATEST ON](/dbms/query/latest/) | The latest observation per tag and per group |
| [SAMPLE BY and FILL](/dbms/query/sample/) | Time aggregation, missing-data handling, range, and alignment |
| [SUBSAMPLE](/dbms/query/subsample/) | Six ways to select original observations |
| [More sampling techniques](/dbms/query/sampling-advanced/) | Expected keys, cross PREV, and the window form |
| [ROWS window frames](/dbms/query/rows/) | Moving and cumulative aggregation · [Which rows to aggregate and which to display](/dbms/query/rows/#filter-scope) |
| [Changes per sensor](/dbms/sql/syntax/window-function-over-syntax/#window-expressions) | `LAG`, `LEAD`, `ABS` · [Window expression lab](/assets/dbms/en/9.0/time-series-sql/window-expression/samples.zip) |
| [Selection aggregates and compensated sums](/dbms/query/aggregates/) | Choosing a reference row and correcting summation error |
| [PIVOT](/dbms/query/pivot/) | Turning series into comparison columns |
| [SOURCE and PROVENANCE](/dbms/query/provenance/) | Tracing the source observations used in a computation |
| [Date and time calculations](/dbms/query/date-arithmetic/) | One calendar day vs. 24 hours |
| [Analysis by time zone](/dbms/query/time-zones/) | Reporting dates by region |

## SQL Syntax and Function Reference {#sql-syntax-and-function-reference}

| Topic | Formal syntax and function entry |
|---|---|
| Time-series joins | [TIMESTAMP, TIE, and seven time-series joins](/dbms/sql/syntax/time-series-join-syntax/) |
| Latest observation | [LATEST ON](/dbms/sql/syntax/latest-on-syntax/) |
| Aggregation and missing data | [SAMPLE, FILL, ALIGN, EXPECT KEYS](/dbms/sql/syntax/sample-fill-syntax/) |
| Source selection | [the SUBSAMPLE clause](/dbms/sql/syntax/subsample-syntax/) and [the selection window functions](/dbms/sql/functions/subsample/) |
| Moving and cumulative aggregation | [the full BNF of OVER and ROWS](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) |
| Selection and corrected aggregates | [the individual aggregate functions](/dbms/sql/functions/aggregation/#first_not_null) |
| Pivot | [the full PIVOT BNF](/dbms/sql/syntax/pivot-syntax/#pivot-bnf) |
| Source tracing | [WITH SOURCE and WITH PROVENANCE](/dbms/sql/syntax/source-provenance-syntax/) |

## Exercise Setup {#exercise-setup}

{{< dbms-path "Individual exercises" "Check that the practice database is empty" "Load the shared data once" "Run the SQL you chose and compare results" "Clean up after the last exercise" >}}

Download the [exercise files](/assets/dbms/en/9.0/time-series-sql/samples.zip). The `setup.sql` script creates **20 tables** with names beginning with `TS13_` and loads the sample data. Use a separate 9.0 Standard practice database isolated from production data. Review the [table names](#the-full-cleanup-sql) first. If any of those objects already exist, choose a different database.

### 1. Choose one way to run the exercises {#1-choose-one-way-to-run-the-exercises}

| Method | Start with | When it finishes |
|---|---|---|
| Run one statement at a time and compare results | [setup.sql](/assets/dbms/en/9.0/time-series-sql/setup.sql) | The tables are ready for the next example |
| Run all 163 examples expected to succeed | [all-normal.sql](/assets/dbms/en/9.0/time-series-sql/all-normal.sql) | The script sets up the tables, runs the queries, and drops the tables |
| Check the results against expected values with Python | `README.md` and `verify_samples.py` in the archive | The verifier handles setup and cleanup |

> Start each method with an **empty practice database**. If you have already run `setup.sql`,
> do not rerun setup or run `all-normal.sql`. Doing so can cause creation errors, insert duplicate rows,
> or drop existing tables.

### 2. Check the setup with the first query {#2-check-the-setup-with-the-first-query}

The following steps run individual exercises. Check the host, account, and port in [machsql connection options](/dbms/reference/command-line-tools/machsql/). Use the same database and time zone in both commands. Uppercase `-P` sets the port and lowercase `-p` sets the password. Replace the default practice account below with the one for your environment.

```bash
unzip samples.zip -d time-series-sql
cd time-series-sql
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER --timezone +0900 -f setup.sql
```

Run the next file only if setup finished without errors. If even one statement failed, stop and check the target database and the tables created so far. Do not run the full cleanup script on a partial setup.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER --timezone +0900 -f joins/asof/01.sql
```

The [first ASOF query](/dbms/query/joins/asof/#example-1) returns all six alarms. Start by checking these three rows. `EVENT_S` and `MOTOR_S` are seconds since the reference time.

| EVENT_ID | EVENT_S | MOTOR_S | MOTOR_VALUE | What to check |
|---:|---:|---:|---:|---|
| 1 | 10 | 10 | 100 | A reading at the exact event time qualifies |
| 2 | 21 | 18 | 324 | The reading is 3 seconds old, within the 5-second tolerance |
| 6 | 60 | NULL | NULL | The last reading at 50 seconds is too old |

If you get more than six rows or a tie error, check whether you loaded the data twice. Row 6 should have NULL in its last two columns. Keep the row and leave both values as NULL.

### 3. Run an example of your choice {#3-run-an-example-of-your-choice}

Choose the `NN.sql` file matching the example number on the page. Compare the output with `NN.json` beside it. The regular queries in the shared exercises are independent. The 51 examples marked **Expected error** deliberately violate a rule. Run those statements individually as needed. For examples that create additional tables, follow the steps on that page in order.

| Input | Row count | Use case |
|---|---:|---|
| `TS13_EVENT`, `TS13_MOTOR` | 6, 18 | Match alarms with irregular motor readings by time |
| `TS13_FILL`, `TS13_NULL` | 5, 3 | Compare an empty interval with an observation whose value is NULL |
| `TS13_TIES`, `TS13_BAD_TIES` | 3 each | Detect duplicate timestamps and sequence numbers |
| `TS13_SUB`, `TS13_SDT`, `TS13_LINE` | 8, 6, 6 | Compare methods for selecting a subset of the original rows |

### 4. Clean up after the last exercise {#4-clean-up-after-the-last-exercise}

[cleanup.sql](/assets/dbms/en/9.0/time-series-sql/cleanup.sql) drops the `TS13_` tables and all their rows. Keep the tables if you plan to run more examples. Check that you are connected to the same server and database you used for setup and that you created every object on the [cleanup list](#the-full-cleanup-sql) during this exercise. Then run the file once. For any additional tables, follow the cleanup steps on the page that created them.

## Times and Result Tables {#times-and-result-tables}

The common reference is **2027-01-01 00:00:00 +09:00**, whose absolute nanosecond value is `1798729200000000000`. Inputs are given with FROM_TIMESTAMP to avoid differences in date string parsing. EVENT_S, MOTOR_S, S, and the like are the seconds elapsed from that reference. TIME_NS is the source absolute nanosecond value. The DATETIME display format and time zone can vary with the client and session settings, so use TO_TIMESTAMP values for absolute time comparisons. The TIME ZONE of SAMPLE is a bucket boundary setting, which is different from a display setting.

For long results, the tables show the first few rows and the total row count. In the full JSON output, `rows` uses `null` for SQL NULL. The last digits of floating-point values can vary with display precision. Use [source and provenance](/dbms/query/provenance/) to tell a missing match from a matching row with no measured value. The calendar and daylight saving examples use separate timestamps from 2024 in `TS13_CAL`.

## The Full Setup SQL {#the-full-setup-sql}

This is the same SQL as the downloaded `setup.sql`. If you ran that file, use this block for reference only.

```sql
-- Run once in a dedicated practice database. Stop if any object with the same name exists.
CREATE TAG TABLE TS13_EVENT(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED, ID INTEGER);
CREATE TAG TABLE TS13_MOTOR(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED, ID INTEGER);
CREATE TAG TABLE TS13_FILL(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED, ID INTEGER);
CREATE TAG TABLE TS13_STATUS(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED, ID INTEGER, REGION VARCHAR(8));
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729210000000000),1,1);
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729221000000000),2,2);
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729230000000000),3,3);
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729241000000000),4,4);
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729246000000000),5,5);
INSERT INTO TS13_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729260000000000),6,6);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729200000000000),0,101);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729204000000000),16,102);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729208000000000),64,103);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729210000000000),100,104);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729212000000000),144,105);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729216000000000),256,106);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729218000000000),324,107);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729222000000000),484,108);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729224000000000),576,109);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729228000000000),784,110);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729230000000000),900,111);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729232000000000),1024,112);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729236000000000),1296,113);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729238000000000),1444,114);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729242000000000),1764,115);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729244000000000),1936,116);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729248000000000),2304,117);
INSERT INTO TS13_MOTOR VALUES('edu27_main',FROM_TIMESTAMP(1798729250000000000),2500,118);
INSERT INTO TS13_FILL VALUES('A',FROM_TIMESTAMP(1798729200000000000),20,201);
INSERT INTO TS13_FILL VALUES('A',FROM_TIMESTAMP(1798729202000000000),24,202);
INSERT INTO TS13_FILL VALUES('A',FROM_TIMESTAMP(1798729205000000000),30,203);
INSERT INTO TS13_FILL VALUES('B',FROM_TIMESTAMP(1798729201000000000),10,204);
INSERT INTO TS13_FILL VALUES('B',FROM_TIMESTAMP(1798729204000000000),16,205);
INSERT INTO TS13_STATUS VALUES('alpha',FROM_TIMESTAMP(1798729200000000000),1,1,'N');
INSERT INTO TS13_STATUS VALUES('alpha',FROM_TIMESTAMP(1798729210000000000),5,2,'N');
INSERT INTO TS13_STATUS VALUES('beta',FROM_TIMESTAMP(1798729203000000000),30,3,'S');
INSERT INTO TS13_STATUS VALUES('beta',FROM_TIMESTAMP(1798729212000000000),42,4,'S');
INSERT INTO TS13_STATUS VALUES('gamma',FROM_TIMESTAMP(1798729208000000000),18,5,'N');
CREATE LOG TABLE TS13_TIES(ID INTEGER,K INTEGER,TIME DATETIME,VALUE DOUBLE,SEQ INTEGER,NAME VARCHAR(40));
CREATE LOG TABLE TS13_BAD_TIES(ID INTEGER,K INTEGER,TIME DATETIME,VALUE DOUBLE,SEQ INTEGER,NAME VARCHAR(40));
INSERT INTO TS13_TIES VALUES(301,1,FROM_TIMESTAMP(1798729218000000000),324,1,'edu27_main');
INSERT INTO TS13_TIES VALUES(302,1,FROM_TIMESTAMP(1798729218000000000),325,2,'edu27_main');
INSERT INTO TS13_TIES VALUES(303,1,FROM_TIMESTAMP(1798729222000000000),484,3,'edu27_main');
INSERT INTO TS13_BAD_TIES VALUES(301,1,FROM_TIMESTAMP(1798729218000000000),324,1,'edu27_main');
INSERT INTO TS13_BAD_TIES VALUES(302,1,FROM_TIMESTAMP(1798729218000000000),325,1,'edu27_main');
INSERT INTO TS13_BAD_TIES VALUES(303,1,FROM_TIMESTAMP(1798729222000000000),484,3,'edu27_main');
CREATE LOG TABLE TS13_REF(ID INTEGER,K INTEGER,TIME DATETIME);
INSERT INTO TS13_REF VALUES(1,1,FROM_TIMESTAMP(1798729201000000000));
INSERT INTO TS13_REF VALUES(2,1,FROM_TIMESTAMP(1798729203000000000));
INSERT INTO TS13_REF VALUES(3,1,FROM_TIMESTAMP(1798729209000000000));
INSERT INTO TS13_REF VALUES(4,2,FROM_TIMESTAMP(1798729201000000000));
CREATE LOG TABLE TS13_RAW(ID INTEGER,K INTEGER,TIME DATETIME,V INTEGER,AR INT32[2],D DECIMAL(10,2));
INSERT INTO TS13_RAW VALUES(401,1,FROM_TIMESTAMP(1798729200000000000),20,[0,10],20.50);
INSERT INTO TS13_RAW VALUES(402,1,FROM_TIMESTAMP(1798729202000000000),24,[2,12],24.50);
INSERT INTO TS13_RAW VALUES(403,1,FROM_TIMESTAMP(1798729205000000000),30,[5,15],30.50);
CREATE LOG TABLE TS13_L(ID INTEGER,K VARCHAR(8),TIME DATETIME,V DOUBLE);
CREATE LOG TABLE TS13_R(ID INTEGER,K VARCHAR(8),TIME DATETIME,V DOUBLE);
INSERT INTO TS13_L VALUES(1,'A',FROM_TIMESTAMP(1798729200000000000),10);
INSERT INTO TS13_L VALUES(2,'B',FROM_TIMESTAMP(1798729201000000000),20);
INSERT INTO TS13_L VALUES(3,NULL,FROM_TIMESTAMP(1798729202000000000),30);
INSERT INTO TS13_R VALUES(101,'A',FROM_TIMESTAMP(1798729200000000000),5);
INSERT INTO TS13_R VALUES(102,'A',FROM_TIMESTAMP(1798729201000000000),6);
INSERT INTO TS13_R VALUES(103,'C',FROM_TIMESTAMP(1798729202000000000),7);
INSERT INTO TS13_R VALUES(104,NULL,FROM_TIMESTAMP(1798729203000000000),8);
CREATE LOG TABLE TS13_SUB(ID INTEGER,TIME DATETIME,V DOUBLE);
CREATE LOG TABLE TS13_SDT(ID INTEGER,TIME DATETIME,V DOUBLE);
CREATE LOG TABLE TS13_LINE(ID INTEGER,TIME DATETIME,V DOUBLE);
INSERT INTO TS13_SUB VALUES(0,FROM_TIMESTAMP(1798729200000000000),0);
INSERT INTO TS13_SUB VALUES(1,FROM_TIMESTAMP(1798729201000000000),4);
INSERT INTO TS13_SUB VALUES(2,FROM_TIMESTAMP(1798729202000000000),2);
INSERT INTO TS13_SUB VALUES(3,FROM_TIMESTAMP(1798729203000000000),7);
INSERT INTO TS13_SUB VALUES(4,FROM_TIMESTAMP(1798729204000000000),-1);
INSERT INTO TS13_SUB VALUES(5,FROM_TIMESTAMP(1798729205000000000),5);
INSERT INTO TS13_SUB VALUES(6,FROM_TIMESTAMP(1798729206000000000),1);
INSERT INTO TS13_SUB VALUES(7,FROM_TIMESTAMP(1798729207000000000),3);
INSERT INTO TS13_SDT VALUES(0,FROM_TIMESTAMP(1798729200000000000),20);
INSERT INTO TS13_SDT VALUES(1,FROM_TIMESTAMP(1798729201000000000),21);
INSERT INTO TS13_SDT VALUES(2,FROM_TIMESTAMP(1798729202000000000),22.25);
INSERT INTO TS13_SDT VALUES(3,FROM_TIMESTAMP(1798729203000000000),23);
INSERT INTO TS13_SDT VALUES(4,FROM_TIMESTAMP(1798729204000000000),24);
INSERT INTO TS13_SDT VALUES(5,FROM_TIMESTAMP(1798729205000000000),30);
INSERT INTO TS13_LINE VALUES(0,FROM_TIMESTAMP(1798729200000000000),20);
INSERT INTO TS13_LINE VALUES(1,FROM_TIMESTAMP(1798729201000000000),21);
INSERT INTO TS13_LINE VALUES(2,FROM_TIMESTAMP(1798729202000000000),22);
INSERT INTO TS13_LINE VALUES(3,FROM_TIMESTAMP(1798729203000000000),23);
INSERT INTO TS13_LINE VALUES(4,FROM_TIMESTAMP(1798729204000000000),24);
INSERT INTO TS13_LINE VALUES(5,FROM_TIMESTAMP(1798729205000000000),25);
CREATE LOG TABLE TS13_MIX(ID INTEGER,TIME DATETIME,V DOUBLE);
INSERT INTO TS13_MIX VALUES(1,FROM_TIMESTAMP(1798729200000000000),10);
INSERT INTO TS13_MIX VALUES(2,FROM_TIMESTAMP(1798729200500000000),30);
INSERT INTO TS13_MIX VALUES(3,FROM_TIMESTAMP(1798729202000000000),40);
CREATE LOG TABLE TS13_PIVOT(ID INTEGER,K INTEGER,TIME DATETIME,V DOUBLE);
INSERT INTO TS13_PIVOT VALUES(1,1,FROM_TIMESTAMP(1798729201000000000),20);
INSERT INTO TS13_PIVOT VALUES(2,1,FROM_TIMESTAMP(1798729202000000000),24);
INSERT INTO TS13_PIVOT VALUES(3,1,FROM_TIMESTAMP(1798729203000000000),30);
INSERT INTO TS13_PIVOT VALUES(4,2,FROM_TIMESTAMP(1798729204000000000),5);
INSERT INTO TS13_PIVOT VALUES(5,2,FROM_TIMESTAMP(1798729205000000000),7);
CREATE TRANSACTION TABLE TS13_AGG(ID INTEGER PRIMARY KEY,K INTEGER,V DOUBLE,Q INTEGER,P DECIMAL(12,2));
INSERT INTO TS13_AGG VALUES(1,1,NULL,4,NULL);
INSERT INTO TS13_AGG VALUES(2,1,20,2,20.25);
INSERT INTO TS13_AGG VALUES(3,1,30,2,30.25);
INSERT INTO TS13_AGG VALUES(4,1,40,NULL,40.25);
INSERT INTO TS13_AGG VALUES(5,2,NULL,NULL,NULL);
CREATE TRANSACTION TABLE TS13_SUM(ID INTEGER PRIMARY KEY,V DOUBLE);
INSERT INTO TS13_SUM VALUES(1,10000000000000000);
INSERT INTO TS13_SUM VALUES(2,1);
INSERT INTO TS13_SUM VALUES(3,-10000000000000000);
CREATE LOG TABLE TS13_CAL(ID INTEGER,TIME DATETIME,V DOUBLE);
INSERT INTO TS13_CAL VALUES(1,FROM_TIMESTAMP(1711800000000000000),1);
INSERT INTO TS13_CAL VALUES(2,FROM_TIMESTAMP(1711886400000000000),2);
INSERT INTO TS13_CAL VALUES(3,FROM_TIMESTAMP(1711972800000000000),3);
INSERT INTO TS13_CAL VALUES(4,FROM_TIMESTAMP(1729944000000000000),4);
INSERT INTO TS13_CAL VALUES(5,FROM_TIMESTAMP(1730030400000000000),5);
INSERT INTO TS13_CAL VALUES(6,FROM_TIMESTAMP(1730116800000000000),6);
CREATE LOG TABLE TS13_NULL(NAME VARCHAR(40),TIME DATETIME,VALUE DOUBLE,ID INTEGER);
INSERT INTO TS13_NULL VALUES('N',FROM_TIMESTAMP(1798729200000000000),NULL,201);
INSERT INTO TS13_NULL VALUES('N',FROM_TIMESTAMP(1798729202000000000),24,202);
INSERT INTO TS13_NULL VALUES('N',FROM_TIMESTAMP(1798729205000000000),30,203);
CREATE LOG TABLE TS13_KEYS(ID INTEGER,K INTEGER,REGION VARCHAR(8),TIME DATETIME,VALUE DOUBLE);
INSERT INTO TS13_KEYS VALUES(1,1,'N',FROM_TIMESTAMP(1798729200000000000),1);
INSERT INTO TS13_KEYS VALUES(2,1,'N',FROM_TIMESTAMP(1798729210000000000),5);
INSERT INTO TS13_KEYS VALUES(3,2,'S',FROM_TIMESTAMP(1798729203000000000),30);
INSERT INTO TS13_KEYS VALUES(4,2,'S',FROM_TIMESTAMP(1798729212000000000),42);
INSERT INTO TS13_KEYS VALUES(5,3,'N',FROM_TIMESTAMP(1798729208000000000),18);
EXEC TABLE_FLUSH(TS13_KEYS);
EXEC TABLE_FLUSH(TS13_NULL);
EXEC TABLE_FLUSH(TS13_EVENT);
EXEC TABLE_FLUSH(TS13_MOTOR);
EXEC TABLE_FLUSH(TS13_FILL);
EXEC TABLE_FLUSH(TS13_STATUS);
EXEC TABLE_FLUSH(TS13_TIES);
EXEC TABLE_FLUSH(TS13_BAD_TIES);
EXEC TABLE_FLUSH(TS13_REF);
EXEC TABLE_FLUSH(TS13_RAW);
EXEC TABLE_FLUSH(TS13_L);
EXEC TABLE_FLUSH(TS13_R);
EXEC TABLE_FLUSH(TS13_SUB);
EXEC TABLE_FLUSH(TS13_SDT);
EXEC TABLE_FLUSH(TS13_LINE);
EXEC TABLE_FLUSH(TS13_MIX);
EXEC TABLE_FLUSH(TS13_PIVOT);
EXEC TABLE_FLUSH(TS13_CAL);
```

## The Full Cleanup SQL {#the-full-cleanup-sql}

This is the content of `cleanup.sql`. If any setup statement failed, first identify the objects that were actually created.

```sql
-- Drop only the practice objects you created with setup.sql.
DROP TABLE TS13_KEYS;
DROP TABLE TS13_NULL;
DROP TABLE TS13_CAL;
DROP TABLE TS13_SUM;
DROP TABLE TS13_AGG;
DROP TABLE TS13_PIVOT;
DROP TABLE TS13_MIX;
DROP TABLE TS13_LINE;
DROP TABLE TS13_SDT;
DROP TABLE TS13_SUB;
DROP TABLE TS13_R;
DROP TABLE TS13_L;
DROP TABLE TS13_RAW;
DROP TABLE TS13_REF;
DROP TABLE TS13_BAD_TIES;
DROP TABLE TS13_TIES;
DROP TABLE TS13_STATUS;
DROP TABLE TS13_FILL;
DROP TABLE TS13_MOTOR;
DROP TABLE TS13_EVENT;
```
