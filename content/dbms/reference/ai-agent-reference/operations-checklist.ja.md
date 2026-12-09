---
type: docs
title: '19.8.10 operations-checklist'
weight: 100
toc: true
aliases:
  - /dbms-8.9/reference/ai-agent-reference/operations-checklist/
---

{{< dbms_since >}}

運用に関する回答では[運用、設定、復旧](/dbms/operations-configuration-recovery/)の手順を
参照し、次の安全な順序に従います。

1. 症状、発生時刻、エラー全文、対象のデータベース・ノード・テーブルを特定します。
2. `machadmin -e`、関連する`V$`ビュー、ログで現在の状態を読み取り専用で確認します。
3. 正常動作と障害状態を区別し、変更が必要な根拠を提示します。
4. 変更対象、影響、ダウンタイム、ロールバック、成功条件を明記します。
5. ユーザーの承認範囲を確認し、1段階ずつ実行して結果を再確認します。

サーバー再起動、セッション終了、データ削除、設定変更、バックアップからの復元、
クラスターノードの変更を診断コマンドのように自動提案しないでください。
コマンドとSQLは該当する[運用の章](/dbms/operations-configuration-recovery/)で確認します。
