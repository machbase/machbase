---
type: dbms-v2
title: SESSION_USER_ID
weight: 301
toc: true
hiddenNav: true
funcgroup: セッション
description: 接続したユーザーの内部 ID を取得し、カタログのユーザー情報と照合します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SESSION_USER_ID();
```

**この入力の結果型**  `INTEGER`

結果は接続ユーザー、セッション、実行時刻に応じて変わります。

関連項目 · [CURRENT_USER](/ja/dbms-v2/sql/functions/current-user/) · [SESSION_USER](/ja/dbms-v2/sql/functions/session-user/) · [CURRENT_USER_ID](/ja/dbms-v2/sql/functions/current-user-id/)

## 引数と制約 {#arguments-and-restrictions}

[CURRENT_USER](/ja/dbms-v2/sql/functions/current-user/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
