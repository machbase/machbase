---
type: dbms
title: "リモート接続と待ち受けアドレス"
weight: 50
toc: true
description: "クライアントから DB への接続と、DB から外部ファイルを読み取る経路を分けて確認します。"
aliases:
  - /dbms/security-access-control/access-control/
  - /dbms-9.0/security-access-control/access-control/
---

{{< dbms_since >}}

| 接続方向 | 例 | 確認する設定 |
|---|---|---|
| クライアント → DB サーバー | 現場ダッシュボードと収集アプリの接続 | `BIND_IP_ADDRESS`、`GRANT_REMOTE_ACCESS`、ネットワークの許可範囲 |
| DB サーバー → 外部ファイル | リモートの Parquet を検索 | [READ ON ENDPOINT](/ja/dbms/operations/security/privileges/#dfq-file-reads) |
| DB 利用者 → ステージ | 共有先で読み取り・新規作成 | [READ · WRITE ON STAGE](/ja/dbms/files/stage/privileges/) |
| DB サーバー → 出力先ストレージ | HTTPS で結果を送信 | [COPY ON ENDPOINT](/ja/dbms/operations/security/privileges/#grant-copy--revoke-copy) |

サーバーに接続できる管理経路で現在の値を確認します。

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

リスナー設定はサーバー起動時に適用されます。稼働中のリスナーが自動的に再バインドされるとは考えず、 `machbase.conf` を変更してから承認済みの再起動手順を実施してください。

<a id="remote-access-configuration"></a>

## リモート接続設定 {#configure-remote-access}

`GRANT_REMOTE_ACCESS` はリモートクライアント接続の可否を制御します。 Machbase サーバーが外部のファイルへ接続するときは、 [DFQ の ENDPOINT 権限](/ja/dbms/operations/security/privileges/#dfq-file-reads)を適用します。

以下の 2 行は別々の設定例です。運用目的に合う**一つの値だけ**を設定します。

```ini
# リモート接続を許可
GRANT_REMOTE_ACCESS = 1

# リモート接続を遮断
GRANT_REMOTE_ACCESS = 0
```

変更前に次を確認します。

1. アプリケーション、監視、バックアップクライアントの接続元
2. ローカル管理接続を維持する方法
3. 再起動後にリモート・緊急接続の両方を試験する順序

`GRANT_REMOTE_ACCESS=1` で全リモートアドレスを許可することがないよう、ファイアウォールの許可リストも設定してください。

<a id="network-exposure-bind-ip-address"></a>

## BIND_IP_ADDRESS とネットワーク公開範囲 {#bind-ip-address-and-network-exposure}

`BIND_IP_ADDRESS` はサーバーが接続を受け付けるローカル IPv4 アドレスです。クライアントの IP アドレスは指定しません。以下の 3 例から実際の導入ホストに合うアドレスを一つ選んでください。サーバー内からだけ接続する場合はループバックに限定できます。

```ini
# すべての IPv4 インターフェース
BIND_IP_ADDRESS = 0.0.0.0

# ローカル IPv4 インターフェース
BIND_IP_ADDRESS = 127.0.0.1

# 指定した内部 IPv4 インターフェース
BIND_IP_ADDRESS = 10.0.0.5
```

サーバーにないアドレスを指定すると起動に失敗する場合があります。変更前に現在のインターフェースを確認し、再起動後に OS ツールで実際の待ち受けアドレスとポートを検証します。

`0.0.0.0` が必要な場合、ファイアウォールやセキュリティグループで送信元アドレスとポートを制限します。許可範囲は使用する OS とネットワークの方針に従います。

## 適用後の確認 {#verify-the-change}

1. 再起動後、想定したサーバーのインターフェースとポートで待ち受けていることを確認します。
2. 許可したアプリから新しい接続でログインし、必要なテーブルを検索できるか確認します。
3. 接続ポリシーで対象外とした経路が遮断されることを隔離した検証環境で確認します。
4. 問題が続く場合は[サーバー・接続・認証エラーの切り分け](/ja/dbms/troubleshooting/server-connection/)を参照します。
