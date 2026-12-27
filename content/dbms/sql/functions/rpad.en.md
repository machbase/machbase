---
type: dbms
title: RPAD
weight: 297
toc: true
hiddenNav: true
funcgroup: Strings
description: Pad the right side of a string with a specified character.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT RPAD('S',4,'0');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `S000`

See also · [LPAD](/dbms/sql/functions/lpad/)

## Arguments and restrictions {#arguments-and-restrictions}

See [LPAD](/dbms/sql/functions/lpad/) for argument ranges, return values, and examples of related functions.

For valid UTF-8, `SUBSTR` positions and lengths and `LPAD` and `RPAD` target lengths count Unicode code points. `LENGTH` counts stored bytes. [Character position example](/dbms/sql/functions/instr/#reference)
Invalid UTF-8 uses byte units. A VARCHAR result must still fit in 32,768 bytes even when the character count fits.
