---
type: dbms
title: TO_IPV6_SAFE
weight: 323
toc: true
hiddenNav: true
funcgroup: 変換
description: 不正な IPv6 アドレスを処理します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_IPV6_SAFE('invalid') IS NULL;
```

**この入力の結果型**  `BOOLEAN`

**期待される結果**  `TRUE`

関連項目 · [TO_IPV6](/ja/dbms/sql/functions/to-ipv6/)

## 引数と制約 {#arguments-and-restrictions}

[TO_IPV6](/ja/dbms/sql/functions/to-ipv6/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
