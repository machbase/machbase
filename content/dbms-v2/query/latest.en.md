---
type: dbms-v2
title: LATEST ON · Latest state per group
weight: 20
toc: true
original: /dbms/time-series-sql/latest/
description: Show the last valid time for each device on a dashboard even when collection intervals differ.
---

{{< dbms_since "v9.0.0" >}}

On a status dashboard, show the **timestamp and value of the last reading** for each device. In the [two-motor exercise](/dbms-v2/cookbook/latest/), M1 ends at 36 at 20 seconds and M2 at 85 at 14 seconds. Both motors report every 10 seconds, yet the last record for M2 precedes that for M1 by 6 seconds. Selecting only the latest time overall, 20 seconds, leaves M2 out.

`LATEST ON TIME PARTITION BY NAME` selects one row with the latest `TIME` for each `NAME`. The default time axis for a TAG table is BASETIME. For a LOG table or derived SELECT, specify `TIMESTAMP(time_column)`.

| What to find | Where to filter |
|---|---|
| Latest reading within a period | Filter by time before LATEST, as in [example 2](#example-2) |
| Last reading that was below the threshold | Filter by value before LATEST, as in [example 5](#example-5) |
| Devices whose last reading is below the threshold | Select the latest rows in a subquery, then test the values in the outer SELECT |

A group with no stored rows is absent from the result. A group whose last value is NULL can still appear. If several candidates share the latest time, see [Resolve ties](#example-9).

## Keys and Ordering {#keys-and-ordering}

Set the output order of the result with the outer ORDER BY. When candidates coincide at the latest time a logical order is required, and the default duplicate policy is an error. The column designated in LATEST must match the designated time axis.

In a composite PARTITION BY, an arrangement where VARCHAR is not last may fail to reduce a group to a single latest row. The composite key example uses the order **fixed-length numeric key K, then the VARCHAR key REGION last**. Do not generalize this example's behavior to arrangements that combine several string keys.

Examples 1–6 use the shared `TS13_STATUS` table, separate from the motors above. Times are in seconds from the shared reference time.

| Device | Region | Readings by time | Latest overall | Latest before 10 s |
|---|---|---|---:|---:|
| alpha | N | 1 at 0 s, 5 at 10 s | 5 | 1 |
| beta | S | 30 at 3 s, 42 at 12 s | 42 | 30 |
| gamma | N | 18 at 8 s | 18 | 18 |

The full definition of the writing order and argument restrictions is in [the full BNF of LATEST ON](/dbms-v2/sql/syntax/latest-on-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The latest row of every device](#example-1) | Success |
| 2 | [The latest row within a given time range](#example-2) | Success |
| 3 | [A specific set of devices](#example-3) | Success |
| 4 | [Restricting the input region with WHERE](#example-4) | Success |
| 5 | [A value filter before the latest is selected](#example-5) | Success |
| 6 | [A device with no input](#example-6) | Success |
| 7 | [A composite partition key](#example-7) | Success |
| 8 | [A non-DATETIME LATEST axis is rejected](#example-8) | Expected error |
| 9 | [A duplicate at the latest time is an error by default](#example-9) | Expected error |

## 1. The Latest Row of Every Device {#example-1}

One row at the latest time per tag, 3 rows in all. alpha gives the 5 at 10 seconds, beta the 42 at 12 seconds, and gamma, with only one observation, the 18 at 8 seconds. It picks by **time**, not by magnitude, so beta's 42 was not selected for being the largest value.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/01.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **3 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| beta | 42 |
| gamma | 18 |


## 2. The Latest Row within a Given Time Range {#example-2}

Restricting the input to times before 10 seconds removes the row at 10 seconds for alpha and the row at 12 seconds for beta. The last values become 1 at 0 seconds for alpha and 30 at 3 seconds for beta. LATEST ON operates on rows that pass WHERE and returns **the latest value within that range**. Use this to reconstruct the state of each device at a particular time.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/02.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE TIME<FROM_TIMESTAMP(1798729210000000000) LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **3 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 1 |
| beta | 30 |
| gamma | 18 |


## 3. A Specific Set of Devices {#example-3}

Picking only the target tags with `NAME IN (...)` still gives each tag the same latest value as example 1. That is because a key predicate merely removes groups and does not change the selection basis. This is the form to use when a dashboard queries only the machines visible on screen.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/03.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME IN ('alpha','gamma') LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **2 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 4. Restricting the Input Region with WHERE {#example-4}

`REGION='N'` leaves only alpha and gamma. beta's REGION is S, so it disappears group and all. The input can be narrowed by an attribute column rather than a time, and the latest values of the remaining groups are unchanged.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/04.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE REGION='N' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **2 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 5. A Value Filter before the Latest Is Selected {#example-5}

`VALUE<10` is applied **before** the latest is picked, not after. The rows satisfying it are only alpha's 1 and 5, and the later of those, 5, is returned. beta (30, 42) and gamma (18) have no satisfying row at all and drop out of the result. So when a tag's most recent observation fails the predicate, an **older** observation of that tag that does satisfy it can appear in the result as if it were the latest value. Do not use this form to find "machines whose current state is abnormal".

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/05.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE VALUE<10 LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **1 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |


## 6. A Device with No Input {#example-6}

A nonexistent tag returns zero rows. LATEST ON does not create a row for an empty group. To keep a fixed list of devices on a dashboard, put the device list on the left of a LEFT JOIN. See [Keep all registered devices](/dbms-v2/query/sample/tag-targets/) to identify silent devices.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/06.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME='missing' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **0 rows**.

| NAME | VALUE |
| --- | --- |


## 7. A Composite Partition Key {#example-7}

`PARTITION BY K,REGION` treats the combination of the two columns as the group. The three groups (1,N), (2,S), and (3,N) each yield a latest row, giving 3 rows. The numeric key K comes first and the variable-length string key REGION last. Without that order, a group may fail to collapse into a single row.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/07.json)

```sql
SELECT K,REGION,VALUE FROM TS13_KEYS TIMESTAMP(TIME) LATEST ON TIME PARTITION BY K,REGION ORDER BY K,REGION;
```

The result is **3 rows**.

| K | REGION | VALUE |
| --- | --- | --- |
| 1 | N | 5 |
| 2 | S | 42 |
| 3 | N | 18 |


## 8. A Non-DATETIME LATEST Axis Is Rejected {#example-8}

The ID in `LATEST ON ID` is an INTEGER, while the time axis declared with `TIMESTAMP(TIME)` is TIME. The two columns differ, so it is rejected. An increasing integer column cannot stand in for a time. The column designated in LATEST must be the same as the declared DATETIME time axis.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/08.json)

```sql
SELECT ID FROM TS13_TIES TIMESTAMP(TIME) LATEST ON ID PARTITION BY K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_TYPE).
```


## 9. A Duplicate at the Latest Time Is an Error by Default {#example-9}

For the same K, `TS13_TIES` has two readings at 18 seconds and one at 22 seconds. The `WHERE` below keeps only times before 20 seconds. Both rows at 18 seconds are now the latest. Without a rule, the database cannot tell which row came last and reports an error. Supply FIRST or LAST with a unique, non-NULL ordering key as in the [ASOF JOIN tie examples](/dbms-v2/query/joins/asof/#example-7).

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/latest/09.json)

```sql
SELECT l.ID FROM TS13_TIES l TIMESTAMP(TIME) WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000) LATEST ON TIME PARTITION BY K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

Use a sequence key such as `TIE LAST BY l.SEQ` to choose between rows at the latest time. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02010 / SQLSTATE 42601</summary>

```text
2010 - Syntax error: near token (E_TIE_CONFLICT).
```

[Compatibility with earlier servers](/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>
