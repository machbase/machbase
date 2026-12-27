---
type: dbms
title: TO_IPV4
weight: 320
toc: true
hiddenNav: true
funcgroup: 変換
description: 文字列を IPv4 アドレスに変換します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_IPV4('192.0.2.1');
```

**この入力の結果型**  `IPV4`

**期待される結果**  `192.0.2.1`

関連項目 · [TO_IPV4_SAFE](/ja/dbms/sql/functions/to-ipv4-safe/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

IPv4 の各オクテットは 0～255 です。`256.0.0.1` と区切りが不正な IPv6 の `2001:::1` は変換エラーです。入力確認用の `TO_IPV4_SAFE('256.0.0.1')` と `TO_IPV6_SAFE('2001:::1')` はどちらも NULL を返します。

指定した文字列を IPv4 型へ変換します。文字列を数値へ変換できない場合、TO_IPV4() はエラーを返して処理を停止します。

TO_IPV4_SAFE() はエラー時に NULL を返すため、処理を継続できます。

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
