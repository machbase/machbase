---
type: dbms-v2
title: ARRAY_VALID_MASK
weight: 215
toc: true
hiddenNav: true
funcgroup: 配列
description: NULL でない要素の位置をビットで確認します。最初の要素は最下位ビットに対応します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_HEX(ARRAY_VALID_MASK([10,NULL,30]));
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `05`

関連項目 · [ARRAY_AT](/ja/dbms-v2/sql/functions/array-at/) · [ARRAY_SLICE](/ja/dbms-v2/sql/functions/array-slice/)

## 引数と制約 {#arguments-and-restrictions}

[ARRAY_AT](/ja/dbms-v2/sql/functions/array-at/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
