---
type: dbms
title: ユーザーと権限の管理（USER・AUTH KEY・GRANT）
weight: 200
toc: true
description: アカウントの作成と認証、データベース接続、対象テーブルの権限、ファイルの読み取りと出力の権限を区別します。
aliases:
  - /dbms/reference/sql/syntax/user-auth-syntax/
  - /dbms-9.0/reference/sql/syntax/user-auth-syntax/
---

{{< dbms_since >}}

センサー収集アプリから DB に接続できても書き込みが拒否される場合は、接続先 DB の権限と対象テーブルの権限を別々に確認します。入出力にファイルを使う場合は、ファイルを処理するサーバー側のアクセス権限も必要です。

| 操作 | 確認項目 |
|---|---|
| 新しいアカウントでログイン | [アカウントとパスワードポリシー](#create-user)、[AUTH KEY](#auth-key) |
| 名前で保存先を共有 | [GRANT READ, WRITE ON STAGE](/ja/dbms/sql/syntax/stage-syntax/#grant)・[ファイル権限の比較](/ja/dbms/stage/privileges/#actions) |
| 別の工場の DB に値を書き込む | アクティブな DB の `CONNECT` と対象テーブルの[INSERT](#grant-revoke) |
| サーバー上のファイルを読み込んで取り込む | [ディレクトリの READ](#server-directory-read-privilege)とテーブルの `INSERT` |
| HTTP・S3 のデータを検索 | [接続先と認証方式ごとの READ](#read-on-endpoint) |
| 検索結果をファイルに保存 | 入力元の `SELECT` と出力先の[COPY](#grant-copy--revoke-copy) |

ユーザー名、パスワード、キー、ファイルパスは構文を示す例です。同じ名前を何度も作成したり、付与した権限をすぐに取り消したりしないよう、必要な文だけを選んでください。

---

<a id="create-drop-alter-user"></a>

## CREATE USER {#create-user}

{{< sql_syntax name="create-user" >}}

```text
create_user_stmt ::=
    'CREATE USER' user_name 'IDENTIFIED BY' password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
    [ 'WITH AUTH KEY' '(' auth_key_spec ')' ]
  | 'CREATE USER' user_name 'WITH AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

ユーザー名は大文字に変換して保存されます。`PASSWORD POLICY` を併記できるのはパスワードを指定するときだけです。以下の 1 番目と 3 番目はどちらも `app_user` を作成する別の例です。既存のアカウントに公開鍵だけを登録するには[AUTH KEY の追加](#add-an-auth-key)を参照してください。

```sql
-- 基本的なユーザー作成
CREATE USER app_user IDENTIFIED BY 'App#1234';

-- パスワードポリシーの指定
CREATE USER ops_user IDENTIFIED BY 'Ops@Strong1' PASSWORD POLICY HIGH;

-- AUTH KEYとともに作成（公開鍵認証）
CREATE USER app_user IDENTIFIED BY 'App#1234'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(省略)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial key'
);
```

### パスワードポリシー {#password-policies}

| ポリシー | 説明 |
|------|------|
| `NONE` | 強度の制約なし。有効期限なし |
| `LOW` | 10 文字以上で英字と特殊文字を含む。連続する数字とキーボード配列のパターンに制限あり |
| `HIGH` | LOW の規則 + 直近 24 個のパスワードの再利用禁止 + 90 日で自動失効 |

`ENABLE_CASE_SENSITIVE_PASSWORD` で大文字と小文字を区別するときは、LOW と HIGH の両方で大文字と小文字が必要です。設定後に[ポリシーレベルと有効期限](/ja/dbms/operations/security/account/#password-policies)を確認してください。

---

## DROP USER {#drop-user}

```text
drop_user_stmt ::= 'DROP USER' user_name
```

`SYS` ユーザーは削除できません。対象ユーザーが作成したテーブルが残っている場合はエラーになります。

別の管理者セッションがユーザーを削除しても、既存のアクティブセッションは即座には終了しません。新規接続は失敗し、既存セッションはログイン時のユーザー名と ID を保持します。運用手順は[アカウント管理](/ja/dbms/operations/security/account/#drop-user-active-session)を、確認関数は[ユーザーコンテキスト関数](/ja/dbms/sql/functions/functions-full/#current-session-user)を参照してください。

```sql
DROP USER old_user;
```

---

## ALTER USER {#alter-user}

```text
-- パスワードの変更
alter_user_pwd_stmt ::=
    'ALTER USER' user_name 'IDENTIFIED BY' new_password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
```

ポリシーのみを変更する構文は許可しません。ポリシーを変更する場合は、必ず新しいパスワードも指定してください。

```sql
-- パスワードの変更
ALTER USER app_user IDENTIFIED BY 'NewPass#456';

-- パスワードとポリシーを同時変更
ALTER USER app_user IDENTIFIED BY 'NewPass#456' PASSWORD POLICY HIGH;
```

---

## CONNECT {#connect}

```text
user_connect_stmt ::= 'CONNECT' user_name '/' password
```

現在のツールを終了せずに別のユーザーで再接続します。以下はアカウント作成直後の例です。先ほどパスワードを変更した場合は新しいパスワードを使用します。再接続後に[現在のユーザー](/ja/dbms/sql/functions/functions-full/#current-session-user)と[現在の DB](/ja/dbms/sql/syntax/database-syntax/#checking-the-current-database)を確認します。

```sql
CONNECT app_user/App#1234;
```

---

<a id="grant-revoke"></a>

## GRANT / REVOKE {#grant--revoke}

{{< sql_syntax name="grant" >}}

{{< sql_syntax name="revoke" >}}

次の構文はデータベースとテーブルの権限に適用します。ファイルの参照には[ディレクトリの READ](#server-directory-read-privilege)と[エンドポイントの READ](#read-on-endpoint)の専用構文を使います。

```text
grant_stmt  ::= 'GRANT'  priv_list 'ON' object_ref 'TO'   user_name
revoke_stmt ::= 'REVOKE' priv_list 'ON' object_ref 'FROM' user_name

priv_list  ::= priv_value ( ',' priv_value )*
object_ref ::= 'DATABASE' database_name
             | [ 'TABLE' ] [ [ database_name '.' ] owner_name '.' ] table_name
```

### テーブル権限 {#table-privileges}

```sql
-- テーブルのDML権限
GRANT SELECT ON sensor_log TO reader;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;
GRANT ALL ON sys.sensor_log TO app_user;

-- 権限の取り消し
REVOKE INSERT ON sys.sensor_log FROM writer;
REVOKE ALL ON sys.sensor_log FROM app_user;
```

テーブル権限には `SELECT`、`INSERT`、`DELETE`、`UPDATE`、`ALL` があります。`ALL` はそのテーブルの DML に適用します。

### データベース権限（Machbase 8.5 以降） {#database-privileges-machbase-8-5-and-later}

```sql
-- DDL権限（CREATE + DROP）
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- 個別のDDL権限
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO create_user;
GRANT DROP   ON DATABASE factory_a TO drop_user;
GRANT ALTER  ON DATABASE factory_a TO ops_user;

-- 運用権限
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT MOUNT  ON DATABASE MACHBASEDB TO mount_user;
GRANT USAGE  ON DATABASE factory_a_backup TO report_user;

-- 対象のアクティブDBのCONNECT、CREATE、DROP、ALTER、BACKUP
GRANT ALL ON DATABASE factory_a TO admin_user;

-- 権限の取り消し
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

アクティブな DB に付与する `DDL` は `CREATE` と `DROP` をまとめたものです。`ALL` は `CONNECT`、`CREATE`、`DROP`、`ALTER`、`BACKUP` を含みます。マウント操作の `MOUNT` とマウントした DB の参照に必要な `USAGE` は別に確認します。

### データベース権限が必要な操作 {#operations-requiring-database-privileges}

| 操作 | 必要な権限 |
|------|------------|
| TABLE、VIEW、INDEX、ROLLUP、TABLESPACE、RETENTION の作成 | `CREATE` または `DDL` |
| 上記のオブジェクトの削除 | `DROP` または `DDL` |
| ALTER SYSTEM | `ALTER` |
| BACKUP DATABASE | `BACKUP` |
| MOUNT/UMOUNT DATABASE | `MOUNT` |

### ユーザー作成時のデフォルト権限 {#default-privileges-for-new-users}

新規ユーザーは既定の `MACHBASEDB` に `CONNECT`、`CREATE`、`DROP` を持ちます。他の所有者のテーブルを使うには、そのテーブルの DML 権限を別途付与します。他の論理 DB の CONNECT、管理権限、DFQ の `READ` も必要な範囲で個別に付与してください。

---

<a id="auth-key"></a>

## AUTH KEY 管理 {#auth-key-management}

{{< dbms_since "v8.5.0" >}} Cluster Edition で対応。

{{< dbms_since "v8.5.3" >}} Standard Edition で対応。

AUTH KEY はサーバーからの認証要求に署名してログインする際に登録する公開鍵です。以下の `key=` には公開鍵だけを指定します。秘密鍵ファイルは認証を行うクライアントで保管してください。

例にある ID 3 をそのまま使わず、先に[登録一覧](#list-auth-key-entries)でユーザーとキー ID を照合してください。新しい鍵で別の接続ができることを確認してから古い鍵を無効にし、使わなくなったら削除します。[鍵の交換手順](/ja/dbms/operations/security/authentication-auth-key/#key-rotation)を参照してください。

### 対応するアルゴリズム {#supported-algorithms}

| アルゴリズム | 対応するパラメーター | 署名方式 |
|---------|-------------|----------|
| ECDSA | P-256, P-384, P-521 | ECDSA |
| RSA | 2048, 3072, 4096 bits | RSA_PKCS1_V15, RSA_PSS |

### 鍵ファイルの生成（openssl） {#generate-key-files-openssl}

2 つの方式から使うものだけを選びます。既存の鍵を上書きしないよう、同名ファイルのないディレクトリで実行してください。最後の行は ECDSA 公開鍵の例です。RSA を選んだ場合は公開鍵のパスも変更します。

```bash
# ECDSA P-256鍵の生成
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key

# RSA 2048-bit鍵の生成
openssl genrsa -out app_user_rsa.key 2048
openssl rsa -in app_user_rsa.key -pubout -out app_user_rsa.pub
chmod 600 app_user_rsa.key

# PEMをSQLインライン形式へ変換（改行を\nにする）
awk '{printf "%s\\n", $0}' app_user.pub
```

### AUTH KEY の追加 {#add-an-auth-key}

```text
alter_user_add_auth_key_stmt ::=
    'ALTER USER' user_name 'ADD AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(omitted)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='primary key'
);
```

追加した鍵は直ちに有効な状態（`ACTIVATED=1`）で登録されます。

### AUTH KEY の有効化 / 無効化 {#activate-deactivate-an-auth-key}

```text
alter_user_activate_key_stmt   ::= 'ALTER USER' user_name 'ACTIVATE AUTH KEY ID'   key_id
alter_user_deactivate_key_stmt ::= 'ALTER USER' user_name 'DEACTIVATE AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

### AUTH KEY の有効期間変更 {#change-auth-key-validity}

```text
alter_user_alter_key_stmt ::=
    'ALTER USER' user_name 'ALTER AUTH KEY ID' key_id
    "VALID_BEFORE='" YYYY-MM-DD "'"
```

```sql
ALTER USER app_user ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

### AUTH KEY の削除 {#delete-an-auth-key}

```text
alter_user_drop_key_stmt ::=
    'ALTER USER' user_name 'DROP AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

### AUTH KEY の参照 {#list-auth-key-entries}

```sql
SELECT key_id, user_name, key_algo, key_param, activated, valid_before, comment
  FROM V$USER_AUTH_KEYS
 WHERE user_name = 'APP_USER'
 ORDER BY key_id;
```

`V$USER_AUTH_KEYS` の主な列は、`KEY_ID`、`USER_NAME`、`KEY_ALGO`、`KEY_PARAM`、`ACTIVATED`、`VALID_AFTER`、`VALID_BEFORE`、`COMMENT`、`PUBKEY` です。

---

## 関連ドキュメント {#related-documentation}

- [ユーザー管理ガイド](/ja/dbms/operations/security/account/) - ユーザー運用の手順と例
- [システム/セッション管理構文](/ja/dbms/sql/syntax/system-session-alter-syntax/) - ALTER SYSTEM, ALTER SESSION

## サーバーディレクトリーの READ 権限 {#server-directory-read-privilege}

{{< dbms_since "v9.0.0" >}}

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

SYS は現在の DB の既存ユーザーに、指定した絶対パスの配下にある通常ファイルの読み取りを許可します。サーバーの OS からもファイルを読める必要があります。VIEW の検索では実行ユーザーの権限を確認します。権限の取り消しは次の実行と新たに開くファイルから適用されます。すでに開いているクエリは継続できる場合があります。[パス、複数ファイル、プラットフォームの制約](/ja/dbms/files/read/operations/)も確認します。

## リモート ENDPOINT の READ 権限 {#read-on-endpoint}

{{< dbms_since "v9.0.0" >}}

```text
GRANT READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] TO user_name

REVOKE READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] FROM user_name
```

SYS が書き込み可能な現在のアクティブ DB の既存ユーザーに、リモートの接続先と認証情報の取得元を組み合わせて許可します。認証句を省略するとサーバーの資格情報を使わない要求が許可されます。S3 では `s3://` から変換された実際の HTTP(S) アドレスを権限に指定します。ポートの省略時はそのスキームの既定ポートを適用します。スキーム、ホスト、ポートを指定し、パス、クエリ、フラグメント、アカウント情報は含めません。取り消し時には付与時の認証の種類とプロファイルを指定します。

VIEW の検索時は実行ユーザーの権限を確認します。権限は現在のデータベースに適用され、取り消した後は準備済みの SQL も次の実行時に再確認されます。

[認証情報の取得元別の例と VIEW の実行権限](/ja/dbms/files/read/operations/#endpoint-read-permissions)を参照してください。

## GRANT COPY / REVOKE COPY {#grant-copy--revoke-copy}

{{< dbms_since "v9.0.0" >}}

パスを直接指定する場合は SYS が現在の DB の利用者に COPY を付与します。ステージ出力には [WRITE ON STAGE](/ja/dbms/sql/syntax/stage-syntax/#grant) を使います。テーブルやビューには照会権限、READ 入力には別途 READ 権限が必要です。準備済みの文も実行のたびに権限を確認します。

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;

REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[権限と運用](/ja/dbms/files/export/operations/)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[対象別の権限](/ja/dbms/backup/disk/#grants) · [S3 接続先](/ja/dbms/backup/s3/#endpoint) · [ステージ](/ja/dbms/backup/stage/) · [テーブル別名の所有者](/ja/dbms/backup/mount-table/)
