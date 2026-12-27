---
type: dbms
title: RPAD
weight: 297
toc: true
hiddenNav: true
funcgroup: 文字列
description: 文字列の右側を指定した文字で埋めます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT RPAD('S',4,'0');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `S000`

関連項目 · [LPAD](/ja/dbms/sql/functions/lpad/)

## 引数と制約 {#arguments-and-restrictions}

[LPAD](/ja/dbms/sql/functions/lpad/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。

有効な UTF-8 の `SUBSTR` の位置・長さと `LPAD`・`RPAD` の指定長は Unicode コードポイント単位です。`LENGTH` は格納バイト数です。[文字位置の例](/ja/dbms/sql/functions/instr/#reference)
不正な UTF-8 はバイト単位で処理します。文字数が収まっても VARCHAR の結果は 32,768 バイトまでです。
