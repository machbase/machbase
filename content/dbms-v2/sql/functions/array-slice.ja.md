---
type: dbms-v2
title: ARRAY_SLICE
weight: 213
toc: true
hiddenNav: true
funcgroup: 配列
description: 長い振動波形から、開始位置と点数を指定して一部を取り出します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ARRAY_LENGTH(ARRAY_SLICE([10,20,30], 1, 2));
```

**この入力の結果型**  `LONG`

**期待される結果**  `2`

関連項目 · [ARRAY_AT](/ja/dbms-v2/sql/functions/array-at/) · [ARRAY_VALID_MASK](/ja/dbms-v2/sql/functions/array-valid-mask/)

## 引数と制約 {#arguments-and-restrictions}

[ARRAY_AT](/ja/dbms-v2/sql/functions/array-at/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
