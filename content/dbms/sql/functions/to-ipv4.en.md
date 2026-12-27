---
type: dbms
title: TO_IPV4
weight: 320
toc: true
hiddenNav: true
funcgroup: Conversion
description: Convert a string to an IPv4 address.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_IPV4('192.0.2.1');
```

**Result type for this input**  `IPV4`

**Expected result**  `192.0.2.1`

See also · [TO_IPV4_SAFE](/dbms/sql/functions/to-ipv4-safe/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

Each IPv4 octet must be 0–255. `256.0.0.1` and the malformed IPv6 address `2001:::1` fail conversion. For input validation, `TO_IPV4_SAFE('256.0.0.1')` and `TO_IPV6_SAFE('2001:::1')` both return NULL.

Converts a string to IPv4. If the string cannot be converted to a numeric address, TO_IPV4() returns
an error and stops the operation.

TO_IPV4_SAFE() instead returns NULL on error, allowing the operation to continue.

```sql
TO_IPV4(string_value)
TO_IPV4_SAFE(string_value)
```

```sql
Mach> CREATE LOG TABLE ipv4_table (c1 varchar(100));
Created successfully.

Mach> INSERT INTO ipv4_table VALUES('192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipv4_table VALUES('     192.168.0.2    ');
1 row(s) inserted.

Mach> INSERT INTO ipv4_table VALUES(NULL);
1 row(s) inserted.

Mach> SELECT c1 FROM ipv4_table;
c1
------------------------------------------------------------------------------------
NULL
     192.168.0.2
192.168.0.1
[3] row(s) selected.

Mach> SELECT TO_IPV4(c1) FROM ipv4_table;
TO_IPV4(c1)
------------------
NULL
192.168.0.2
192.168.0.1
[3] row(s) selected.

Mach> INSERT INTO ipv4_table VALUES('192.168.0.1.1');
1 row(s) inserted.

Mach> SELECT TO_IPV4(c1) FROM ipv4_table limit 1;
TO_IPV4(c1)
------------------
[ERR-02068 : Invalid IPv4 address format (192.168.0.1.1).]
[0] row(s) selected.

Mach> SELECT TO_IPV4_SAFE(c1) FROM ipv4_table;
TO_IPV4_SAFE(c1)
-------------------
NULL
NULL
192.168.0.2
192.168.0.1
[4] row(s) selected.
```
