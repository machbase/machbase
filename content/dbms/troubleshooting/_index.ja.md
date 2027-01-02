---
type: dbms
title: "トラブルシューティング"
weight: 150
toc: true
description: "接続できない場合や値が想定と異なる場合は、最初に失敗した段階から原因を絞り込み、同じ条件で復旧を確認します。"
aliases:
  - /dbms-9.0/troubleshooting/
---

**トラブルシューティング**では、期待と実際の結果が最初にずれた箇所を探します。温度表示が 10 分前のままなら、送信停止、別テーブルへの入力、照会範囲からの除外などが考えられます。

発生時刻、接続先サーバーと DB、実行したコマンド、最初のエラーを記録します。収集側の最終送信とテーブルの最新行を比較し、画面と同じアカウントで同じ照会を実行して原因を絞ります。

{{< dbms_since >}}

[エラー番号を探す](/ja/dbms/reference/error-codes/) · [よくある質問](/ja/dbms/troubleshooting/faq/) · [診断コマンド](/ja/dbms/troubleshooting/troubleshooting/#diagnosis-commands)

<a id="which-task-is-blocked-ref"></a>

## どの作業で困っていますか。 {#which-task-is-blocked}

{{< dbms-cards >}}
troubleshooting/server-connection|起動・接続・認証の失敗|ローカルとリモートの接続結果、アカウント、認証方式を確認
troubleshooting/express-3038|エラー 3038 で SELECT が遮断される|Express で SYS でも照会できない場合にログで判断
troubleshooting/item|入力完了後に行が見つからない|APPEND、machloader、COPY で拒否された元の行を特定して再処理
stage/operations|ステージで読み書きできない|共有先、利用者の権限、名前の競合、復元状態を確認
troubleshooting/performance|検索の遅延、空の結果、メモリ不足|時刻範囲、実行計画、トランザクション競合、リソースを確認
troubleshooting/rollup|元データと ROLLUP 結果が異なる|新しい入力の処理遅延と過去データの補正を区別
troubleshooting/tie-conflict|時系列 SQL の同順位エラー 2391|同じ時刻の候補 2 行から選ぶ行を決める
troubleshooting/recovery-backup|バックアップ・復元・マウントの失敗|失敗した段階を確認し、元データを保全して再検証
troubleshooting/cluster|Cluster ノードの状態異常|最初に異常が発生したノードとサービス復帰の基準を確認
{{< /dbms-cards >}}

## 特定の SQL だけが失敗する場合 {#when-only-certain-sql-statements-fail}

| 症状 | 最初に確認する項目 |
|---|---|
| SQL 要求、バインド、日付、ページ条件のエラー | [エラー番号別の診断](/ja/dbms/troubleshooting/troubleshooting/#diagnose-sql-execution) |
| `ROLLBACK` 後も行が残る | [DDL 直前のコミット](/ja/dbms/tables/transaction/transaction/#ddl90) |
| TAG または LOOKUP の UPDATE・DELETE が失敗 | [TAG の変更条件](/ja/dbms/tables/tag/constraints-errors-troubleshooting/) · [LOOKUP の条件](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/) |
| `ERR-02392` で再帰探索が失敗 | [初期項と再帰項の入力制限](/ja/dbms/reference/error-codes/#recursive-input) |

<a id="dfe--copy"></a>

### ファイル転送のエラー {#file-transfer-error}

{{< dbms_since "v9.0.0" >}}

[PUT · GET · COMPLETION_UNKNOWN](/ja/dbms/stage/transfer-errors/#unknown)

[ファイルのエクスポート](/ja/dbms/sql/syntax/copy-syntax/#copy-to)が `COMPLETION_UNKNOWN` を返した場合は、先にリモートオブジェクトの有無と内容を確認します。結果を確認せずに同じ要求を再送すると既存のアップロードと競合する場合があります。[リモート出力のエラーと対処方法](/ja/dbms/files/export/troubleshooting/)を参照してください。

## 原因がすぐにわからない場合 {#when-the-cause-is-unclear}

{{< dbms-path "診断順序" "症状と時刻を記録" "最初の失敗段階を確認" "原因に 1 つずつ対処" "同じ条件で再確認" >}}

本番サーバーを再起動する前に、**最初に失敗した時刻とタイムゾーン、最後に成功した時刻、エラーコード全体** を記録してください。複数の装置が同時に停止したか、特定の収集プログラムやタグだけに問題があるかも確認します。

サーバーホストで `machadmin -e` の応答を確認します。既定のログは `$MACHBASE_HOME/trc/machbase.trc` です。実際のインストール環境のログパスを確認し、[段階別の診断手順](/ja/dbms/troubleshooting/troubleshooting/)に従って障害前後の記録を比較してください。対処後は問題が起きたアカウントと入力で再確認し、正常化を判断した根拠と再発防止策を記録します。
