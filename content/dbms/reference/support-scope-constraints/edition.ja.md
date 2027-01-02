---
type: dbms
title: "エディション別の機能対応表"
weight: 10
toc: true
description: "使用するテーブルを選んでから、運用方法とエディションを決めます。"
aliases:
  - /dbms-9.0/reference/support-scope-constraints/edition/
---

{{< dbms_since >}}

エディションを選ぶ前に、**運用に欠かせない SQL と復旧方法** を列挙します。テーブルを作成できても、そのテーブルで必要な検索や管理操作をすべて実行できるとは限りません。

| 現場の要件 | 最初に確認する組み合わせ |
|---|---|
| モーターの履歴を保存し、分単位の統計を繰り返し照会 | 両エディションの時間軸 TAG と基本 [ROLLUP](/ja/dbms/reference/support-scope-constraints/rollup/) を検討 |
| 指定した時間範囲の誤った測定値を訂正 | 8.7 以降の Standard の [TAG データ UPDATE](/ja/dbms/reference/support-scope-constraints/tag-data-update/) |
| 作業指示と在庫の変更をまとめて確定または取り消し | 8.7 以降の Standard の [TRANSACTION テーブル](/ja/dbms/reference/support-scope-constraints/rdb/) |
| アラーム時点の実測値を時間 JOIN で検索する、またはサーバー上のファイルを SQL で分析 | 9.0 Standard の[時系列 JOIN](/ja/dbms/query/joins/) と [READ](/ja/dbms/files/read/) |
| 時系列データを複数のストレージグループに分散 | [Cluster のノードの役割](/ja/dbms/architecture/cluster/)と以下の機能制約を確認 |

**Standard** は 1 台のサーバーで処理します。[Express](/ja/dbms/operations/license/) を使う場合は機能対応表とは別に、ライセンスによるストレージとメモリの上限も確認してください。**Cluster** は役割が異なる複数のノードで保存と処理を分担します。まず[インストール済みサーバーの確認](/ja/dbms/operations/install/validation-checklist/#version)で実際の接続先の `EDITION` を読み取ってください。

## Edition 別の機能比較 {#feature-comparison}

| 機能 | Standard | Cluster | 備考 |
|------|:--------:|:-------:|------|
| **テーブルタイプ** | | | |
| TAG テーブル | O | O | |
| LOG テーブル | O | O | |
| LOOKUP テーブル | O | O | |
| TRANSACTION テーブル | O | X | {{< dbms_since "v8.7.0" >}} Standard 専用 |
| VOLATILE テーブル | O | O | メモリ内の行は再起動後に再ロード。Cluster はノードごとの範囲を確認 |
| **データ管理** | | | |
| TAG 測定データの UPDATE | O | X | 8.7 以降。タグの選択と BASETIME 条件の両方が必要 |
| ROLLUP（基本） | O | O | |
| Custom ROLLUP | O | X | Cluster Edition では非対応 |
| ROLLUP_REBUILD | O | X | Cluster Edition では非対応 |
| **バックアップと復旧** | | | |
| 複数の論理データベース | O | X | {{< dbms_since "v8.7.0" >}} DB ごとの CPU・メモリ・ディスク割り当て上限は提供なし |
| BACKUP DATABASE | O | O | |
| [DISK + S3](/ja/dbms/backup/) · MOUNT TABLE · BACKUP POLICY | O | X | 9.0 Standard 統合バックアップ |
| BACKUP TABLE | O | O | |
| MOUNT DATABASE | O | X | Cluster Edition では非対応 |
| UMOUNT DATABASE | O | X | Cluster Edition では非対応 |
| machadmin -r による復元 | O | X | オフラインでのインスタンス復元 |
| RESTORE DATABASE | O | X | 8.7 以降、対応する単一論理 DB イメージの復元 |
| **9.0 分析と検索** | | | |
| 時系列分析 SQL（時間 JOIN、LATEST ON、SAMPLE BY、SUBSAMPLE、WITH SOURCE） | O | X | Cluster Edition では非対応 |
| [STAGE · ファイル共有と管理](/ja/dbms/stage/storage/#changes) | O | X | インスタンス全体で所有者ごとに登録。操作は保存先に依存 |
| DFQ ファイル直接照会（`READ()`） | O | X | DB サーバーからアクセスできる入力が必要 |
| `VALIDATE` と `COPY ... FROM FILE` | O | X | 入力元の読み取り権限と対象テーブルの挿入権限を確認 |
| `COPY (SELECT ...) TO FILE` | O | X | 入力クエリと出力先の権限を確認 |
| VECTOR タイプとベクトル・キーワード・Hybrid 検索 | O | X | Cluster Edition では非対応。TRANSACTION テーブルを使用 |
| 再帰 SQL（`WITH RECURSIVE`） | O | X | Cluster Edition では非対応 |
| **拡張性と HA** | | | |
| 水平スケーリング | X | O | Warehouse ノードの追加で拡張 |
| HA（高可用性） | X | O | Broker/Warehouse の冗長化 |
| AUTH KEY 認証 | O | O | Standard は 8.5.3、Cluster は 8.5.0 以降。ドライバー別の署名方式を確認 |

## Cluster Edition の制約の概要 {#cluster-edition-constraints}

上の表で `BACKUP` が両エディションとも O でも、`MOUNT` と `machadmin -r` は Standard 専用です。Cluster の[ノード復旧](/ja/dbms/troubleshooting/cluster/)と [Standard のイメージ復元](/ja/dbms/reference/support-scope-constraints/backup-mount/)を区別してください。

- 複数の文にまたがる **業務上の変更** をまとめて確定・取り消しする必要がある場合は、Standard の TRANSACTION テーブルまたは別の業務 DB で処理します。Cluster の LOG と TAG にこのトランザクションは適用できません。
- **VOLATILE テーブル** の行は保存したノードのメモリにあります。アプリの接続先 Broker や要求の経路が変わった場合に見える行と、再起動後の[再ロード手順](/ja/dbms/tables/volatile/operations-lifecycle/)を確認してください。
- Cluster では **MOUNT と UMOUNT** によるバックアップの接続と解除に対応していません。
- **Custom ROLLUP** の作成と **ROLLUP_REBUILD** は Standard 専用です。
- **時系列分析 SQL** のうち、時間 JOIN、`LATEST ON`、`SAMPLE BY`、`SUBSAMPLE`、出典追跡構文は Standard Edition 専用です。
- **ファイル検索** で `READ()` を使ってサーバーファイルを直接読み取る機能は Standard 専用です。
- **文書検索** の VECTOR 型と BM25、HNSW、IVF インデックスは Standard の TRANSACTION テーブルで使います。LOG の [KEYWORD インデックス](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)を使う単語検索と区別してください。
- Machbase 9.0 Standard Edition では初期項と再帰項が読み取れるのは TRANSACTION テーブルです。後続の非再帰 CTE や最後の SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。

## Edition の選択基準 {#choosing-an-edition}

| 要件 | 推奨 Edition |
|-----------|-------------|
| 単一サーバーのスループットと保存容量で運用できるワークロード | Standard Edition |
| 単一サーバーを超える水平スケーリングが必要なワークロード | Cluster Edition |
| 複製グループでノード障害に備える | Cluster Edition。複製状態とアプリの再接続・再試行は個別に検証 |
| TRANSACTION テーブルまたは MOUNT 機能が必要 | Standard Edition |
| リアルタイムの収集量が単一サーバーの容量を超え、ノードの追加が必要 | Cluster Edition |
