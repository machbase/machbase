---
type: dbms-v2
title: LAG
weight: 255
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Read a previous row's value to calculate a change.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, LAG(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `DOUBLE`

| ID | Result |
|---:|---:|
| 1 | NULL |
| 2 | 10 |
| 3 | 20 |
| 4 | 20 |
| 5 | 50 |

ID 1 has no previous row. ID 5 has a NULL reading but still retrieves 50 from the previous row, ID 4.

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms-v2/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms-v2/query/rows/)
