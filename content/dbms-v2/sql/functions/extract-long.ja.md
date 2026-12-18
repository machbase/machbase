---
type: dbms-v2
title: EXTRACT_LONG
weight: 238
toc: true
hiddenNav: true
funcgroup: 変換
description: バイナリフレームの一部を符号付き整数として読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_LONG(X'FF',0,8);
```

**この入力の結果型**  `LONG`

**期待される結果**  `-1`

関連項目 · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/)

## 引数と制約 {#arguments-and-restrictions}

[EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
