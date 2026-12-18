---
type: dbms-v2
title: ARRAY_SLICE
weight: 213
toc: true
hiddenNav: true
funcgroup: Arrays
description: Extract part of a vibration waveform by specifying a starting position and the number of points to return.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ARRAY_LENGTH(ARRAY_SLICE([10,20,30], 1, 2));
```

**Result type for this input**  `LONG`

**Expected result**  `2`

See also · [ARRAY_AT](/dbms-v2/sql/functions/array-at/) · [ARRAY_VALID_MASK](/dbms-v2/sql/functions/array-valid-mask/)

## Arguments and restrictions {#arguments-and-restrictions}

See [ARRAY_AT](/dbms-v2/sql/functions/array-at/) for argument ranges, return values, and examples of related functions.
