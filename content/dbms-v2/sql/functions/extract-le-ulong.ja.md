---
type: dbms-v2
title: EXTRACT_LE_ULONG
weight: 237
toc: true
hiddenNav: true
funcgroup: 変換
description: リトルエンディアンの装置フレームから符号なし整数を読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_LE_ULONG(X'FE',0,8);
```

**この入力の結果型**  `ULONG`

**期待される結果**  `254`

関連項目 · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/)

## 引数と制約 {#arguments-and-restrictions}

[EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
