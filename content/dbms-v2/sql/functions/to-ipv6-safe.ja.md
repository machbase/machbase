---
type: dbms-v2
title: TO_IPV6_SAFE
weight: 323
toc: true
hiddenNav: true
funcgroup: 変換
description: 不正な IPv6 アドレスを処理します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_IPV6_SAFE('invalid') IS NULL;
```

**この入力の結果型**  `BOOLEAN`

**期待される結果**  `TRUE`

関連項目 · [TO_IPV6](/ja/dbms-v2/sql/functions/to-ipv6/)

## 引数と制約 {#arguments-and-restrictions}

[TO_IPV6](/ja/dbms-v2/sql/functions/to-ipv6/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
