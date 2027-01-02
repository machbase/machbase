---
type: dbms
title: "セキュリティと権限"
weight: 40
toc: true
description: "業務ごとに接続方法と読み書きできるデータの範囲を確認します。新規ユーザーの初期権限とファイルへのアクセス権も個別に点検します。"
aliases:
  - /dbms/security-access-control/
  - /dbms-9.0/security-access-control/
---

{{< dbms_since >}}

**認証**は誰が接続しているかを確認する処理です。**認可**はその利用者がどの対象で何をできるかを決めます。ログインできる収集アカウントでも、測定値の入力と別チームの記録の照会にはそれぞれ権限が必要です。

[収集用アカウントの新規作成](/ja/dbms/operations/security/account/) · [接続障害](/ja/dbms/troubleshooting/server-connection/) · [CSV ファイルの権限](/ja/dbms/operations/security/privileges/#load-permissions)

<a id="choose-a-task-ref"></a>

## 作業の選択 {#choose-a-task}

{{< dbms-cards >}}
operations/security/security-model|業務別のアカウント分離|検索、収集、デプロイ、バックアップに必要な権限を決定
operations/security/account|アカウントと有効期限の管理|ユーザーの作成・削除、パスワードポリシー、接続中のセッションの管理
operations/security/privileges|GRANT と REVOKE|対象の DB、テーブル、ディレクトリ、リモートアドレスごとの権限を確認
operations/security/authentication-auth-key|AUTH KEY の登録と更新|公開鍵を登録し、新しい接続を確認して旧鍵を廃止
operations/security/access-control|リモート接続の制御|許可したネットワークからの接続を確認
operations/security/checklist-configuration|デプロイ時の監査と定期監査|実際の権限と変更後の検証記録を照合
{{< /dbms-cards >}}

<a id="different-tasks-on-the-same-data-need-different-privileges-ref"></a>

## 同じデータでも作業によって必要な権限は異なる {#different-tasks-on-the-same-data-need-different-privileges}

{{< dbms-path "接続から操作まで" "許可された接続経路" "ユーザー認証" "対象 DB への接続" "オブジェクトとファイルの権限" >}}

設備ダッシュボードでログインできてもテーブルを読めない場合は、待ち受けアドレスを変える前に接続先 DB とオブジェクト権限を確認します。TCP 接続自体ができない場合、テーブル権限を追加しても解決しません。

| 操作 | 接続後の確認事項 |
|---|---|
| 生産状況の画面でセンサー履歴を表示 | 対象 DB の `CONNECT` と対象テーブルの `SELECT` |
| 収集アプリで行を入力 | 対象テーブルの `INSERT` と入力方法の型対応 |
| CSV の検証と取り込み | [サーバーのファイル読み取りと対象テーブルへの INSERT 権限](/ja/dbms/operations/security/privileges/#load-permissions) |
| 共有先のファイルを読み書きする | [ステージの所有者と READ・WRITE](/ja/dbms/operations/security/privileges/#stage-access) |
| 直接パスにレポートを出力 | [元データの SELECT と出力先の COPY 権限](/ja/dbms/operations/security/privileges/#grant-copy--revoke-copy) |
| 読み取り専用のバックアップを検証 | [マウント管理とバックアップの検索権限](/ja/dbms/operations/security/privileges/#database-privileges-mount) |

アカウントや接続範囲を変更した後は、別の検証環境で、運用アプリと同じ権限を持つアカウントを使います。必要な操作が成功し、許可していない操作が拒否されることを確認します。[サーバーの起動・接続の失敗](/ja/dbms/troubleshooting/server-connection/)に沿って段階ごとに点検してください。
