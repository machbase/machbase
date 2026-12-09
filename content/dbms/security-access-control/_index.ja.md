---
type: docs
title: '17. アカウント・権限・アクセス制御'
weight: 170
toc: true
aliases:
  - /dbms-8.9/security-access-control/
---

{{< dbms_since >}}

運用環境のデータを保護するには、アカウント、権限、アクセス制御を体系的に設定する必要があります。
この章ではセキュリティモデル全体と、実務に合った設定方法を説明します。

## この章の構成

| 順序 | 節 | 説明 |
|-----:|------|------|
| 17.1 | [セキュリティモデルの概要](./security-model/) | セキュリティ構造、初期アカウント、権限、AUTH KEY 認証 |
| 17.2 | [アカウント管理](./account/) | ユーザー作成・削除・パスワード変更、ポリシー（NONE/LOW/HIGH） |
| 17.3 | [権限管理](./privileges/) | GRANT/REVOKE、テーブルとデータベースの権限、[DFQファイルの読み取り](./privileges/#dfq-file-reads) |
| 17.4 | [AUTH KEY 認証](./authentication-auth-key/) | 公開鍵 challenge 認証、鍵の生成・登録・管理 |
| 17.5 | [アクセス制御](./access-control/) | リモート接続の許可とバインド IP |
| 17.6 | [セキュリティ設定チェックリスト](./checklist-configuration/) | 運用デプロイ前の点検 |

## セキュリティの4領域

**1. セキュリティモデル** — アカウント、権限体系、認証方式の連携構造を理解します。
SYS は管理専用とし、各ユーザーには最小権限だけを付与します。

**2. アカウント管理** — データベースへアクセスする主体を管理します。ユーザーを作成・削除し、
パスワードポリシー（NONE/LOW/HIGH）と公開鍵による AUTH KEY 認証を適用します。

**3. 権限管理** — アカウントの操作を制限します。テーブル単位の DML 権限
（SELECT、INSERT、DELETE、UPDATE）と、データベース単位の DDL・運用権限
（CREATE、DROP、ALTER、BACKUP、MOUNT）を分け、最小権限の原則を適用します。

DFQのローカルファイルはREAD ON DIRECTORY、リモートファイルはREAD ON ENDPOINTで制御します。
リモート権限は接続先と実際の認証元を組み合わせて指定します。
[DFQファイルのREAD権限](./privileges/#dfq-파일-읽기)を参照してください。

**4. アクセス制御** — 接続を許可するネットワーク経路を制御します。`GRANT_REMOTE_ACCESS` で
リモート接続の可否、`BIND_IP_ADDRESS` でリスナーを開くネットワークインターフェースを指定します。
