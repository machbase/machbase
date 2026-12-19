---
type: dbms
title: "デプロイ前と定期監査のチェックリスト"
weight: 60
toc: true
description: "権限の一覧と実際の接続結果を記録し、承認済みアカウントの操作が必要な範囲に限られているかを確認します。"
aliases:
  - /dbms/security-access-control/checklist-configuration/
  - /dbms-9.0/security-access-control/checklist-configuration/
---

{{< dbms_since >}}

収集サーバーの追加時や機器の交換時には、誰がどの DB、テーブル、ファイルを使うか記録します。旧機器で不要になったアカウント、セッション、ディレクトリ権限も整理します。

| 検証する役割 | 許可する作業 | 個別に確認する制限 |
|---|---|---|
| ダッシュボード | 許可済みセンサーの履歴検索 | 不要な書き込み・DDL 権限 |
| ファイル収集アプリ | 許可されたパスからの読み取りと対象への入力 | 許可範囲外のファイルとエクスポート権限 |
| 運用担当者 | 割り当てられたバックアップと点検作業 | ほかの論理 DB に対する権限 |

データを変更してもよい別の検証環境でテストします。運用環境での点検では、変更を伴う作業と読み取り専用の確認を先に分けてください。

## アカウントと認証 {#accounts-and-authentication}

- インストール直後に、組織のシークレット管理手順で `SYS` の初期パスワードを変更します。
- アプリケーション専用アカウントを作り、通常接続に `SYS` を使わないでください。
- パスワードをソースコード、文書、コマンド履歴に保存しないでください。
- 未使用アカウントと有効期限が近いアカウントを確認します。
- AUTH KEY を使う場合、秘密鍵の保管・交換・廃棄の担当者を決めます。

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT USER_NAME, KEY_ID, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 ORDER BY USER_NAME, KEY_ID;
```

## 権限 {#privileges}

- 各論理データベースに必要な `CONNECT` だけを付与します。
- 読み取り専用アカウントの書き込み、DDL、バックアップ権限を点検します。新規ユーザーが `MACHBASEDB` で持つ既定の `CREATE` と `DROP` が不要なら `REVOKE DDL` で取り消します。
- DFQ は専用ディレクトリまたは必要な接続先と実際の認証元だけを許可します。 VIEW 所有者でなく実行アカウントで読込と回収後の拒否を検証します。
- 一時権限の期限と取り消し責任者を記録します。
- [ファイルの取り込みと出力](/ja/dbms/operations/security/privileges/#load-permissions)で READ、INSERT、COPY を区別します。
- ユーザーやテーブルを再作成した後は権限を再検証します。

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

`PRIV` はビットマスクです。独自の監査ツールで数値を権限名に変換する場合は、使用中のバージョンの定義と照合します。ファイル権限は対象アカウントで実際に確認してください。付与と取り消しは[権限管理](/ja/dbms/operations/security/privileges/)を参照します。

## ネットワーク接続 {#network-access}

- リモート接続が必要かを先に決めます。
- `BIND_IP_ADDRESS` を必要な IPv4 インターフェースに限定します。
- ファイアウォールまたはセキュリティグループの接続元許可リストを確認します。
- 設定変更は、再起動と接続検証を含むメンテナンス手順で実施します。

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

## 変更後の証跡 {#post-change-evidence}

セキュリティ変更後、次の結果を変更記録に残します。

1. ユーザーと有効期限の検索結果
2. 対象ユーザーとデータベース・テーブル権限の検索結果
3. 許可したアドレスからの接続成功と、許可していないアドレスからの遮断結果
4. AUTH KEY を変更した場合、新しい鍵での接続成功と古い鍵での遮断結果
5. DFQ を使う場合、実行アカウントの許可された READ と回収後の拒否を確認した結果。
6. 接続プールの既存接続に残る診断情報や機密の入力値を[初期化](/ja/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)したか

共有の運用サーバーで `SYS` パスワード、リスナー、ファイアウォールを試験目的で変更しないでください。別の検証環境で復旧経路まで確認してから、運用変更を承認します。
