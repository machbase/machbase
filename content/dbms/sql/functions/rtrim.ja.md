---
type: dbms
title: RTRIM
weight: 298
toc: true
hiddenNav: true
funcgroup: 文字列
description: コード末尾の区切り文字を取り除きます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT RTRIM('M7--','-');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `M7`

関連項目 · [LTRIM](/ja/dbms/sql/functions/ltrim/)

## 引数と制約 {#arguments-and-restrictions}

[LTRIM](/ja/dbms/sql/functions/ltrim/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。

有効な UTF-8 のパターンは文字集合です。`LTRIM('ABBA7','BA')` と `RTRIM('7ABBA','BA')` はともに `7` を返します。順序にかかわらず連続する A と B を取り除きます。
