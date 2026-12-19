---
type: dbms
title: LAST_VALUE
weight: 258
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Read the last value in the current window frame. It can differ from the last value in the partition.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, LAST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `DOUBLE`

| ID | Result |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 20 |
| 4 | 50 |
| 5 | NULL |

The default cumulative frame ends at the current row, so each result is the current value. Specify the end boundary explicitly to include the entire partition.

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms/query/rows/)
