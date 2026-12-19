---
type: dbms
title: Query IPV4, IPV6, and CIDR ranges in LOG
weight: 120
toc: true
description: Check address range endpoints, NULLs, CIDR membership, and a column type that can store port 65535.
nextstep: tables/log/patterns-scenarios
aliases:
  - /dbms/log-table-usage/regex-network-query/
  - /dbms-9.0/log-table-usage/regex-network-query/
---

{{< dbms_since "v8.5.0" >}}

Find log entries with addresses in `192.0.2.0/24`. Sorting IP addresses as strings can give a different
order from numeric comparison. Store IPv4 and IPv6 addresses in their respective dedicated types.

- Check which endpoints and NULLs are included in the [address range](#equality-and-range-queries-ref).
- Specify the same network in [CIDR notation](#check-whether-an-address-is-in-a-cidr-block-ref) and verify events 1 and 2.
- If you need the [original address text](#preserve-original-address-notation-ref), keep the address for comparison separate from the string for display.

To store port 65535, use `INTEGER`. The `USHORT` type reserves 65535 for NULL.

<a id="design-type-network-data-types"></a>

<a id="prepare-network-data-ref"></a>

## Prepare network data {#prepare-network-data}

```sql
CREATE LOG TABLE ch7_network (
    event_id INTEGER,
    src_ip   IPV4,
    dst_ip   IPV6,
    dst_port INTEGER
);
INSERT INTO ch7_network VALUES (1, '192.0.2.1',   '2001:db8::1', 80);
INSERT INTO ch7_network VALUES (2, '192.0.2.255', '2001:db8::2', 65535);
INSERT INTO ch7_network VALUES (3, '198.51.100.1', '2001:db8::3', 443);
INSERT INTO ch7_network VALUES (4, NULL, NULL, NULL);

SELECT event_id, src_ip, dst_ip, dst_port FROM ch7_network ORDER BY event_id;
```

The query returns four rows. The port uses INTEGER. USHORT reserves its maximum value 65535 for
NULL, so it cannot represent the entire range of ports.

<a id="equality-and-range-queries-ref"></a>

## Equality and range queries {#equality-and-range-queries}

```sql
SELECT event_id FROM ch7_network
 WHERE src_ip BETWEEN '192.0.2.1' AND '192.0.2.255'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip IN ('192.0.2.1', '198.51.100.1')
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip = '2001:db8::2'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip BETWEEN '2001:db8::1' AND '2001:db8::2'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip IS NULL
 ORDER BY event_id;
```

| Predicate | Selected event_id values |
|---|---|
| IPv4 BETWEEN | 1, 2 |
| IPv4 IN | 1, 3 |
| IPv6 equality | 2 |
| IPv6 BETWEEN | 1, 2 |
| IPv4 IS NULL | 4 |

BETWEEN includes both endpoints. The IPv4 range in this example covers the addresses between the
two specified endpoints. CIDR semantics are not applied automatically. To check network membership,
use `CONTAINED` below. Test for NULL with `IS NULL` in place of `= NULL`.

<a id="check-whether-an-address-is-in-a-cidr-block-ref"></a>

## Check whether an address is in a CIDR block {#check-whether-an-address-is-in-a-cidr-block}

Use `CONTAINED` to test whether an address belongs to a network. Specify the network as `address/prefix`.
Both IPv4 and IPv6 are supported.

```sql
SELECT event_id FROM ch7_network
 WHERE src_ip CONTAINED '192.0.2.0/24'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip CONTAINED '2001:db8::/32'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip NOT CONTAINED '192.0.2.0/24'
 ORDER BY event_id;
```

| Predicate | Selected event_id values |
|---|---|
| IPv4 `CONTAINED '192.0.2.0/24'` | 1, 2 |
| IPv6 `CONTAINED '2001:db8::/32'` | 1, 2, 3 |
| IPv4 `NOT CONTAINED '192.0.2.0/24'` | 3 |

Reversing the operands as `'192.0.2.0/24' CONTAINS src_ip` has the same meaning. With `CONTAINS`,
the network is on the left and the address on the right. With `CONTAINED`, their positions are reversed.

Omitting the prefix, as in `CONTAINED '192.0.2.0'`, causes an error because the value cannot be
interpreted as a network. Row 4 has a NULL address and matches none of these predicates. Add a
separate `IS NULL` predicate when counting uncollected addresses.

<a id="preserve-original-address-notation-ref"></a>

## Preserve original address notation {#preserve-original-address-notation}

Use IPV4 when input contains only IPv4 addresses and IPV6 for IPv6 addresses. If both are handled,
define input-conversion and column-separation policies first and validate them with real samples. Do
not assume implicit conversion always normalizes source addresses as intended.

Pay attention to output strings. The same IPv6 address may be displayed differently from its
compressed source notation. If the original notation must be retained as evidence, store the typed
address and raw string in separate columns.

For large datasets, restrict the `_arrival_time` range along with the address conditions and check
the execution plan. For regular expressions on messages, see [Text search](/dbms/tables/log/text-search-keyword-index/#regex)
and the [SQL function reference](/dbms/sql/functions/).

```sql
DROP TABLE ch7_network;
```

If an address query returns unexpected results, compare the source string, input type, and both
range endpoints. This helps distinguish notation differences from actual address-range differences.
