---
type: dbms
title: LAST
weight: 256
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Select a value from the row with the latest timestamp or highest sequence number.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT LAST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `NULL`

The last row, ID 5, has a NULL value. Compare [LAST_NOT_NULL](/dbms/sql/functions/last-not-null/) to retrieve the last row that contains a value.

See also · [FIRST](/dbms/sql/functions/first/)

## Arguments and restrictions {#arguments-and-restrictions}

See [FIRST](/dbms/sql/functions/first/) for argument ranges, return values, and examples of related functions.
