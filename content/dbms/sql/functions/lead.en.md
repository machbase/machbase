---
type: dbms
title: LEAD
weight: 259
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Show the next row's value alongside the current one.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, LEAD(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `DOUBLE`

| ID | Result |
|---:|---:|
| 1 | 20 |
| 2 | 20 |
| 3 | 50 |
| 4 | NULL |
| 5 | NULL |

For ID 4, the next row contains a SQL NULL. ID 5 has no next row. Compare the row IDs as well to tell the two cases apart.

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms/query/rows/)
