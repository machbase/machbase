---
type: dbms
title: "ユーザーの作成、パスワードの期限管理、アカウントの削除"
weight: 20
toc: true
description: "新規ユーザーの権限を確認し、有効期限が切れる前にパスワードを変更します。アカウント削除後も接続が残る場合があるため、先に既存の接続を閉じてください。"
aliases:
  - /dbms/security-access-control/account/
  - /dbms-9.0/security-access-control/account/
---

{{< dbms_since >}}

例の `app_user` はテスト用の収集アカウントです。アプリが使う DB とテーブルを把握し、アカウント作成、権限設定、アプリからの接続を個別に確認します。コード内のパスワードは例示用です。実環境で使ったり、変更履歴に残したりしないでください。

<a id="create-delete-user"></a>

## ユーザーの作成と削除 {#create-and-drop-users}

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123' PASSWORD POLICY HIGH;

SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

検索結果に `APP_USER` があり、`PWD_POLICY_LEVEL` が 2、`VALID_BEFORE` に有効期限があることを確認します。既定以外の論理 DB に接続するには、対象 DB の `CONNECT` を別途付与します。以下では作成済みの `factory_a` と、その中の `SYS.sensor_log` が必要です。

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

### パスワードを変更する場合 {#change-a-password}

有効期限と、接続プールや定期ジョブが使うアカウントを確認します。アプリへの認証情報の配布とあわせて変更を計画します。新しいパスワードとポリシーは同時に指定できます。

```sql
ALTER USER app_user IDENTIFIED BY 'App#Changed456' PASSWORD POLICY HIGH;
```

変更後は新しい接続でログインと対象テーブルへのアクセスを確認します。定期ジョブが以前のパスワードで接続し続けていないかも確認します。

### アカウントの利用を終了する場合 {#retire-an-account}

ユーザーを残す場合は次の例を省略します。所有オブジェクトが残るユーザーは削除できません。アプリの自動再接続を止め、[接続中のセッション](#drop-user-active-session)、[テーブル権限](/ja/dbms/operations/security/privileges/#checklist-diagnosis-privileges)、所有オブジェクトの処理計画を先に確認してください。

```sql
DROP USER app_user;
```

アカウントを削除すると、そのアカウントのディレクトリとエンドポイントの READ 権限も削除されます。同名で再作成しても SQL オブジェクトとファイルの権限を個別に確認し、必要な DFQ 権限を再付与して新しいアカウントで検証します。

`SYS` と現在接続中の自分のアカウントは削除できません。`machsql` で別のアカウントに切り替えるには、 `CONNECT user/password;` で新しいセッションを認証するか、クライアントを再接続します。

<a id="drop-user-active-session"></a>

### アクティブセッションを持つユーザーの削除 {#drop-a-user-with-active-sessions}

他の管理セッションからユーザーを削除しても、そのユーザーで認証済みのセッションは直ちに終了しません。既存セッションはログイン時のユーザー名と内部 ID を保持しますが、削除されたユーザーは新規接続できず、 `M$SYS_USERS` にも表示されません。削除前にアクティブセッションを確認し、アプリケーション接続を先に終了します。

Machbase 8.7.0 以降では、既存セッションのユーザーコンテキストを [CURRENT_USER と SESSION_USER](/ja/dbms/sql/functions/functions-full/#current-session-user)で確認できます。

<a id="policy-password"></a>

## パスワードポリシー {#password-policies}

| ポリシー | 主な動作 |
|---|---|
| `NONE` | 互換性のためのデフォルト。強度・有効期限の制約なし |
| `LOW` | 長さと文字の組み合わせを検査 |
| `HIGH` | LOW の検査、最近のパスワードの再利用制限、有効期間 |

LOW と HIGH では 10 文字以上が必要です。大文字と小文字の検査方法は `ENABLE_CASE_SENSITIVE_PASSWORD` の設定によって異なります。HIGH は設定時点の 90 日後を `VALID_BEFORE` に記録します。次の例では新規ユーザーに HIGH を設定した後、新しいパスワードとともに LOW に変更します。各時点のポリシーと有効期限を照会して比較してください。

```sql
CREATE USER reader_user
  IDENTIFIED BY 'Reader#Strong123'
  PASSWORD POLICY HIGH;

ALTER USER reader_user
  IDENTIFIED BY 'Reader#Changed456'
  PASSWORD POLICY LOW;
```

ポリシーだけを変更せず、新しいパスワードも指定します。現在のポリシーと有効期限は次で確認します。

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;
```

`PWD_POLICY_LEVEL` は `0=NONE`、`1=LOW`、`2=HIGH` です。パスワードをアプリケーションに直接記述せず、運用環境のシークレット管理手段を使ってください。全構文は [USER/AUTH 構文](/ja/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user)を参照してください。
