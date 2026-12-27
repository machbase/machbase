---
type: dbms
title: GREATEST
weight: 246
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Find the highest reading across several channels in one row.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT GREATEST(3, 9, 4);
```

**Result type for this input**  `INTEGER`

**Expected result**  `9`

See also · [LEAST](/dbms/sql/functions/least/)

## Arguments and restrictions {#arguments-and-restrictions}

See [LEAST](/dbms/sql/functions/least/) for argument ranges, return values, and examples of related functions.

The common numeric type is independent of argument order. A NULL argument produces NULL.

| Input combination | Result |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + numeric | DECIMAL |
| Signed + unsigned integer | An integer type covering both ranges, otherwise DECIMAL |

This preserves all digits of a LONG such as `9007199254740993`. Lossy DECIMAL conversion fails. Compare [CASE type rules](/dbms/sql/syntax/select-syntax/#case-number).

In a SELECT, an untyped call such as `GREATEST(NULL, NULL)` can fail. With explicit types, `GREATEST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))` returns NULL.
