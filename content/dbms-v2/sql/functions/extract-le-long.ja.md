---
type: dbms-v2
title: EXTRACT_LE_LONG
weight: 236
toc: true
hiddenNav: true
funcgroup: 変換
description: リトルエンディアンの装置フレームから符号付き整数を読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_LE_LONG(X'FE',0,8);
```

**この入力の結果型**  `LONG`

**期待される結果**  `-2`

関連項目 · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/)

## 引数と制約 {#arguments-and-restrictions}

[EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
