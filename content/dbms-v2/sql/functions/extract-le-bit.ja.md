---
type: dbms-v2
title: EXTRACT_LE_BIT
weight: 235
toc: true
hiddenNav: true
funcgroup: 変換
description: フレームの先頭バイトの最下位ビットから位置を数えます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXTRACT_LE_BIT(X'80',0);
```

**この入力の結果型**  `SHORT`

**期待される結果**  `0`

関連項目 · [EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LONG](/ja/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/ja/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/ja/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/ja/dbms-v2/sql/functions/extract-le-ulong/)

## 引数と制約 {#arguments-and-restrictions}

[EXTRACT_BIT](/ja/dbms-v2/sql/functions/extract-bit/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
