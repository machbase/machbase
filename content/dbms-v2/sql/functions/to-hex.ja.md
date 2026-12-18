---
type: dbms-v2
title: TO_HEX
weight: 318
toc: true
hiddenNav: true
funcgroup: 変換
description: センサーの生のバイト列を 16 進文字列で確認します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-8'));
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `41`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

列値が NULL なら NULL を返し、NULL でなければ元の値を 16 進文字列で返します。出力の一貫性のため、short、int、long 型は BIG ENDIAN へ変換します。

```sql
TO_HEX(column)
```

次の例の DATETIME 出力はソウル時間（UTC+09:00）を基準にしています。`1999-01-01 00:00:00` を別のタイムゾーンで解釈すると、最後の列の値も変わります。

```sql
Mach> CREATE LOG TABLE hex_table (id1 SHORT, id2 INTEGER, id3 VARCHAR(10), id4 FLOAT, id5 DOUBLE, id6 LONG, id7 IPV4, id8 IPV6, id9 TEXT, id10 BINARY,
id11 DATETIME);
Created successfully.

Mach> INSERT INTO hex_table VALUES(256, 65535, '0123456789', 3.141592, 1024 * 1024 * 1024 * 3.14, 13513135446, '192.168.0.1', '::192.168.0.1', 'textext',
'binary', TO_DATE('1999', 'YYYY'));
1 row(s) inserted.

Mach> SELECT TO_HEX(id1), TO_HEX(id2), TO_HEX(id3), TO_HEX(id4), TO_HEX(id5), TO_HEX(id6), TO_HEX(id7), TO_HEX(id8), TO_HEX(id9), TO_HEX(id10), TO_HEX(id11)
FROM hex_table;
TO_HEX(id1)  TO_HEX(id2)  TO_HEX(id3)            TO_HEX(id4)  TO_HEX(id5)        TO_HEX(id6)        TO_HEX(id7)
-------------------------------------------------------------------------------------------------------------------------
TO_HEX(id8)                          TO_HEX(id9)
--------------------------------------------------------------------------------------------------------------------------
TO_HEX(id10)                                                                      TO_HEX(id11)
--------------------------------------------------------------------------------------------------------
0100   0000FFFF   30313233343536373839   D80F4940   1F85EB51B81EE941   0000000325721556   04C0A80001
06000000000000000000000000C0A80001   74657874657874
62696E617279                                                                      0CB325846E226000
[1] row(s) selected.
```
