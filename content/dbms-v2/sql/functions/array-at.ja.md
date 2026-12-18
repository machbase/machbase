---
type: dbms-v2
title: ARRAY_AT
weight: 211
toc: true
hiddenNav: true
funcgroup: 配列
description: センサー配列から値を 1 つ取り出します。位置は 0 から数えるため、2 番目の値は位置 1 にあります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ARRAY_AT([10,20,30], 1);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `20`

配列の列を検索するときには、`A[1]` のようにインデックスを直接指定することもできます。

関連項目 · [ARRAY_SLICE](/ja/dbms-v2/sql/functions/array-slice/) · [ARRAY_VALID_MASK](/ja/dbms-v2/sql/functions/array-valid-mask/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

`ARRAY_AT(a,i)` は 0 から数えた位置の要素を返します。範囲外の位置はエラーになります。`ARRAY_SLICE(a,start,count[,stride])` は要素型を保ったまま、指定した個数の要素を選びます。`ARRAY_VALID_MASK(a)` は下位ビットから順に有効な要素を 1 で示す BINARY 値を返します。

[引数の範囲と例](/ja/dbms-v2/sql/types/array/#array-functions)を参照してください。
