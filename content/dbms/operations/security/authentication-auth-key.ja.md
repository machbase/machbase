---
type: dbms
title: "AUTH KEY の登録と更新"
weight: 40
toc: true
description: "公開鍵をサーバーに登録し、クライアントの秘密鍵で認証します。新しい鍵でログインできることを確認してから古い鍵を無効にします。"
aliases:
  - /dbms/security-access-control/authentication-auth-key/
  - /dbms-9.0/security-access-control/authentication-auth-key/
---

{{< dbms_since "v8.5.0" >}} Cluster Edition で対応。

{{< dbms_since "v8.5.3" >}} Standard Edition で対応。

| 目的 | 確認手順 |
|---|---|
| 既存ユーザーに初めて登録 | [鍵ファイルの準備](#auth-key-file) → [ADD AUTH KEY](#alter-user-add-auth-key) → [新規接続の確認](#auth-mode-challenge) |
| 登録済みの鍵で接続できない | [ユーザーごとの有効状態と期間](#user-auth-key) → [認証モード](#authentication-auth-key-challenge) → [署名方式](#auth-sig-scheme) |
| 期限前に更新 | [鍵のローテーション](#key-rotation) → [旧鍵の無効化](#enable-disable-auth-key) → [削除](#delete-auth-key) |

クライアントはサーバーからの認証要求に自分の秘密鍵で署名します。接続ごとに `AUTH_MODE=PASSWORD` または `AUTH_MODE=CHALLENGE` を選びます。鍵を更新する際は、プールに残る既存セッションと新しい鍵で認証した接続を区別します。

{{< dbms_since "v8.5.10" >}} 8.5 系列では 8.5.10 から X.509 証明書を AUTH KEY として登録できます。[証明書の登録手順](/ja/dbms-8.5/sql-reference/user-manage/)を参照してください。

## 準備 {#preparation}

1. 既存のアプリ用アカウントを確認します。新規ユーザーの場合は公開鍵と一緒に作成する準備をします。
2. クライアントホストで鍵ペアを生成します。
3. 公開鍵だけをサーバーに登録します。
4. 秘密鍵ファイルをクライアントのシークレットストアに保管します。
5. CHALLENGE 接続を確認し、鍵の有効期限と交換予定を記録します。

`APP_USER` と ID 3 は例です。既存のアカウントに公開鍵を追加する場合はユーザー作成を省略します。鍵の状態変更と削除は順に実行する実習ではありません。先に対象ユーザーと鍵 ID を照合してください。

対応する鍵と AUTH KEY SQL の全構文は [USER/AUTH 構文](/ja/dbms/sql/syntax/user-auth-syntax/#auth-key)を参照してください。

<a id="user-auth-key"></a>

## ユーザーの AUTH KEY 管理 {#manage-user-auth-keys}

登録状態は `V$USER_AUTH_KEYS` で確認します。

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM,
       ACTIVATED, VALID_AFTER, VALID_BEFORE, COMMENT
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

`ACTIVATED` とともに `VALID_AFTER` と `VALID_BEFORE` を確認します。鍵が有効でも期間外なら認証に失敗する場合があります。`PUBKEY` は公開鍵の本文を含むため、通常の運用報告書には含めないことを推奨します。

<a id="create-user-auth-key"></a>
<a id="user-auth-key-create-user-auth-key"></a>

### CREATE USER ... WITH AUTH KEY {#create-user--with-auth-key}

ユーザー作成と同時に公開鍵を登録できます。例のパスワードを変更し、以下の公開鍵文字列を実際の PEM の改行を `\n` に置き換えた文字列に差し替えます。

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial application key'
);
```

パスワードを緊急復旧経路として使う場合もあるため、別の強力な値とポリシーで管理します。

<a id="alter-user-add-auth-key"></a>
<a id="user-auth-key-alter-user-add-auth-key"></a>

### ALTER USER ... ADD AUTH KEY {#alter-user--add-auth-key}

既存ユーザーには次のように新しい公開鍵を追加します。

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='replacement key'
);
```

登録後、新しい `KEY_ID`、アルゴリズム、アクティブ状態、有効期限を確認します。

<a id="enable-disable-auth-key"></a>
<a id="user-auth-key-enable-disable-auth-key"></a>

### AUTH KEY の有効化と無効化 {#enable-and-disable-auth-keys}

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

無効化は鍵メタデータを保持したまま認証を遮断します。運用中の鍵を無効化する前に、別の認証経路が実際に機能することを確認してください。

<a id="alter-expiration-auth-key"></a>
<a id="user-auth-key-alter-expiration-auth-key"></a>

### AUTH KEY の有効期限変更 {#change-auth-key-expiration}

```sql
ALTER USER app_user
  ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

期限を延長する前に、利用主体と保管状態を再確認します。有効期間を延ばしても鍵自体は変わらないため、ローテーション周期は別途管理します。

<a id="delete-auth-key"></a>
<a id="user-auth-key-delete-auth-key"></a>

### AUTH KEY の削除 {#drop-an-auth-key}

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

削除は取り消せません。新しい鍵での接続成功と、古い鍵が無効であることを確認してから削除します。ユーザーを削除すると、そのユーザーの AUTH KEY も削除されます。

## 鍵のローテーション {#key-rotation}

{{< dbms-path "公開鍵の更新手順" "新しい鍵を登録" "新規接続を確認" "旧鍵を無効化" "結果確認後に削除" >}}

1. クライアントで新しい鍵ペアを生成します。
2. `ADD AUTH KEY` で新しい公開鍵を登録し、以前の鍵の ID と新しい鍵の ID を記録します。
3. 新しい秘密鍵と CHALLENGE モードで新規接続し、対象 DB と業務クエリを確認します。失敗した場合は旧鍵を維持し、パス、有効期間、署名方式を再確認します。
4. 使用中の全アプリが新しい鍵を使っていることを確認した後で旧鍵を無効にします。新しい鍵で接続が成功し、旧鍵では新規接続に失敗することを確認します。
5. 監視期間の終了後、旧鍵の ID を再確認して削除します。

古い鍵を一度に上書きしないことで、サービスを停止せずに交換結果を検証できます。

<a id="authentication-auth-key-challenge"></a>

## AUTH KEY challenge 認証 {#auth-key-challenge-authentication}

クライアントは、登録済み公開鍵と対になる秘密鍵ファイルを読める必要があります。秘密鍵自体はサーバーに登録しません。ファイルがない、秘密鍵が登録鍵と一致しない、登録鍵が無効または期限切れなら CHALLENGE 認証は失敗します。PASSWORD へ自動切り替えしないため、必要なら別の PASSWORD 接続を明示します。

<a id="authentication-sys-user"></a>

## SYS AS USER 認証の制約 {#sys-as-user-authentication-restrictions}

`SYS` で CHALLENGE 認証を使う場合も、`SYS` に AUTH KEY の登録が必要です。ただしアプリケーションの接続に `SYS` を使わず、専用アカウントへ最小権限と鍵を付与してください。`SYS` の鍵は、別の管理経路を検証済みのメンテナンス時間に変更します。

<a id="auth-mode-challenge"></a>

## AUTH_MODE=CHALLENGE {#auth_modechallenge}

`machsql` では接続文字列と秘密鍵オプションを併せて指定します。

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

JDBC 接続プロパティの例は次のとおりです。

```text
jdbc:machbase://127.0.0.1:5656/machbasedb?AUTH_MODE=CHALLENGE&AUTH_KEY_FILE=/secure/path/app_user.key
```

ログやエラー報告書に秘密鍵の内容、パスワード、接続文字列の秘密情報を残さないでください。クライアント上の鍵ファイルのパスと DB サーバーに登録した公開鍵は役割が異なります。

<a id="auth-key-file"></a>

## AUTH_KEY_FILE {#auth_key_file}

秘密鍵はクライアントで生成し、SQL には公開鍵だけを登録します。以下は ECDSA P-256 の鍵ペアを作成する例です。既存の鍵を上書きしないよう、アクセスを制限したディレクトリと未使用のファイル名を選びます。

```bash
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key
```

`chmod 600` は秘密鍵の露出を減らすための運用上の推奨です。実行プロセスのアカウントがファイルと親ディレクトリへアクセスできることも確認します。公開鍵を SQL のインライン文字列にする場合、次のように改行を `\n` で表します。

```bash
awk '{printf "%s\\n", $0}' app_user.pub
```

PKCS#8 を含む実際の秘密鍵形式のサポートは、使用するクライアントと配布バージョンで検証してください。

<a id="auth-sig-scheme"></a>

## AUTH_SIG_SCHEME {#auth_sig_scheme}

| 公開鍵 | 利用できる署名方式 |
|---|---|
| ECDSA P-256, P-384, P-521 | `ECDSA` |
| RSA 2048, 3072, 4096 | `RSA_PKCS1_V15`, `RSA_PSS` |

鍵に適したデフォルト方式を使用できます。RSA-PSS を明示する場合は、クライアントオプションも指定します。

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user_rsa.key \
  --auth-sig-scheme=RSA_PSS
```

公開鍵タイプと署名方式が一致しない場合、認証に失敗します。

<a id="support-scope-rsa-ecdsa-rsa-pss"></a>

## RSA / ECDSA / RSA_PSS のサポート範囲 {#rsa-ecdsa-rsa-pss-support}

アルゴリズムはセキュリティポリシー、クライアントのサポート、鍵管理システムとの互換性で選びます。速度や安全性がどの環境でも同じと決めつけないでください。登録前に、実際のクライアントで生成・接続・ローテーション・廃棄の全手順を検証します。
