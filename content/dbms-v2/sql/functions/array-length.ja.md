---
type: dbms-v2
title: ARRAY_LENGTH
weight: 212
toc: true
hiddenNav: true
funcgroup: 配列
description: 配列の宣言上限と実際の要素数を区別します。途中の NULL 要素も長さに含まれます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ARRAY_LENGTH(ARRAY[10,NULL,30]);
```

**この入力の結果型**  `LONG`

**期待される結果**  `3`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_LENGTH(array_value)` は非 NULL の `ARRAY` の実際の要素数を LONG で返します。

```sql
SELECT ARRAY_LENGTH(ARRAY[10, NULL, 30]);
-- 3
```

空の配列は 0、全要素が NULL の配列も実際の長さを返します。配列全体が NULL なら NULL を返し、型情報のない `ARRAY_LENGTH(NULL)` はエラーになります。ARRAY の構文と制約の詳細は[数値 ARRAY 型](/ja/dbms-v2/sql/types/array/)を参照してください。
