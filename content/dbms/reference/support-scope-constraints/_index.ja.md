---
type: dbms
title: "機能の対応範囲と制約"
weight: 80
toc: true
description: "バージョン、エディション、対象テーブル、クライアントを順に照合し、利用できる機能を判断します。"
aliases:
  - /dbms/reference/support-scope-constraints/limitations-functions/
  - /dbms-9.0/reference/support-scope-constraints/
  - /dbms-9.0/reference/support-scope-constraints/limitations-functions/
---

**対応範囲**は機能を使えるバージョン、エディション、テーブルの種類などの組み合わせです。**制約**はその環境でも守る必要がある条件です。例えばバックアップをマウントできるかどうかは作成時の対象範囲によって変わります。

{{< dbms-path "確認の順序" "[サーバーのバージョン](/ja/dbms/release-notes/)" "[エディション](/ja/dbms/reference/support-scope-constraints/edition/)" "[テーブル](/ja/dbms/reference/support-scope-constraints/table-types-type/)" "[SDK](/ja/dbms/connect/sdk-support-scope/)" >}}

{{< dbms_since >}}

「対応」の表示を見つけたら、**どのサーバーで、どのテーブルに、どの操作を行うか** まで確認してください。アカウント権限を追加しても、エディションやテーブルでサポートされない操作は実行できません。

| 今確認すること | 最初に見るページ | 次の判断 |
|---|---|---|
| 8.5 または 8.7 のデータとアプリを 9.0 に移行 | [ストレージと META](#upgrade-check) | 物理ファイルの互換性と [SDK の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)を個別に確認 |
| 誤った TAG 測定値の訂正 | [エディション](/ja/dbms/reference/support-scope-constraints/edition/) | [タグ、時刻範囲、SET の対象](/ja/dbms/reference/support-scope-constraints/tag-data-update/)を確認してから[集計の再構築](/ja/dbms/reference/support-scope-constraints/rollup/)を検討 |
| 検索はできるが入力や変更は拒否される | [テーブル別の対応範囲](/ja/dbms/reference/support-scope-constraints/table-types-type/) | 対応している操作なら[現在の DB と対象別の権限](/ja/dbms/reference/support-scope-constraints/privileges/)を確認 |
| 過去のデータを一時的に開いて照合 | [バックアップイメージの種類](/ja/dbms/reference/support-scope-constraints/backup-mount/#image-type) | 目的に応じて読み取り専用マウントとサービス復元の手順から選択 |

### 移行作業の出発点 {#upgrade-check}

たとえば 8.7 クライアントが 9.0 サーバーに接続できても、そのサーバーで 8.7 の物理バックアップを開くことはできません。[バージョン別の形式](/ja/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)を照合し、[論理エクスポートと再ロード](/ja/dbms/operations/install/upgrade/#storage-format-migration)を計画してください。

## このセクションの構成 {#pages}

| ページ | 内容 |
|--------|------|
| [エディション別の機能対応表](/ja/dbms/reference/support-scope-constraints/edition/) | Standard と Cluster の機能比較 |
| [テーブルタイプ別機能サポート表](/ja/dbms/reference/support-scope-constraints/table-types-type/) | TAG / LOG / LOOKUP / VOLATILE / TRANSACTION のサポート機能 |
| [SDK 別機能サポート表](/ja/dbms/connect/sdk-support-scope/) | JDBC、Python、Go、.NET、Node.js のサポート範囲 |
| [ROLLUP の対応範囲](/ja/dbms/reference/support-scope-constraints/rollup/) | エディションとテーブルの種類別の ROLLUP 対応範囲 |
| [バックアップ/マウントサポート表](/ja/dbms/reference/support-scope-constraints/backup-mount/) | BACKUP / MOUNT 機能の Edition 別サポート可否 |
| [権限別機能サポート表](/ja/dbms/reference/support-scope-constraints/privileges/) | データベース権限とテーブル権限の一覧 |
| [TRANSACTION 機能サポート表](/ja/dbms/reference/support-scope-constraints/rdb/) | TRANSACTION テーブルのサポート SQL 機能と制約 |
| [バージョンと互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/) | サポート終了項目、動作が変わった構文、ストレージの互換性 |
| [サーバーと SDK の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) | サーバーと SDK のバージョンの組み合わせ別のサポート範囲 |
| [LOOKUP SQL/JSON サポート表](/ja/dbms/reference/support-scope-constraints/lookup-sql-json/) | LOOKUP テーブルの SQL/JSON サポート状況と制約 |
| [TAG データ UPDATE サポート表](/ja/dbms/reference/support-scope-constraints/tag-data-update/) | TAG UPDATE の条件と対象列のサポート状況 |

対応可否がはっきりしない場合は、インストールしたサーバーとドライバーのバージョン、エディション、テーブルの種類を一緒に記録してください。機能別のエラー診断は[トラブルシューティング](/ja/dbms/troubleshooting/)を参照してください。

## 表記規則 {#notation}

<a id="ai-vector-search-and-recursive-cte-ref"></a>

このセクションのサポート表では、次の記号を使用します。

| 記号 | 意味 |
|:----:|------|
| O | 表にある対象と条件で対応。別のテーブルやエディションには同じ条件をそのまま適用しない |
| X | 非対応 |
| △ | 条件付きで対応。該当する表の注記と詳細な制約を確認 |

たとえば LOG は `DELETE` に対応していますが、最も古い行から連続して削除します。一般的な `WHERE` 条件で特定装置の 1 行だけを選んで削除することはできません。


## AI ベクトル検索と再帰 CTE {#ai-vector-search-and-recursive-cte}

{{< dbms_since "v9.0.0" >}}

ベクトル、BM25、Hybrid 検索は Standard Edition の TRANSACTION テーブルを使用します。 Machbase 9.0 Standard Edition では初期項と再帰項が読み取れるのは TRANSACTION テーブルです。後続の非再帰 CTE や最後の SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。

- [検索方式とサポート条件](/ja/dbms/ai-search/getting-started/)
- [再帰 CTE のサポート範囲](/ja/dbms/sql/syntax/cte-syntax/#recursive-cte)
- [言語別の VECTOR 連携](/ja/dbms/ai-search/application-integration/)
