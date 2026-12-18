---
type: dbms-v2
title: TO_INET_STR
weight: 319
toc: true
hiddenNav: true
funcgroup: Conversion
description: Convert an IP address to its standard Internet address notation.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_INET_STR(TO_IPV4('192.0.2.1'));
```

**Result type for this input**  `VARCHAR`

**Expected result**  `192.0.2.1`

## Syntax and usage {#reference}

{{< v2-cut >}}

`TO_INET_STR(ipv4_value)` converts `IPV4` to a dotted-decimal string.

```sql
TO_INET_STR(ipv4_value)
```

```sql
SELECT TO_INET_STR(TO_IPV4('192.168.0.1'));
```
