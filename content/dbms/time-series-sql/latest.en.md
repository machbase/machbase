---
type: docs
title: '14.2 LATEST ON: Querying the Latest Value per Tag'
weight: 20
toc: true
aliases:
  - /dbms-9.0/time-series-sql/latest/
---

{{< dbms_since "v9.0.0" >}}

This is the query for a dashboard's opening screen, as in "what is the state of each machine right
now?".
You need only the single most recent row per tag, but writing it in plain SQL means deriving
MAX(TIME) per group and joining back to the source. LATEST ON handles that in one step and returns
one latest observation per tag or group. In `LATEST ON TIME PARTITION BY NAME`, TIME is the DATETIME
column to compare and PARTITION BY gives the group keys. TAG can use its default time axis, while
other inputs designate the axis with TIMESTAMP.

It selects the latest value from the input that passed WHERE. Restricting the time range returns
the latest value within that range rather than of the whole data. A value predicate is applied
first as well, so if the latest observation fails it, an earlier eligible observation can be
selected. It does not create rows for groups with no input.

## Keys and Ordering

Set the output order of the result with the outer ORDER BY. When candidates coincide at the latest
time a logical order is required, and the default duplicate policy is an error. The column
designated in LATEST must match the designated time axis.

In a composite PARTITION BY, an arrangement where VARCHAR is not last may fail to reduce a group to
a single latest row. The composite key example uses the order **fixed-length numeric key K, then the
VARCHAR key REGION last**. Do not generalize this example's behavior to arrangements that combine
several string keys.

The examples below use TS13_STATUS. alpha observed 1 and 5 at 0 and 10 seconds, beta observed 30 and
42 at 3 and 12 seconds, and gamma observed 18 at 8 seconds.
The REGION of alpha and gamma is N, and beta's is S.

The full definition of the writing order and argument restrictions is in
[the full BNF of LATEST ON](../../reference/sql/syntax/latest-on-syntax/).

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The latest row of every device](#example-1) | Working |
| 2 | [The latest row within a given time range](#example-2) | Working |
| 3 | [A specific set of devices](#example-3) | Working |
| 4 | [Restricting the input region with WHERE](#example-4) | Working |
| 5 | [A value filter before the latest is selected](#example-5) | Working |
| 6 | [A device with no input](#example-6) | Working |
| 7 | [A composite partition key](#example-7) | Working |
| 8 | [A non-DATETIME LATEST axis is rejected](#example-8) | Error check |
| 9 | [A duplicate at the latest time is an error by default](#example-9) | Error check |

## 1. The Latest Row of Every Device {#example-1}

One row at the latest time per tag, 3 rows in all.
alpha gives the 5 at 10 seconds, beta the 42 at 12 seconds, and gamma, with only one observation,
the 18 at 8 seconds.
It picks by **time**, not by magnitude, so beta's 42 was not selected for being the largest value.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/01.json)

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

Applying the predicate `TIME<10 seconds` drops alpha's 10-second row and beta's 12-second row from
the input.
So alpha selects the 1 at 0 seconds and beta the 30 at 3 seconds as their latest.
LATEST ON computes over the input that passed WHERE, so narrowing the range yields **the latest
value within that range** rather than of the whole data.
Use this property to query "what state each machine was in at a particular moment".

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/02.json)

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

Picking only the target tags with `NAME IN (...)` still gives each tag the same latest value as
example 1.
That is because a key predicate merely removes groups and does not change the selection basis.
This is the form to use when a dashboard queries only the machines visible on screen.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/03.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME IN ('alpha','gamma') LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **2 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 4. Restricting the Input Region with WHERE {#example-4}

`REGION='N'` leaves only alpha and gamma. beta's REGION is S, so it disappears group and all.
The input can be narrowed by an attribute column rather than a time, and the latest values of the
remaining groups are unchanged.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/04.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE REGION='N' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **2 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 5. A Value Filter before the Latest Is Selected {#example-5}

`VALUE<10` is applied **before** the latest is picked, not after.
The rows satisfying it are only alpha's 1 and 5, and the later of those, 5, is returned.
beta (30, 42) and gamma (18) have no satisfying row at all and drop out of the result.
So when a tag's most recent observation fails the predicate, an **older** observation of that tag
that does satisfy it can appear in the result as if it were the latest value.
Do not use this form to find "machines whose current state is abnormal".

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/05.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE VALUE<10 LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **1 rows**.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |


## 6. A Device with No Input {#example-6}

Specifying a tag that does not exist gives 0 rows.
LATEST ON does not create a row for a group with no input.
To show a fixed machine list on screen, put a table holding that list on the left and JOIN.
A result of 0 rows is not the same as a value of NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/06.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME='missing' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The result is **0 rows**.

| NAME | VALUE |
| --- | --- |


## 7. A Composite Partition Key {#example-7}

`PARTITION BY K,REGION` treats the combination of the two columns as the group.
The three groups (1,N), (2,S), and (3,N) each yield a latest row, giving 3 rows.
The numeric key K comes first and the variable-length string key REGION last.
Without that order, a group may fail to collapse into a single row.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/07.json)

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

The ID in `LATEST ON ID` is an INTEGER, while the time axis declared with `TIMESTAMP(TIME)` is
TIME.
The two columns differ, so it is rejected. An increasing integer column cannot stand in for a time.
The column designated in LATEST must be the same as the declared DATETIME time axis.

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/08.json)

```sql
SELECT ID FROM TS13_TIES TIMESTAMP(TIME) LATEST ON ID PARTITION BY K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_TYPE).
```


## 9. A Duplicate at the Latest Time Is an Error by Default {#example-9}

`TS13_TIES` holds two 18-second rows under the same K.
With two candidates at the latest time there is no way to know which one is "the last", so rather
than picking one arbitrarily it reports an error.
Resolve it by specifying FIRST or LAST with a non-empty, unique ordering key, as in
[the TIE example of ASOF JOIN](../joins/asof/#example-7).

[Download SQL](/assets/dbms-9.0/time-series-sql/latest/09.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/latest/09.json)

```sql
SELECT l.ID FROM TS13_TIES l TIMESTAMP(TIME) WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000) LATEST ON TIME PARTITION BY K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

Use a sequence key such as `TIE LAST BY l.SEQ` to choose between rows at the latest time.
[Resolve ties](../../troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02010 / SQLSTATE 42601</summary>

```text
2010 - Syntax error: near token (E_TIE_CONFLICT).
```

[Compatibility with earlier servers](../../troubleshooting/tie-conflict/#compatibility)

</details>
