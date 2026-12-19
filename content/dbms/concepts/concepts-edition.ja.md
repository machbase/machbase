---
type: dbms
title: Standard と Cluster の選択
weight: 40
toc: true
description: ノード数を決める前に、必要なテーブルの種類、検索機能、障害時の動作を確認します。
aliases:
  - /dbms/core-concepts/concepts-edition/
  - /dbms-9.0/core-concepts/concepts-edition/
---

{{< dbms_since >}}

**1 つの現場**でモーターの履歴と整備作業を直接結合し、ファイルを照会する場合は、まず Standard の[単一サーバー構成](/ja/dbms/architecture/standard/)を検討します。複数ノードで時系列の保存と処理を分散する場合は [Cluster の役割](/ja/dbms/architecture/cluster/)に従って配置します。運用に必要な機能がそのエディションにあるか先に確認してください。

Express は Standard エンジンに[ライセンスとリソースのポリシー](/ja/dbms/operations/license/)を適用します。対応表の O は機能を利用できることを表します。容量やメモリーの制限は別に確認してください。

## Standard Edition と Cluster Edition の違い {#differences-between-standard-and-cluster-editions}

### Standard Edition {#standard-edition}

1 台の DBMS サーバーが SQL 処理とデータ保存を担います。分散ノード間の配備や通信を管理する必要がなく、開発や単一サーバーでの運用を始めやすい構成です。TRANSACTION テーブル、Restore、Mount など Standard 固有の機能が必要かも確認します。

単一サーバー構成だからといって、データ量が小さい必要はありません。入力量、クエリ負荷、保持期間がサーバーの CPU ・メモリ・ストレージの容量に収まるかを測定して判断します。

### Cluster Edition {#cluster-edition}

Coordinator、Deployer、Broker、Warehouse、Lookup の各ノードが役割を分担します。

| ノードタイプ | 役割 |
|---|---|
| Coordinator | クラスターメタデータとノード状態の管理 |
| Deployer | パッケージの配布とノード管理 |
| Broker | アプリケーションの SQL 接続とクエリ分配 |
| Warehouse | 時系列データの保存とクエリ実行 |
| Lookup | クラスターの参照データ処理 |

通常の SQL アプリケーションは Broker に接続します。管理ツールの接続先とポートは役割別に異なるため、SQL 接続先と管理接続先を区別します。

複数の Warehouse グループにデータを分散することと、同じグループ内でデータを複製することは目的が異なります。分散は容量・スループットの拡張、複製は障害対応に使います。ノード数、複製状態、クライアントの再接続、障害時の運用手順をまとめて設計する必要があります。

### 機能のサポート差 {#feature-support-differences}

次の表は **Machbase 9.0** を対象にしています。TRANSACTION は 8.7 から、時系列分析拡張、ファイルの直接照会、ベクトル検索とハイブリッド検索は 9.0 から該当エディションで利用できます。

| 確認項目 | Standard Edition | Cluster Edition |
|---|---|---|
| 主なデプロイ構成 | 単一 DBMS サーバー | 役割を分担する複数ノード |
| TRANSACTION テーブル | サポート | 非サポート |
| Restore ・ Mount | サポート | 非サポート |
| 時系列分析 SQL（時間 JOIN、SAMPLE BY、SUBSAMPLE） | サポート | 非サポート |
| DFQ によるファイルの直接照会（READ()） | サポート | 非サポート |
| AI ベクトル検索・ハイブリッド検索 | サポート | 非サポート |
| 容量・処理の拡張 | サーバーリソースとストレージ構成の拡張 | 分散グループとノード構成の拡張 |
| 障害対応の設計 | バックアップ・復旧手順、サーバー運用計画 | ノード・グループの複製と状態、接続・復旧手順 |

LOG ・ TAG ・ LOOKUP ・ VOLATILE、ROLLUP、Retention などの共通機能も、DML ・ DDL ・運用の細かい制約がすべて同じとは限りません。全体のサポート範囲は [Edition 別サポート](/ja/dbms/reference/support-scope-constraints/edition/)と [テーブルタイプ別サポート](/ja/dbms/reference/support-scope-constraints/table-types-type/)で確認します。

### 選択基準 {#selection-criteria}

1. 必要な機能を洗い出します。TRANSACTION テーブル、Restore、Mount、時系列分析 SQL、DFQ、AI ベクトル検索が必要な場合は、まず Standard Edition の対応範囲を確認してください。Cluster Edition はこれらの機能に対応していないため、Cluster による分散拡張と同時に求めることはできません。
2. 代表的な入力とクエリを実行します。データ型、同時接続数、クエリ範囲、保持期間を実業務に近づけ、単一サーバーの余力を確認します。
3. データ増加率と障害要件を考慮します。単一サーバーを超える分散が必要なら、Cluster のネットワーク、複製、ノード運用コストも評価します。
4. 障害シナリオを試験します。ノード監視があることと無停止で復旧できることは別です。復旧時間とアプリケーションの再接続・再試行動作を確認します。

運用中の Edition 変更も、サーバー数を増やすだけの作業ではありません。使用中の SQL ・ SDK と、データ移行・バックアップ・復旧方法の互換性を先に確認します。

## 関連文書 {#related-documentation}

- [ストレージと実行の構造](/ja/dbms/architecture/storage/)で処理の流れを説明します。
- [インストール・デプロイ・アップグレード](/ja/dbms/operations/install/)でデプロイ手順を説明します。
- [バージョンと互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/)でバージョン別のサポート範囲を確認します。
- [関係型業務モデルと時系列モデル](/ja/dbms/concepts/concepts/#differences-rdbms)でデータモデルの選択基準を説明します。
