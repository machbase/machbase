---
type: docs
title: '19. トラブルシューティング'
weight: 190
toc: true
aliases:
  - /dbms-9.0/troubleshooting/
---

{{< dbms_since >}}

Machbase 運用中の問題を、症状確認、原因診断、解決、再発防止の順に説明します。

{{< callout type="info" >}}
問題を分類する前に `machadmin -e` で状態を確認し、`$MACHBASE_HOME/trc/machbase.trc` の
直近のエラーとクライアントの `ERR-XXXXX` コードを記録します。
{{< /callout >}}

## この章の構成

| 順序 | 節 | 内容 |
|-----:|------|------|
| 19.1 | [問題解決へのアプローチ](./troubleshooting/) | 症状収集、診断コマンド、ログとエラーコードの分析 |
| 19.2 | [サーバーと接続の問題](./server-connection/) | 起動、リモート接続、認証エラー |
| 19.3 | [入力とロードの問題](./item/) | Append と CSV インポートのエラー |
| 19.4 | [クエリと性能の問題](./performance/) | 遅いクエリ、空の結果、メモリ、トランザクション競合 |
| 19.5 | [バックアップと復旧の問題](./recovery-backup/) | BACKUP、RESTORE、MOUNT、UMOUNT のエラー |
| 19.6 | [Cluster の問題](./cluster/) | ノード状態と Cluster Edition のエラー |
| 19.7 | [ROLLUP の問題](./rollup/) | 集計遅延、結果の不一致、再構築の判断 |
| 19.8 | [時系列 SQL の同順位エラーを解決する](./tie-conflict/) | `ERR-02391`, `TIE`, `ROWS`, SQLSTATE `21000` |

[ERR-02392 · 再帰 CTE の入力制限](../reference/error-codes/#recursive-input)

TAG・LOOKUP の UPDATE・DELETE 条件エラーは、各テーブルの制約・トラブルシューティングを参照してください。

解決後は、原因、対策、確認クエリ、再発防止策を運用記録に残します。

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

COPYでCOMPLETION_UNKNOWNが返ったら再試行前にオブジェクトを確認します。

[13.12 トラブルシューティングと制限事項](/ja/dbms/dfe/troubleshooting/) · [COPY TO FILE](/ja/dbms/reference/sql/syntax/copy-syntax/)
