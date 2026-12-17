---
type: docs
title: '14.1.7 Comparing an Ordinary JOIN with a Time-Series JOIN'
weight: 70
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/ordinary/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} The chapter exercises use 9.0 Standard Edition. Ordinary JOIN syntax is available from the 8.5 series.

This shows what changes if you try to do the same work with an ordinary JOIN instead of a
time-series JOIN.
The section is for comparison; it is not advice to use an ordinary JOIN on time-series data.

**An ordinary JOIN does not pick one row.**
It returns **every combination** that satisfies the ON predicate.
Comparing only the keys, as in `ON e.NAME=m.NAME`, pairs all 6 event rows with all 18 motor rows,
giving `6 × 18 = 108` rows (example 4).

On the same data [ASOF JOIN](../asof/) returns 6 rows.
That is because it picks only the one preceding observation per event.
A time-series JOIN handles that "pick one row" in a single line of SQL.
To get the same result with an ordinary JOIN you would have to derive the maximum time per group
and join again.

INNER keeps only matching combinations, LEFT also keeps unmatched left-hand rows, and RIGHT also
keeps unmatched right-hand rows.
In the common exercise data every row shares the same NAME, so all three give 108 rows and the
difference does not show.

So separate data, TS13_L and TS13_R, is used to see the difference.

| Table | Content |
|---|---|
| TS13_L | ID 1 (K=A), 2 (K=B), 3 (K=NULL) |
| TS13_R | ID 101 (K=A, V=5), 102 (K=A, V=6), 103 (K=C, V=7), 104 (K=NULL, V=8) |

A is on both sides, B only on the left, and C only on the right, and each side has one NULL key.

The result changes depending on whether a predicate goes in the `ON` or the `WHERE`. That is the
point of this section.

| Position | Effect |
|---|---|
| A predicate added to `ON` | Reduces the **candidates** to pair with. Unmatched rows on the preserved side remain. |
| A predicate added to `WHERE` | Filters **the finished result**. NULL-extended rows are removed. |

So requiring in a `WHERE` after a LEFT JOIN that a right-hand column be non-NULL removes every
NULL-extended row and makes it effectively an INNER JOIN (example 7).
When left-hand rows disappear despite a LEFT JOIN, suspect this case.

**NULL keys do not match each other.** In an ordinary equality comparison `NULL = NULL` is not
true, so the NULL-key rows on each side are not paired and each remains unmatched.

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

### Joining three or more tables

