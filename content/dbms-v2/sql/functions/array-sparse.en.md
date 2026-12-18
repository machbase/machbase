---
type: dbms-v2
title: ARRAY_SPARSE
weight: 214
toc: true
hiddenNav: true
funcgroup: Arrays
description: Build a long numeric array by specifying only positions that have a signal.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ARRAY_LENGTH(ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40));
```

**Result type for this input**  `LONG`

**Expected result**  `4`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_SPARSE` specifies only populated positions in a numeric `ARRAY`. Positions start at 0. Omitted positions are element NULLs.

```sql
-- Create this table only once in a practice database where the name is available.
CREATE LOG TABLE V2F_SPARSE (id INTEGER, channels INTEGER[4]);

-- The target column determines the type and length.
INSERT INTO V2F_SPARSE (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));

-- Specify type and cardinality for an expression without a target.
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);

-- Bracket shorthand infers cardinality as the largest position + 1.
SELECT [1 => 12, 33 => 23];
SELECT id, channels[0], channels[1], channels[2], channels[3] FROM V2F_SPARSE;
```

The last query returns 10, NULL, NULL, and 40 for the four elements of row 1. When the bracket shorthand has an array target, it uses that target's type and length. A standalone expression infers a common numeric type as it would for a dense array literal. Its length is one more than the highest position, so specifying position 33 gives an array of length 34.

All-NULL elements without a target type, duplicate positions, and out-of-range positions cause errors. When you finish, drop only the table you created for this exercise.

```sql
DROP TABLE V2F_SPARSE;
```

For input methods and sparse objects in each SDK, see [Sparse arrays and column selection in Append](/dbms-v2/connect/data-input-load-export/array-append/).
