---
type: dbms
title: TO_IPV6
weight: 322
toc: true
hiddenNav: true
funcgroup: 変換
description: 文字列を IPv6 アドレスに変換します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_IPV6('2001:db8::1');
```

**この入力の結果型**  `IPV6`

**期待される結果**  `2001:db8::1`

関連項目 · [TO_IPV6_SAFE](/ja/dbms/sql/functions/to-ipv6-safe/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

IPv4 の各オクテットは 0～255 です。`256.0.0.1` と区切りが不正な IPv6 の `2001:::1` は変換エラーです。入力確認用の `TO_IPV4_SAFE('256.0.0.1')` と `TO_IPV6_SAFE('2001:::1')` はどちらも NULL を返します。

指定した文字列を IPv6 型へ変換します。文字列を数値型へ変換できない場合、TO_IPV6() はエラーを返して処理を停止します。

TO_IPV6_SAFE() はエラー時に NULL を返すため、処理を継続できます。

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
