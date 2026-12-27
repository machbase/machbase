---
type: dbms
title: TO_IPV6
weight: 322
toc: true
hiddenNav: true
funcgroup: Conversion
description: Convert a string to an IPv6 address.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_IPV6('2001:db8::1');
```

**Result type for this input**  `IPV6`

**Expected result**  `2001:db8::1`

See also · [TO_IPV6_SAFE](/dbms/sql/functions/to-ipv6-safe/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

Each IPv4 octet must be 0–255. `256.0.0.1` and the malformed IPv6 address `2001:::1` fail conversion. For input validation, `TO_IPV4_SAFE('256.0.0.1')` and `TO_IPV6_SAFE('2001:::1')` both return NULL.

Converts a string to IPv6. If conversion fails, TO_IPV6() returns an error and stops the operation.

TO_IPV6_SAFE() instead returns NULL on error, allowing the operation to continue.

```sql
TO_IPV6(string_value)
TO_IPV6_SAFE(string_value)
```

```sql
Mach> CREATE LOG TABLE ipv6_table (id varchar(100));
Created successfully.

Mach> INSERT INTO ipv6_table VALUES('::0.0.0.0');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('::127.0.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('::127.0' || '.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('   ::127.0.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('::127.0.0.4  ');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('   ::FFFF:255.255.255.255   ');
1 row(s) inserted.

Mach> INSERT INTO ipv6_table VALUES('21DA:D3:0:2F3B:2AA:FF:FE28:9C5A');
1 row(s) inserted.

Mach> SELECT TO_IPV6(id) FROM ipv6_table;
TO_IPV6(id)
---------------------------------------------------------------
21da:d3::2f3b:2aa:ff:fe28:9c5a
::ffff:255.255.255.255
::127.0.0.4
::127.0.0.3
::127.0.0.2
::127.0.0.1
::
[7] row(s) selected.

Mach> INSERT INTO ipv6_table VALUES('127.0.0.10.10');
1 row(s) inserted.

Mach> SELECT TO_IPV6(id) FROM ipv6_table limit 1;
TO_IPV6(id)
---------------------------------------------------------------
[ERR-02148 : Invalid IPv6 address format.(127.0.0.10.10)]
[0] row(s) selected.

Mach> SELECT TO_IPV6_SAFE(id) FROM ipv6_table;
TO_IPV6_SAFE(id)
---------------------------------------------------------------
NULL
21da:d3::2f3b:2aa:ff:fe28:9c5a
::ffff:255.255.255.255
::127.0.0.4
::127.0.0.3
::127.0.0.2
::127.0.0.1
::
[8] row(s) selected.
```
