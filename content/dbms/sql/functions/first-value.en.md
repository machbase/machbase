---
type: dbms
title: FIRST_VALUE
weight: 242
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Read the first value in a window frame.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, FIRST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `DOUBLE`

| ID | Result |
|---:|---:|
| 1 | 10 |
| 2 | 10 |
| 3 | 10 |
| 4 | 10 |
| 5 | 10 |

Every frame starts with ID 1, so the function returns 10.

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms/query/rows/)
