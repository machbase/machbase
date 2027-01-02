---
type: dbms
title: "インストールとアップグレード"
weight: 10
toc: true
description: "新規導入か既存環境の更新かを確認し、環境に合った手順でインストールから SQL による動作確認まで進めます。"
nextstep: operations/install/pre-install-preparation
aliases:
  - /dbms/installation-deployment-upgrade/
  - /dbms-9.0/installation-deployment-upgrade/
---

{{< dbms_since >}}

**インストール**では起動に必要なプログラム、設定、データ保存先を用意します。**アップグレード**では既存データとアプリケーションを新しいバージョンに移行します。交換前に旧環境を復旧できるか、新バージョンで既存の保存形式を読めるかを確認します。

## インストール経路の選択 {#choose-an-installation-path}

**運用中の DB がある場合**は、ホームとデータの保存先を確認し、[アップグレード前の点検](/ja/dbms/operations/install/upgrade/)から始めてください。既存データのあるホームで新規インストール用の初期化コマンドを実行しないでください。

| 現在の環境 | 最初の作業 | 完了の目安 |
|---|---|---|
| サーバーが稼働済み | [インストールの検証](/ja/dbms/operations/install/validation-checklist/) | 接続先のバージョン、エディション、権限を確認 |
| Linux の単一サーバー | [Standard パッケージのインストール](/ja/dbms/operations/install/standard-edition/#linux-tarball) | DB を新規作成し、起動して SQL で接続 |
| Docker での実習 | [コンテナへのインストール](/ja/dbms/operations/install/standard-edition/#linux-docker) | データボリュームとホスト側の接続ポートを確認 |
| Windows の単一サーバー | [ZIP またはインストールウィザード](/ja/dbms/operations/install/standard-edition/#windows) | 実際のホームとサーバーの状態を確認 |
| 複数ノードへの分散保存とレプリケーション | [Cluster の構成](/ja/dbms/operations/install/cluster-edition/#overview) | Broker への接続、ノードの状態、レプリケーションを検証 |
| 8.7 から 9.0 へのデータ移行 | [ストレージ形式の変更](/ja/dbms/operations/install/upgrade/#storage-format-migration) | 論理エクスポートしたデータを新しい DB に取り込み、照合 |

{{< dbms_since "v8.5.0" >}} 8.5 のパッケージ名とインストール順序は [8.5 インストールガイド](/ja/dbms-8.5/getting-started/installation/)に従ってください。
記載のパッケージファイル名は一例です。実際のサーバーに合うエディション、バージョン、OS、CPU アーキテクチャを選択してください。

### 単一サーバーと複数ノードの選び方 {#one-server-or-multiple-nodes}

Standard Edition は 1 台のサーバーで SQL 処理と保存を行います。代表的な負荷で入力件数、保持期間、同時検索を確認します。TRANSACTION、Restore、Mount などを利用する場合は[エディション別の対応範囲](/ja/dbms/reference/support-scope-constraints/edition/)と照合してください。

Cluster Edition では Coordinator、Deployer、Lookup、Broker、Warehouse が役割を分担します。分散保存とレプリケーションを使うには、ノード間通信、複製の配置、障害時に残る処理能力も設計します。ノード数だけでは処理能力を予測しにくいため、実際のクエリとデータで試します。先に[エディションの違い](/ja/dbms/concepts/concepts-edition/)を確認してください。

### インストール前に区別する対象 {#distinguish-the-installation-components}

| 対象 | 確認事項 | よくある間違い |
|---|---|---|
| 配布パッケージ | バージョン、エディション、OS、CPU、実行ファイルとライブラリ | 別バージョンのパッケージで既存のストレージを開く |
| インストールホーム | `MACHBASE_HOME` と `conf/machbase.conf` | 異なるホームの実行ファイルと設定を組み合わせる |
| データ保存パス | `DBS_PATH` の実際の場所、空き容量、権限 | ホームだけをバックアップし、外部ストレージを取りこぼす |
| サーバーインスタンスとノード | プロセスの状態、ログ、接続先のアドレスとポート | 管理ポートにアプリから SQL 接続を試みる |
| 論理データベース | 接続先の DB 名、テーブル、ユーザー、権限 | 物理 DB の初期化と論理 DB の作成を混同する |

`machadmin -c` で新しいインスタンスのデータベースファイルを作成します。
{{< dbms_since "v8.7.0" >}} Standard Edition の `CREATE DATABASE` は、稼働中のインスタンスに
論理 DB を追加する際に使います。[複数データベースの運用](/ja/dbms/operations/admin/multi-database/)を参照してください。

## インストール手順 {#installation-sequence}

### Standard Edition {#standard-edition}

{{< dbms-path "単一サーバーの導入手順" "環境の確認" "パッケージの導入" "ホームと設定の確認" "初回作成と起動" "SQL による検証" >}}

1. [インストールの準備](/ja/dbms/operations/install/pre-install-preparation/)でパッケージ、実行ユーザー、ストレージ、ポートを確認します。
2. 上の表から導入方法を**一つ**選び、専用のホームと環境変数を用意します。
3. `PORT_NO` と `DBS_PATH` を確認します。別途ライセンスを適用する場合は[ライセンスのインストール](/ja/dbms/operations/install/pre-install-preparation/#license)を確認してください。
4. 選択した方法の手順に従って新規 DB を作成し、起動します。ウィザードやコンテナがすでに DB を作成している場合は初期化を繰り返さないでください。
5. [インストールの検証](/ja/dbms/operations/install/validation-checklist/)で接続、バージョン、ライセンス、SQL 実行を確認します。

### Cluster Edition {#cluster-edition}

{{< dbms-path "Cluster の導入手順" "ホストとノードの配置" "権限とポートの確認" "デプロイ方法の選択" "起動" "Broker とレプリケーションの確認" >}}

1. [共通の準備](/ja/dbms/operations/install/pre-install-preparation/)と[ノードごとの環境準備](/ja/dbms/operations/install/cluster-edition/#preparation-environment-cluster-edition)を済ませます。
2. 各ノードのホームと接続先、SQL・管理・ノード間通信用ポート、Warehouse のレプリケーショングループを決めます。
3. [machclusterctl による自動デプロイ](/ja/dbms/operations/install/cluster-edition/#machclusterctl)または[管理ツールを使う手動デプロイ](/ja/dbms/operations/install/cluster-edition/#manual-machcoordinatoradmin)を選びます。
4. クラスタを起動し、各ノードの目標状態と実際の状態を照合します。
5. [インストールの検証](/ja/dbms/operations/install/validation-checklist/)で Broker 経由の SQL 実行と各レプリケーショングループ内の同期を個別に確認します。グループが異なると保管するデータも異なる場合があります。

## アップグレード {#upgrade}

まず[対応するアップグレード経路](/ja/dbms/operations/install/upgrade/)を確認します。データ形式、SQL と SDK、設定、ライセンス、バックアップと復旧手順も点検します。新しいパッケージのサンプルで運用設定全体を上書きしないでください。

切り替え前後の代表的なクエリ結果と基準件数を記録します。切り戻しには前の実行ファイルと、そのバージョンで読めるデータと設定が必要です。隔離環境で実際に復元し、必要な時間を確認します。

## 次のステップ {#next-steps}

[10 分のクイックスタート](/ja/dbms/getting-started/quick-start/)で最初のデータを保存し、[スキーマ設計](/ja/dbms/schema-design/)で実務に合うテーブルを選びます。運用前に専用アカウント、入力エラー処理、保管とバックアップを準備し、[監視](/ja/dbms/operations/admin/diagnosis-observability/)、[性能調整](/ja/dbms/operations/tuning/performance-approach/)、[クラスタ運用](/ja/dbms/operations/admin/cluster/)での確認項目を決めます。
