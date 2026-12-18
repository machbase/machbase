---
type: dbms-v2
title: DAYOFWEEK
weight: 230
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Get the weekday number for a measurement date. Check the mapping before filtering for workdays.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT DAYOFWEEK(TO_DATE('2026-01-05'));
```

**Result type for this input**  `INTEGER`

**Expected result**  `1`

January 5, 2026 is a Monday.

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the weekday of a DATETIME value as an integer.

Semantically equivalent to [TO_CHAR(time, 'DAY')](/dbms-v2/sql/functions/to-char/), but returns an integer.

```sql
DAYOFWEEK(date_val)
```

Return values represent weekdays as follows.

| Return Value | Weekday |
|--|--|
|0| Sunday |
|1| Monday |
|2| Tuesday |
|3| Wednesday |
|4| Thursday |
|5| Friday |
|6| Saturday |
