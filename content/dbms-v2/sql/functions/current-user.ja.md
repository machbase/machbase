---
type: dbms-v2
title: CURRENT_USER
weight: 225
toc: true
hiddenNav: true
funcgroup: セッション
description: 現在の SQL の実効ユーザーを確認します。ビュー内ではログインしたアカウントと異なる場合があります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT CURRENT_USER();
```

**この入力の結果型**  `VARCHAR`

結果は接続ユーザー、セッション、実行時刻に応じて変わります。

関連項目 · [SESSION_USER](/ja/dbms-v2/sql/functions/session-user/) · [CURRENT_USER_ID](/ja/dbms-v2/sql/functions/current-user-id/) · [SESSION_USER_ID](/ja/dbms-v2/sql/functions/session-user-id/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から利用できます

現在の SQL 実行に適用される実効権限ユーザーと接続セッションユーザーを、名前または内部 ID で参照します。Standard Edition と Cluster Edition の両方でサポートします。

| 関数 | 戻り値の型 | 説明 |
|---|---|---|
| `CURRENT_USER()` | `VARCHAR` | 現在の SQL 実行に適用する実効権限ユーザー名 |
| `SESSION_USER()` | `VARCHAR` | 現在の接続セッションの認証ユーザー名 |
| `CURRENT_USER_ID()` | `INTEGER` | 実効権限ユーザーの内部 ID |
| `SESSION_USER_ID()` | `INTEGER` | 認証セッションユーザーの内部 ID |

4 つの関数はいずれも引数を取らず、括弧を付けて呼び出します。括弧なしの `CURRENT_USER` キーワードや、別名の `USER`、`SYSTEM_USER`、`CURRENT_SCHEMA` は使えません。

```sql
SELECT CURRENT_USER() AS current_name,
       SESSION_USER() AS session_name,
       CURRENT_USER_ID() AS current_id,
       SESSION_USER_ID() AS session_id;
```

通常の SQL では、現在のユーザーとセッションユーザーは同じです。

```text
CURRENT_NAME  SESSION_NAME  CURRENT_ID  SESSION_ID
SYS           SYS           1           1
```

### VIEW のユーザーコンテキスト {#user-context-inside-a-view}

別のユーザーが所有する定義者権限の VIEW を参照すると、VIEW 内部の SQL は所有者の権限で実行されます。

- `CURRENT_USER()` と `CURRENT_USER_ID()` は VIEW 所有者を返します。
- `SESSION_USER()` と `SESSION_USER_ID()` は VIEW を呼び出した接続セッションユーザーを返します。

再現可能な所有者/呼び出し元の例は、[VIEW 構文](/ja/dbms-v2/sql/syntax/view-syntax/#view-user-context)を参照してください。

### ユーザーが削除されたアクティブセッション {#active-sessions-after-user-deletion}

別の管理者セッションから接続中のユーザーを `DROP USER` しても、既存の接続はすぐに終了しません。そのセッションでは 4 つの関数が引き続きログイン時に保持したユーザー名と ID を返します。削除されたユーザーは新しく接続できず、`M$SYS_USERS` にも表示されません。

ユーザー ID は Machbase メタデータの内部識別子です。長期保存する業務用ユーザーキーとして使用せず、現在のメタデータの比較や結合にのみ使用します。

```sql
SELECT COUNT(*)
  FROM M$SYS_USERS
 WHERE NAME = SESSION_USER()
   AND USER_ID = SESSION_USER_ID();
```

### エラー {#errors}

関数に引数を渡すと `ERR-02036` を返します。他の 3 つの関数にも同じ規則が適用されます。

```sql
SELECT CURRENT_USER(1);
-- ERR-02036: Function [CURRENT_USER] has an invalid argument.
```

関連するアカウントのライフサイクルは[アカウント管理](/ja/dbms-v2/operations/security/account/)を参照してください。
