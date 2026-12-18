---
type: dbms-v2
title: SESSION_USER
weight: 300
toc: true
hiddenNav: true
funcgroup: セッション
description: 接続時のアカウント名を調べます。接続プールでどのセッションに要求が渡ったかを確認するときに役立ちます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SESSION_USER();
```

**この入力の結果型**  `VARCHAR`

結果は接続ユーザー、セッション、実行時刻に応じて変わります。

関連項目 · [CURRENT_USER](/ja/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/ja/dbms-v2/sql/functions/current-user-id/) · [SESSION_USER_ID](/ja/dbms-v2/sql/functions/session-user-id/)

## 引数と制約 {#arguments-and-restrictions}

[CURRENT_USER](/ja/dbms-v2/sql/functions/current-user/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
