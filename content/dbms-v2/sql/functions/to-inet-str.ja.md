---
type: dbms-v2
title: TO_INET_STR
weight: 319
toc: true
hiddenNav: true
funcgroup: 変換
description: IP アドレスを標準のインターネットアドレス表記に変換します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_INET_STR(TO_IPV4('192.0.2.1'));
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `192.0.2.1`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`TO_INET_STR(ipv4_value)` は `IPV4` 値をドット区切りの 10 進文字列に変換します。

```sql
TO_INET_STR(ipv4_value)
```

```sql
SELECT TO_INET_STR(TO_IPV4('192.168.0.1'));
```
