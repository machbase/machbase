---
type: dbms-v2
title: "サーバーの起動・接続の失敗"
weight: 20
toc: true
description: "サーバーの起動、接続の確立、ユーザー認証のうち、どの段階で失敗したかを確認します。"
original: /ja/dbms/troubleshooting/server-connection/
---

{{< dbms_since >}}

| 現象 | 確認する箇所 |
|---|---|
| サーバーホストでも応答がない | [起動状態とサーバーログ](#start-server) |
| ローカル接続は成功し、リモート接続だけ拒否またはタイムアウト | [接続先アドレス、ポート、待ち受け設定](#connection) |
| ユーザーまたは認証に関するエラーがサーバーから返る | [認証モードとアカウント状態](#failure-authentication) |
| ログイン後に照会だけが拒否される | [オブジェクト権限](/ja/dbms-v2/operations/security/privileges/)、[Express のエラー 3038](/ja/dbms-v2/troubleshooting/express-3038/) |

以下のコマンドの 5656 はポートの例です。同じホストで複数の DB を運用する場合は、サービスが使う `MACHBASE_HOME` と実際の `PORT_NO` を先に確認してください。

<a id="start-server"></a>

## サーバーが起動しない場合 {#the-server-does-not-start}

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

サーバーがすでに稼働中なら重複起動せず、[接続テスト](#connection)に進みます。起動できなかった場合はログから最初に失敗した時刻とその前の警告を探し、次の項目と照合します。

1. 設定ポートを別プロセスが使っていないか。
2. サーバーの OS アカウントがインストール・データ・ログのパスを読み書きできるか。
3. ファイルシステムの容量と inode が十分か。
4. `machadmin -f` で確認したライセンスと[適用エディション](/ja/dbms-v2/operations/license/)が想定と一致するか
5. 前のプロセスや lock ファイルが残る原因は何か。

原因未確認の強制停止や lock ファイル削除は避けます。正常停止できない場合はログとプロセス状態を保存し、承認済み復旧手順を使用します。

<a id="connection"></a>

## 接続できない場合 {#a-connection-cannot-be-established}

まずサーバーホストでローカル接続を試します。サーバーが特定のインターフェースだけで待ち受けている場合は `127.0.0.1` の代わりにその待ち受けアドレスを使います。アカウントと認証方式は実際に使用しているものに置き換えてください。

```bash
machadmin -e
machsql -s 127.0.0.1 -P 5656 -u app_user
```

パスワード認証で `-p` を省略すると、machsql がパスワードの入力を求めます。同じインスタンスに接続していることを確認し、リモート環境からだけ失敗する場合は、次の項目を確認します。

- クライアントが使うアドレスとポート
- `GRANT_REMOTE_ACCESS`、`BIND_IP_ADDRESS` の現在値
- OS・クラウドのファイアウォールと中間ネットワーク経路
- `MAX_SESSION_COUNT` 到達と未クローズセッション

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS', 'MAX_SESSION_COUNT');

SELECT ID, USER_NAME, CLOSED
  FROM V$SESSION
 ORDER BY ID;
```

`V$PROPERTY` の待ち受けアドレスがクライアントの接続するインターフェースと一致するか確認します。`V$SESSION` では開いているセッションと接続プールのサイズを照合します。リスナー設定を変更した場合は、保守時間帯に再起動したうえでローカル管理接続と許可済みのリモートアプリの両方をテストします。[接続制御](/ja/dbms-v2/operations/security/access-control/)の設定範囲を確認し、ファイアウォールのポリシーと合わせて検討してください。

<a id="failure-authentication"></a>

## 認証が失敗する場合 {#authentication-fails}

まず接続で選択した認証方式を確認します。`AUTH_MODE` はサーバーの `V$PROPERTY` ではなく、クライアントの接続オプションです。

パスワード認証ではユーザー名、パスワードポリシー、有効期限を確認します。

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

AUTH KEY 認証では登録鍵とクライアントオプションを確認します。

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

秘密鍵ファイルが存在してクライアントプロセスが読めるか、公開鍵と対になっているか、鍵が有効で期限内かを確認します。アカウントロック解除や `CREATE AUTH KEY` など、現行構文にない操作は使わないでください。登録と交換は [AUTH KEY 認証](/ja/dbms-v2/operations/security/authentication-auth-key/)に従います。

## 接続が復旧したら {#after-connectivity-returns}

エラーが出たアプリケーションの接続先と認証方式で **新しい接続** を開き、対象データベースと業務クエリの結果を確認します。別の管理者接続の成功だけではアプリの復旧を判断できません。断続的に失敗する場合は、[接続数と実行中の文](/ja/dbms-v2/operations/admin/diagnosis-observability/#execution-session)を障害直前の状態と照合します。
