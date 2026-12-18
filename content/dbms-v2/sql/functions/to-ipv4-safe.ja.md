---
type: dbms-v2
title: TO_IPV4_SAFE
weight: 321
toc: true
hiddenNav: true
funcgroup: 変換
description: 入力の中から IPv4 の表記が正しくないものを見つけます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_IPV4_SAFE('invalid') IS NULL;
```

**この入力の結果型**  `BOOLEAN`

**期待される結果**  `TRUE`

関連項目 · [TO_IPV4](/ja/dbms-v2/sql/functions/to-ipv4/)

## 引数と制約 {#arguments-and-restrictions}

[TO_IPV4](/ja/dbms-v2/sql/functions/to-ipv4/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