In Machbase 9.0 Standard Edition,
[multiple inner joins](../../../reference/sql/syntax/select-syntax/#multi-inner-join) can connect
the new table using columns from several earlier inputs. A
[range self join](../../../reference/sql/syntax/select-syntax/#inner-self-range) returns every
matching row in each interval.

Time-series joins can select a preceding observation, interpolate a value or merge event times.
Follow the time predicates and `TIE` rules in the
[time-series JOIN syntax](../../../reference/sql/syntax/time-series-join-syntax/).

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [INNER: all combinations and the unmatched](#example-1) | Working |
| 2 | [INNER: restricting candidate values in the ON](#example-2) | Working |
| 3 | [A WHERE after INNER removes NULL extension](#example-3) | Working |
| 4 | [INNER on the common data: 108 rows](#example-4) | Working |
| 5 | [LEFT: all combinations and the unmatched](#example-5) | Working |
| 6 | [LEFT: restricting candidate values in the ON](#example-6) | Working |
| 7 | [A WHERE after LEFT removes NULL extension](#example-7) | Working |
| 8 | [LEFT on the common data: 108 rows](#example-8) | Working |
| 9 | [RIGHT: all combinations and the unmatched](#example-9) | Working |
| 10 | [RIGHT: restricting candidate values in the ON](#example-10) | Working |
| 11 | [A WHERE after RIGHT removes NULL extension](#example-11) | Working |
| 12 | [RIGHT on the common data: 108 rows](#example-12) | Working |

## 1. INNER: All Combinations and the Unmatched {#example-1}

Left-hand ID 1 with K=A pairs with **both** right-hand ID 101 and 102, giving 2 rows.
A time-series JOIN would have picked just one of them here.

Left-hand ID 2 (K=B) has no match and is excluded by INNER, and ID 3 (K=NULL) does not match the
right-hand NULL key and is excluded as well.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 2. INNER: Restricting Candidate Values in the ON {#example-2}

Adding `r.V>5` to the `ON` drops ID 101, whose V is 5, from the candidates, leaving 1 row.
INNER has no preserved side, so the result is the same whether the predicate sits in the `ON` or the
`WHERE`.
The difference appears with LEFT and RIGHT (examples 6 and 10).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

The result is **1 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |


## 3. A WHERE after INNER Removes NULL Extension {#example-3}

An INNER JOIN never creates NULL-extended rows in the first place, so requiring in the `WHERE` that
both IDs be non-NULL gives the same result as example 1.
That predicate matters with LEFT and RIGHT (examples 7 and 11).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 4. INNER on the Common Data: 108 Rows {#example-4}

Returning to the common exercise data and joining on `ON e.NAME=m.NAME` alone gives 108 rows.
That is because the NAME of all 6 event rows and all 18 motor rows is the same, so every `6 × 18`
combination is formed.

On the same data [ASOF example 1](../asof/#example-1) gives 6 rows.
That difference is what it means for a time-series JOIN to guarantee "one row per event".
Joining on keys alone without a time condition grows the result row count as the product of the data
volumes.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e INNER JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

The first 8 of **108 rows**.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 5. LEFT: All Combinations and the Unmatched {#example-5}

Being a LEFT JOIN, unmatched left-hand rows survive too, giving 4 rows.
ID 1 expands into two rows with 101 and 102, while ID 2 and ID 3 have their right-hand side filled
with NULLs.
Note that ID 3 (K=NULL) is not paired with the right-hand NULL key.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

The result is **4 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 6. LEFT: Restricting Candidate Values in the ON {#example-6}

Adding `r.V>5` to the `ON` drops ID 101 from the candidates, yet **3 rows remain**.
ID 1 pairs only with 102, while ID 2 and ID 3 are still preserved as NULL extensions.
That is because a predicate in the `ON` reduces only the candidates and never removes left-hand
rows.
This form means "attach a right-hand row that satisfies the predicate, and leave it empty if there
is none".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

The result is **3 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 7. A WHERE after LEFT Removes NULL Extension {#example-7}

It is the same LEFT JOIN, but moving the predicate to the `WHERE` leaves only 2 rows.
`r.ID IS NOT NULL` filtered out every NULL-extended row, producing **the same result as an INNER
JOIN**.

Compare this with the 3 rows of example 6. The JOIN kind and the predicate are alike, yet the
results differ.
When left-hand rows disappear despite a LEFT JOIN, check whether the `WHERE` holds a predicate on a
right-hand column.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 8. LEFT on the Common Data: 108 Rows {#example-8}

Every event in the common data has a match, so LEFT gives the same 108 rows as INNER.
With no unmatched rows, the difference between LEFT and INNER does not show.
That is why checking the difference needs data with unmatched rows, such as TS13_L and TS13_R.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e LEFT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

The first 8 of **108 rows**.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 9. RIGHT: All Combinations and the Unmatched {#example-9}

A RIGHT JOIN conversely preserves unmatched right-hand rows, giving 4 rows.
ID 103 with K=C and ID 104 with K=NULL remain with NULLs on the left.
Comparing with the LEFT result of example 5 shows that the preserved side has swapped.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

The result is **4 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 103 |
| NULL | 104 |
| 1 | 101 |
| 1 | 102 |


## 10. RIGHT: Restricting Candidate Values in the ON {#example-10}

Even with `r.V>5` added to the `ON`, **the 4 rows remain** — only their contents change.
ID 101, whose V is 5, fails the predicate and loses its match, but it is on the side RIGHT
preserves, so it does not disappear and remains as a row with NULLs on the left.

Restricting the preserved side's own value in the `ON` does not reduce rows; it only breaks the
pairing.
To reduce the right-hand row count, put the predicate in the `WHERE` or filter it in the input
subquery.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

The result is **4 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 101 |
| NULL | 103 |
| NULL | 104 |
| 1 | 102 |


## 11. A WHERE after RIGHT Removes NULL Extension {#example-11}

Moving the predicate to the `WHERE` filters out every row with NULLs on the left, leaving 2 rows.
A RIGHT JOIN too becomes the same as INNER once the final `WHERE` requires a value in a left-hand
column.
Compare this with the 4 rows of example 10.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 12. RIGHT on the Common Data: 108 Rows {#example-12}

On the common data RIGHT also gives 108 rows, the same as INNER and LEFT.
The difference between the three appears only when there are unmatched rows.

In short, joining time-series data on keys alone grows the combinations as a product whichever kind
you use.
When you need "one value at that moment", use [ASOF](../asof/), [LT](../lt/), or
[NEAREST](../nearest/); when you need "an aggregate over a span", use [WINDOW](../window/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e RIGHT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

The first 8 of **108 rows**.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |
