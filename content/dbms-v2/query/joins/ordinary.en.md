---
type: dbms-v2
title: Ordinary JOIN · Match rows by key
weight: 70
toc: true
original: /dbms/time-series-sql/joins/ordinary/
description: See which pairs an ordinary JOIN produces when a device has several alarms and several work records.
---

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} The exercises in this chapter use 9.0 Standard Edition. Ordinary JOIN syntax is also available in the 8.5 series.

Use an ordinary JOIN to display both work records for a piece of equipment. You get **every pair** that meets the `ON` condition. To retrieve just the last reading available when the alarm sounded, use [ASOF JOIN](/dbms-v2/query/joins/asof/).

| Join 6 alarms on the left to 18 readings on the right by device name | Result | Reason |
|---|---:|---|
| Ordinary INNER JOIN with `ON e.NAME=m.NAME` | 108 rows | Each alarm pairs with 18 readings for the same device |
| ASOF JOIN with the same name and a 5-second tolerance | 6 rows | One row per alarm. Only the right side is NULL for the alarm at 60 s. |
| [HORIZON JOIN](/dbms-v2/query/joins/horizon/#example-1) with three times per alarm | 18 rows | Three lookups for each of six alarms |
| [SPLICE JOIN](/dbms-v2/query/joins/splice/#example-1) | 22 rows | The two shared timestamps each produce a single row |

INNER keeps only matching combinations, LEFT also keeps unmatched left-hand rows, and RIGHT also keeps unmatched right-hand rows. In the common exercise data every row shares the same NAME, so all three give 108 rows and the difference does not show.

So separate data, TS13_L and TS13_R, is used to see the difference.

| Table | Content |
|---|---|
| TS13_L | ID 1(K=A), 2(K=B), 3(K=NULL) |
| TS13_R | ID 101(K=A, V=5), 102(K=A, V=6), 103(K=C, V=7), 104(K=NULL, V=8) |

A is on both sides, B only on the left, and C only on the right, and each side has one NULL key.

The result changes depending on whether a predicate goes in the `ON` or the `WHERE`. That is the point of this section.

| Position | Effect |
|---|---|
| A predicate added to `ON` | Reduces the **candidates** to pair with. Unmatched rows on the preserved side remain. |
| A predicate added to `WHERE` | Only rows that satisfy the condition **after the join** remain. The condition applied to a NULL column determines whether unmatched rows survive. |

So requiring in a `WHERE` after a LEFT JOIN that a right-hand column be non-NULL removes every NULL-extended row and makes it effectively an INNER JOIN (example 7). When left-hand rows disappear despite a LEFT JOIN, suspect this case.

**NULL keys do not match each other.** In an ordinary equality comparison `NULL = NULL` is not true, so the NULL-key rows on each side are not paired and each remains unmatched.

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

### Join three or more tables {#join-three-or-more-tables}

In Machbase 9.0 Standard Edition, [multiple inner joins](/dbms-v2/sql/syntax/select-syntax/#multi-inner-join) can connect the new table using columns from several earlier inputs. A [range self join](/dbms-v2/sql/syntax/select-syntax/#inner-self-range) returns every matching row in each interval.

Time-series joins can select a preceding observation, interpolate a value or merge event times. Follow the time predicates and `TIE` rules in the [time-series JOIN syntax](/dbms-v2/sql/syntax/time-series-join-syntax/).

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Find every matching pair with INNER JOIN](#example-1) | Success |
| 2 | [Limit INNER JOIN candidates in ON](#example-2) | Success |
| 3 | [Why the ID check leaves this INNER JOIN unchanged](#example-3) | Success |
| 4 | [108 rows from INNER JOIN on the shared data](#example-4) | Success |
| 5 | [Find pairs and unmatched rows with LEFT JOIN](#example-5) | Success |
| 6 | [Limit LEFT JOIN candidates in ON](#example-6) | Success |
| 7 | [Filter out unmatched rows after LEFT JOIN](#example-7) | Success |
| 8 | [108 rows from LEFT JOIN on the shared data](#example-8) | Success |
| 9 | [Find pairs and unmatched rows with RIGHT JOIN](#example-9) | Success |
| 10 | [Limit RIGHT JOIN candidates in ON](#example-10) | Success |
| 11 | [Filter out unmatched rows after RIGHT JOIN](#example-11) | Success |
| 12 | [108 rows from RIGHT JOIN on the shared data](#example-12) | Success |

## 1. Find every matching pair with INNER JOIN {#example-1}

Left ID 1 with K=A matches **both** IDs 101 and 102 on the right, producing two rows. This join has no rule to choose between the two matches. If you need the latest row in time, designate a time axis and consider ASOF.

Left-hand ID 2 (K=B) has no match and is excluded by INNER, and ID 3 (K=NULL) does not match the right-hand NULL key and is excluded as well.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/01.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 2. INNER: Restricting Candidate Values in the ON {#example-2}

Adding `r.V>5` to the `ON` drops ID 101, whose V is 5, from the candidates, leaving 1 row. INNER has no preserved side, so the result is the same whether the predicate sits in the `ON` or the `WHERE`. The difference appears with LEFT and RIGHT (examples 6 and 10).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/02.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

The result is **1 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |


## 3. Why the ID check leaves this INNER JOIN unchanged {#example-3}

An INNER JOIN never creates NULL-extended rows in the first place, so requiring in the `WHERE` that both IDs be non-NULL gives the same result as example 1. That predicate matters with LEFT and RIGHT (examples 7 and 11).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/03.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 4. INNER on the Common Data: 108 Rows {#example-4}

Returning to the common exercise data and joining on `ON e.NAME=m.NAME` alone gives 108 rows. That is because the NAME of all 6 event rows and all 18 motor rows is the same, so every `6 × 18` combination is formed.

On the same data, [ASOF example 1](/dbms-v2/query/joins/asof/#example-1) returns six rows. Each alarm has one row with a matching reading or NULL on the right. Joining on the key alone with no time condition multiplies the number of rows for each matching key.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/04.json)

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

Being a LEFT JOIN, unmatched left-hand rows survive too, giving 4 rows. ID 1 expands into two rows with 101 and 102, while ID 2 and ID 3 have their right-hand side filled with NULLs. Note that ID 3 (K=NULL) is not paired with the right-hand NULL key.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/05.json)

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

Adding `r.V>5` to the `ON` drops ID 101 from the candidates, yet **3 rows remain**. ID 1 pairs only with 102, while ID 2 and ID 3 are still preserved as NULL extensions. That is because a predicate in the `ON` reduces only the candidates and never removes left-hand rows. This form means "attach a right-hand row that satisfies the predicate, and leave it empty if there is none".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/06.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

The result is **3 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 7. Filter out unmatched rows after LEFT JOIN {#example-7}

After the LEFT JOIN in [example 5](#example-5), keep only rows with both IDs. Left IDs 2 and 3 have no match, so `r.ID` is NULL and the filter removes them. The two remaining rows pair left ID 1 with right IDs 101 and 102.

This query omits the `r.V>5` condition from [example 6](#example-6), so it includes ID 101 with value 5. If a left row disappears after a LEFT JOIN, check the final `WHERE` first.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/07.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 8. LEFT on the Common Data: 108 Rows {#example-8}

Every event in the common data has a match, so LEFT gives the same 108 rows as INNER. With no unmatched rows, the difference between LEFT and INNER does not show. That is why checking the difference needs data with unmatched rows, such as TS13_L and TS13_R.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/08.json)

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

A RIGHT JOIN conversely preserves unmatched right-hand rows, giving 4 rows. ID 103 with K=C and ID 104 with K=NULL remain with NULLs on the left. Comparing with the LEFT result of example 5 shows that the preserved side has swapped.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/09.json)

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

Even with `r.V>5` added to the `ON`, **the 4 rows remain** — only their contents change. ID 101, whose V is 5, fails the predicate and loses its match, but it is on the side RIGHT preserves, so it does not disappear and remains as a row with NULLs on the left.

Restricting the preserved side's own value in the `ON` does not reduce rows; it only breaks the pairing. To reduce the right-hand row count, put the predicate in the `WHERE` or filter it in the input subquery.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/10.json)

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


## 11. Filter out unmatched rows after RIGHT JOIN {#example-11}

Add a `WHERE` condition requiring both IDs to the RIGHT JOIN in [example 9](#example-9). IDs 103 and 104 have NULL on the left and disappear. IDs 101 and 102 remain. In [example 10](#example-10), `r.V>5` restricted candidates in `ON`, so ID 101 itself was preserved on the right.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/11.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

The result is **2 rows**.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 12. RIGHT on the Common Data: 108 Rows {#example-12}

On the common data RIGHT also gives 108 rows, the same as INNER and LEFT. The difference between the three appears only when there are unmatched rows.

In short, joining time-series data on keys alone grows the combinations as a product whichever kind you use. When you need "one value at that moment", use [ASOF](/dbms-v2/query/joins/asof/), [LT](/dbms-v2/query/joins/lt/), or [NEAREST](/dbms-v2/query/joins/nearest/); when you need "an aggregate over a span", use [WINDOW](/dbms-v2/query/joins/window/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/ordinary/12.json)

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
