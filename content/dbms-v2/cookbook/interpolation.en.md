---
type: dbms-v2
toc: true
title: Interpolate a missing motor reading
weight: 70
description: There is no reading at 21s. The readings at 18s and 22s were 324 and 484. Assume the signal changed linearly over the interval.
nextstep: cookbook/splice
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/interpolation.sql)

```sql
SELECT e.ID AS event_id, m.VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME = m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.ID = 2;
```

## Reading the result {#reading-the-result}

| Reference time | Earlier reading | Later reading | Interpolated value |
|---|---|---|---:|
| 21s | 324 at 18s | 484 at 22s | 444 |

The time fraction is (21−18) ÷ (22−18) = 0.75. Adding 75% of the rise of 160 to 324 gives 444. MAX GAP checks the **full four seconds** between readings. Reducing it to three seconds produces NULL.

{{< v2-lab "join" "Try another JOIN for the same event" "interpolate" >}}

## Apply this to your data {#apply-this-to-your-data}

Check whether a straight line is appropriate if there was an abrupt stop or state change. Label estimated values in reports.

[INTERPOLATE JOIN](/dbms-v2/query/joins/interpolate/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
