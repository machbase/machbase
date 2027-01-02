---
type: dbms
title: "運用とデプロイ"
weight: 140
toc: true
description: "サービス開始前の準備、日常の運用、障害対応に分けて必要な手順を探せます。"
---

**デプロイ**ではサーバーをインストールし、保存先と接続方法を決めてサービスを開始します。**運用**ではその後も収集と照会が続いているかを確認し、負荷や障害に対処して復旧に備えます。

稼働しているサーバーを**インスタンス**と呼びます。Standard の 1 インスタンスで複数の論理 DB を管理できます。サービスアカウント、インストール先、ポートと実際のデータパスやログを照合すると、同じホストの別インスタンスを誤って操作するのを防げます。

{{< dbms-path "運用の流れ" "導入と設定" "起動と接続確認" "入力・照会の監視" "復旧訓練" >}}

{{< dbms-photo "server" "複数のサーバーを管理するときは、ホスト名と実際のデータパスを一緒に記録し、バックアップ元と復元先を区別します。" >}}

単体サーバーでは[起動と接続](/ja/dbms/operations/admin/server-database/)を確認し、
[保存先と設定](/ja/dbms/operations/admin/configuration/)を記録します。
[バックアップと復旧](/ja/dbms/backup/)後は[復元データの値](/ja/dbms/cookbook/check-restore/)を照合します。
収集や TQL ファイルについては [Neo の運用](/ja/neo/operations/)を参照してください。

投入経路の変更や復旧訓練の後は同じデータの件数と集計値を比較します。0 kW の記録は 1 件で、欠測した分は件数に入りません。

{{< sector-links "verify" >}}

## 運用段階ごとの手順 {#where-to-start-at-each-stage}

{{< dbms-cards >}}
operations/install|新規インストールとアップグレード|Standard と Cluster の導入、接続テスト、アップグレード前の確認
operations/license|Express の使用容量の確認|使用量を 48、64、80 GiB の各基準と比較し、検索制限を解除
operations/admin|サーバーとデータベースの管理|稼働状態、ログ、設定、データの保持期間を確認
operations/security|アカウントと権限|ユーザーごとの権限、ファイルへのアクセス、認証鍵の確認
backup|バックアップと復元|DISK、S3、整合性検証と自動実行
operations/tuning|書き込みと検索の負荷を切り分ける|対象期間、実行計画、メモリ配分を確認
{{< /dbms-cards >}}

## 障害が発生した場合 {#if-a-service-fails}

| 症状 | 確認する順序 |
|---|---|
| SQL で検索できない | [起動と接続](/ja/dbms/troubleshooting/server-connection/) → [Express の検索制限](/ja/dbms/troubleshooting/express-3038/) |
| 取り込まれた行が想定より少ない | [入力方法とエラー](/ja/dbms/troubleshooting/item/) → [最後の取り込み結果](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| 検索だけが遅い | [実行計画](/ja/dbms/operations/tuning/performance-query-tuning/) → [キャッシュの状態](/ja/dbms/operations/tuning/cache-tuning-memory/) |
| 復元したテーブルが見つからない | [復元手順の点検](/ja/dbms/troubleshooting/recovery-backup/) → [復元後の検証](/ja/dbms/cookbook/check-restore/) |

[クラスタの運用](/ja/dbms/operations/admin/cluster/)では、管理ノードに加え、実際に要求を処理するノードとレプリケーションの状態も確認してください。
