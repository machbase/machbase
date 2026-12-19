---
type: dbms
title: "業務別のアカウントと最小権限"
weight: 10
toc: true
description: "ダッシュボードでの閲覧、設備データの入力、テーブルの作成を別の役割に分け、接続ごとに必要な権限を確認します。"
aliases:
  - /dbms/security-access-control/security-model/
  - /dbms-9.0/security-access-control/security-model/
---

{{< dbms_since >}}

| 接続元 | 必要な操作 | 個別に管理する操作 |
|---|---|---|
| ダッシュボード | 許可されたテーブルの検索 | データ変更とオブジェクト作成 |
| 設備データ収集アプリ | 対象にデータを追加し、必要な場合だけ結果を照合 | テーブル定義の変更 |
| デプロイツール | 指定 DB のオブジェクトの作成・削除 | 業務用の検索とデータ入力 |
| バックアップ担当者 | 指定範囲のバックアップ | アカウント管理と業務データの変更 |

各役割で実際に必要なコマンドから決めます。新規ユーザーが `MACHBASEDB` で初めから持つ作成・削除権限も[権限管理](/ja/dbms/operations/security/privileges/#privileges-grant-exclude)で確認します。

## Machbase のセキュリティ構造 {#machbase-security-architecture}

{{< dbms-path "接続の流れ" "接続制御" "ユーザー認証" "DB の選択" "操作権限の確認" >}}

1. `BIND_IP_ADDRESS` と `GRANT_REMOTE_ACCESS` によって接続できるネットワークの範囲が決まります。
2. 接続時に選んだパスワードまたは AUTH KEY でユーザーを認証します。
3. 現在の DB、テーブル、入力ファイルに対する実行ユーザーの権限を確認します。

同じユーザーでも接続先の DB によって結果が異なることがあります。

## 既定の SYS アカウント {#default-sys-account}

初期管理者 `SYS` でアカウントの作成と権限管理を行います。エディションとライセンスの制約は SYS にも適用される場合があります。例えば Express の DBS 容量超過による[検索制限](/ja/dbms/troubleshooting/express-3038/)は、管理者でログインしても解除されません。

| 項目 | 内容 |
|------|------|
| アカウント名 | `SYS` |
| 初期パスワード | `MANAGER` |
| 権限 | 全権限（スーパーユーザー） |
| 削除の可否 | 不可 |

> インストール直後に初期パスワードを変更します。以下の新パスワードの箇所は運用環境の
> 機密情報の管理手順に従って置き換え、変更後に新しいセッションで接続を確認します。
>
> ```sql
> ALTER USER SYS IDENTIFIED BY '新しい_パスワード';
> ```

<a id="related-documentation-ref"></a>

## 関連文書 {#related-documentation}

- ユーザーのライフサイクルとパスワードポリシーは[アカウント管理](/ja/dbms/operations/security/account/)を参照してください。
- データベース、テーブル、DFQ の権限と GRANT/REVOKE は[権限管理](/ja/dbms/operations/security/privileges/)を参照してください。
- 公開鍵の登録とローテーションは [AUTH KEY 認証](/ja/dbms/operations/security/authentication-auth-key/)を参照してください。
- リモート接続とリスナーは[接続制御](/ja/dbms/operations/security/access-control/)を参照してください。

次の例は SYS が所有する `sensor_log` と論理 DB `factory_a` がある Standard の実習環境を想定しています。同名のアカウントがないことを確認し、**例のパスワードを変更**してから使います。各役割の文を個別に実行し、新しい接続で権限の範囲を確認してください。

## 最小権限の原則 {#principle-of-least-privilege}

運用環境では次の原則を適用します。

- **SYS は管理作業専用** とし、日常のデータ検索や入力には使いません。
- **用途別にアカウントを分けます**。読み取り専用、データ入力、デプロイ（DDL）、バックアップ用のアカウントを用意します。
- **テーブル単位で権限を制限** し、アクセスが必要なテーブルにだけ必要な DML 権限を付与します。
- **DFQ の入力元を制限** し、必要なサーバーディレクトリ、またはリモートのエンドポイントと認証元に限って[権限を付与します](/ja/dbms/operations/security/privileges/#dfq-file-reads)。
- **定期点検** で不要なアカウントを削除し、過剰な権限を付与されたアカウントがないか確認します。

```sql
-- 読み取り専用アカウント
CREATE USER reader IDENTIFIED BY 'Reader#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM reader;
GRANT SELECT ON sys.sensor_log TO reader;

-- 入力結果を読み返して確認する収集アカウント
CREATE USER writer IDENTIFIED BY 'Writer#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM writer;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;

-- DDL 専用アカウント（テーブルの作成・削除）
CREATE USER deploy IDENTIFIED BY 'Deploy#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM deploy;
GRANT CONNECT ON DATABASE factory_a TO deploy;
GRANT DDL ON DATABASE factory_a TO deploy;
```

上の `writer` は入力結果の確認用に `SELECT` も取得します。検索が不要なら必要な範囲の `INSERT` だけを付与します。`deploy` の `DDL` は CREATE と DROP をまとめた権限です。既存オブジェクトの変更には別途 `ALTER` が必要か確認してください。
