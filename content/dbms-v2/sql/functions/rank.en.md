---
type: dbms-v2
title: RANK
weight: 289
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Give equal values the same rank and skip as many places as the tie occupies.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT id, RANK() OVER (ORDER BY v NULLS LAST)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**Result type for this input**  `INTEGER`, `LONG`

| ID | Result |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 2 |
| 4 | 4 |
| 5 | 5 |

IDs 2 and 3 tie for second place, so the next row ranks fourth.

## Frames and sort order {#frames-and-sort-order}

[Window functions and OVER](/dbms-v2/sql/syntax/window-function-over-syntax/) · [Running calculations by row](/dbms-v2/query/rows/)
