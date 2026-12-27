---
type: dbms
title: SUBSTRING_INDEX
weight: 308
toc: true
hiddenNav: true
funcgroup: Strings
description: Split off the beginning or end of a path at a specified occurrence of the separator.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SUBSTRING_INDEX('site/line/sensor','/',2);
```

**Result type for this input**  `VARCHAR`

**Expected result**  `site/line`

## Syntax and usage {#reference}

{{< dbms-cut >}}

A delimiter such as `::` must match in full. Count non-overlapping matches from the left for positive counts and from the right for negative counts. The results are `A::B` and `B::C`.

```sql
SELECT SUBSTRING_INDEX('A::B::C', '::', 2),
       SUBSTRING_INDEX('A::B::C', '::', -2);
```

Returns the substring before count occurrences of delim. For negative count, searches from the end
and returns the substring from the delimiter position to the end.

If count is 0, the function returns NULL. If count is nonzero and the string contains no delimiter, it returns the entire input string.

```sql
SUBSTRING_INDEX(expression, delim, count)
```

```sql
Mach> CREATE LOG TABLE substring_table (url VARCHAR(30));
Created successfully.

Mach> INSERT INTO substring_table VALUES('www.machbase.com');
1 row(s) inserted.

Mach> SELECT SUBSTRING_INDEX(url, '.', 1) FROM substring_table;
SUBSTRING_INDEX(url, '.', 1)
----------------------------------
www
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 2) FROM substring_table;
SUBSTRING_INDEX(url, '.', 2)
----------------------------------
www.machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', -1) FROM substring_table;
SUBSTRING_INDEX(url, '.', -1)
----------------------------------
com
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1) FROM substring_table;
SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1)
-------------------------------------------
machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 0) FROM substring_table;
SUBSTRING_INDEX(url, '.', 0)
----------------------------------
NULL
[1] row(s) selected.
```
