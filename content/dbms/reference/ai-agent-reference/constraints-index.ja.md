---
type: docs
title: '20.8.5 constraints-index'
weight: 50
toc: true
aliases:
  - /dbms-9.0/reference/ai-agent-reference/constraints-index/
---

{{< dbms_since >}}

制約に関する質問では、機能名だけでなく対象オブジェクトと実行経路も確認します。

| 制約の分類 | 正式な参照先 |
|-----------|------|
| Edition・テーブルタイプ | [サポート範囲と制約](/dbms/reference/support-scope-constraints/) |
| SQL条件とSET対象 | [SQL構文辞典](/dbms/reference/sql/syntax/) |
| TAG | [TAGの制約とトラブルシューティング](/dbms/tag-table-usage/constraints-errors-troubleshooting/) |
| ROLLUP | [ROLLUPの制約とトラブルシューティング](/dbms/troubleshooting/rollup/) |
| LOG | [LOGの制約とトラブルシューティング](/dbms/log-table-usage/constraints-errors-troubleshooting/) |
| TRANSACTION | [TRANSACTIONの制約とトラブルシューティング](/dbms/rdb-table-usage/constraints-errors-troubleshooting/) |
| LOOKUP | [LOOKUPの制約とトラブルシューティング](/dbms/lookup-table-usage/constraints-errors-troubleshooting/) |
| VOLATILE | [VOLATILEの制約とトラブルシューティング](/dbms/volatile-table-usage/constraints-errors-troubleshooting/) |

エラーが発生したら、SQL全文、スキーマ、Edition、サーバーバージョン、エラーコードを保存し、
正式なリファレンスの許容条件と比較します。

## 9.0 SQL の検証

{{< dbms_since "v9.0.0" >}}

1要求に1文を送ります。DDL と DML を併用するときは先行コミットを説明します。TAG BASETIME は DATETIME とし NULL の型を明示します。

[互換性](../../support-scope-constraints/compatibility-version/#upgrade90)
