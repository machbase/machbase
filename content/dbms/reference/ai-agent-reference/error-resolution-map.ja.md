---
type: docs
title: '20.8.11 error-resolution-map'
weight: 110
toc: true
aliases:
  - /dbms-9.0/reference/ai-agent-reference/error-resolution-map/
---

{{< dbms_since >}}

エラー番号や原因を推測せず、エラー全文と実行時の状況を保存します。

## SQL 実行の診断

{{< dbms_since "v9.0.0" >}}

| 症状 | 確認事項 |
|---|---|---|
| 2850 | 要求を1文ずつに分割 |
| 2851 | NULL に型を指定 |
| 2857–2859 | 保存点、カーソル、APPEND の解放 |
| 3044 | 地域名を確認。以前の設定を維持 |
| ROLLBACK 後も行が残る | DDL の先行コミットを確認 |
| 日付が1日ずれる | Z、時差、セッション地域を確認 |

[エラー位置](../../error-codes/#sqlstate) · [コミット結果の確認](../../../rdb-table-usage/transaction/#ddl90)

## 診断順序

1. `ERR-XXXXX`メッセージ全文、SQL・コマンド、発生時刻を収集します。
2. サーバーとSDKのバージョン、Edition、対象のデータベース・所有者・テーブル、接続オプションを記録します。
3. [エラーコード辞典](/dbms/reference/error-codes/)でメッセージを確認します。
4. [トラブルシューティング](/dbms/troubleshooting/)の症状別診断手順を適用します。
5. 対処後、同じ入力と確認クエリで復旧を検証します。

| 症状 | 正式な参照先 |
|------|------|
| サーバー・認証・接続 | [サーバーと接続の問題](/dbms/troubleshooting/server-connection/) |
| 入力・Append・ファイル | [入力とロードの問題](/dbms/troubleshooting/item/) |
| クエリ・性能・メモリ | [クエリと性能の問題](/dbms/troubleshooting/performance/) |
| バックアップ・復旧 | [バックアップと復旧の問題](/dbms/troubleshooting/recovery-backup/) |
| Cluster | [Clusterの問題](/dbms/troubleshooting/cluster/) |

エラーメッセージの一部だけから任意のエラーコードを割り当てたり、問題を再現せずに
破壊的な回避策を推奨したりしないでください。
