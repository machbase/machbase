---
type: dbms-v2
title: NTILE
weight: 276
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Divide ordered rows as evenly as possible among a specified number of groups.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, NTILE(2) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `INTEGER`

| ID | Result |
|---:|---:|
| 1 | 1 |
| 2 | 1 |
| 3 | 1 |
| 4 | 2 |
| 5 | 2 |

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms-v2/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms-v2/query/rows/)
