---
type: docs
title: 'Machbase DBMS 統合マニュアル'
weight: 30
toc: true
aliases:
  - /dbms-9.0/
---

このマニュアルでは、Machbase DBMS 8.5、8.7、9.0のインストール、テーブルの利用方法、
アプリケーション開発、運用、セキュリティ、SQL構文を説明します。

初めて利用する場合は、1章の SQL 演習を実行し、2章でデータモデルとストレージ・運用の原理を学びます。
システムを設計する場合は、4章のテーブル選択基準を確認してから、必要なテーブルの章に進んでください。
利用中の機能の正確な構文やサポート範囲は20章で確認できます。

## バージョンタグを確認する

既定の基準は8.5.0です。章とページの先頭に主な内容の基準バージョンを表示します。個別の機能や演習に必要なバージョンは、該当箇所のタグを確認してください。

8.5.0のタグには8.5より前から利用できた機能も含まれます。それ以降のタグは機能の最低対応バージョンを示します。

| タグ | このマニュアルの範囲で最初に対応したバージョン | 例 |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5.0以前 | [TAGテーブル](./tag-table-usage/overview-use-criteria/)、[LOGテーブル](./log-table-usage/overview-use-criteria/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0 | [数値ARRAY](./reference/sql/types/array/)、[LOOKUP・VOLATILEのAUTO_INCREMENT](./reference/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0 | [ウィンドウ関数の TEXT キー](./reference/sql/syntax/window-function-over-syntax/#text-partition)、[MCAP から JPEG と PNG を取り出す](./dfq/formats/mcap/#mcap-images)、[数値配列の保存と復元](./dfe/types/#numeric-arrays)、[READ による複数ファイルの照会](./dfq/multiple-files/#input-methods)、[S3 Parquet プレフィックス](./dfq/remote-read/s3/#s3-parquet-prefix)、[ベクトル検索](./ai-search-graphrag/), [データ型](./reference/sql/types/)、[タイムゾーン](./time-series-sql/time-zones/)、[DDL とトランザクション](./rdb-table-usage/transaction/#ddl90)、[9.0 への移行](./reference/support-scope-constraints/compatibility-version/#upgrade90) |

非対応の表示は、その項目が初めて使えなくなったバージョンを示します。旧環境の運用には該当バージョンの説明と例を参照してください。

- {{< dbms_version_status "unsupported" "v8.7.0" >}} [DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI](./reference/support-scope-constraints/compatibility-version/#removed-features-870)
- {{< dbms_version_status "unsupported" "v9.0.0" >}} [Collectorと旧ストレージの設定](./reference/support-scope-constraints/compatibility-version/#removed-features-900)

実行前に最小パッチバージョンとエディションを確認してください。[バージョンと互換性](./reference/support-scope-constraints/compatibility-version/)と[8.5のアーカイブ](../dbms-8.5/)も参照してください。

## マニュアルの構成

| 章 | タイトル | 内容 | 基準バージョン |
|----|------|------|---|
| 1 | [はじめに](./getting-started/) | 概要、接続確認、クイックスタート、基本コマンド | {{< dbms_since >}} |
| 2 | [基本概念](./core-concepts/) | テーブルタイプ、時間モデル、データ量の削減、Retention Policy、Edition | {{< dbms_since >}} |
| 3 | [インストール・デプロイ・アップグレード](./installation-deployment-upgrade/) | 事前準備、Standard Edition、Cluster Edition、アップグレード | {{< dbms_since >}} |
| 4 | [テーブルタイプの選択とスキーマ設計](./data-modeling-table-design/) | タイプの選択、スキーマ、変更ポリシー、モデリングパターン | {{< dbms_since >}} |
| 5 | [TAG テーブルの利用](./tag-table-usage/) | TAG 構造、メタデータ、入力、クエリ、補正、運用 | {{< dbms_since >}} |
| 6 | [TAG テーブルの ROLLUP](./tag-rollup-usage/) | ROLLUP の設計、作成、クエリ、再構築、運用、性能チューニング | {{< dbms_since >}} |
| 7 | [LOG テーブルの利用](./log-table-usage/) | LOG 構造、入力、テキスト検索 | {{< dbms_since >}} |
| 8 | [TRANSACTION テーブルの利用](./rdb-table-usage/) | TRANSACTION スキーマ、DML、トランザクション、JOIN、バックアップ・リストア | {{< dbms_since "v8.7.0" >}} |
| 9 | [LOOKUP テーブルの利用](./lookup-table-usage/) | 参照データ、PRIMARY KEY、JSON、一般的な述語を使う DML、JOIN | {{< dbms_since >}} |
| 10 | [VOLATILE テーブルの利用](./volatile-table-usage/) | インメモリテーブル、UPSERT、状態キャッシュ、再起動とデータ消失 | {{< dbms_since >}} |
| 11 | [AIベクトル検索とGraphRAG](./ai-search-graphrag/) | ベクトル・Hybrid検索、再帰SQL、根拠に基づく回答 | {{< dbms_since "v9.0.0" >}} |
| 12 | [DFQ(DIRECT FILE QUERY)](./dfq/) | ローカル・リモートファイルの直接照会、形式別オプション、元データの抽出 | {{< dbms_since "v9.0.0" >}} |
| 13 | [DFE(DIRECT FILE EXPORT)](./dfe/) | COPYでクエリ結果をローカルファイル、S3、HTTPSに保存 | {{< dbms_since "v9.0.0" >}} |
| 14 | [時系列分析SQL](./time-series-sql/) | 時間JOIN、最新値、サンプリング、ウィンドウ集計、出所の追跡 | {{< dbms_since "v9.0.0" >}} |
| 15 | [開発とアプリケーション連携](./development-tools-integration/) | 連携方式、共通概念、言語別SDK/API | {{< dbms_since >}} |
| 16 | [性能チューニング](./performance-tuning/) | クエリー、取り込み、キャッシュの調整 | {{< dbms_since >}} |
| 17 | [運用・設定・復旧](./operations-configuration-recovery/) | サーバー管理、バックアップ、Cluster運用 | {{< dbms_since >}} |
| 18 | [アカウント・権限・アクセス制御](./security-access-control/) | アカウント、権限、AUTH KEY、アクセス制御 | {{< dbms_since >}} |
| 19 | [トラブルシューティング](./troubleshooting/) | エラーの診断と解決 | {{< dbms_since >}} |
| 20 | [リファレンス](./reference/) | SQL構文、関数、設定、システムカタログ | {{< dbms_since >}} |
