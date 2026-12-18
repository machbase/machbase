---
type: dbms-v2
title: EXTRACT_ULONG
weight: 239
toc: true
hiddenNav: true
funcgroup: 変換
description: バイナリフレームの一部を符号なし整数として読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_ULONG(X'FF',0,8);
```

**この入力の結果型**  `ULONG`

**期待される結果**  `255`

関連項目 · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/ja/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/)

## 引数と制約 {#arguments-and-restrictions}

[EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
