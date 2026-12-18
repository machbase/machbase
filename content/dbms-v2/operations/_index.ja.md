---
type: dbms-v2
title: "運用とデプロイ"
weight: 140
toc: true
description: "サービス開始前の準備、日常の運用、障害対応に分けて必要な手順を探せます。"
---

{{< v2-photo "server" "複数のサーバーを管理するときは、ホスト名と実際のデータパスを一緒に記録し、バックアップ元と復元先を区別します。" >}}

## 運用段階ごとの手順 {#where-to-start-at-each-stage}

{{< v2-cards >}}
operations/install|新規インストールとアップグレード|Standard と Cluster の導入、接続テスト、アップグレード前の確認
operations/license|Express の使用容量の確認|使用量を 48、64、80 GiB の各基準と比較し、検索制限を解除
operations/admin|サーバーとデータベースの管理|稼働状態、ログ、設定、データの保持期間を確認
operations/security|アカウントと権限|ユーザーごとの権限、ファイルへのアクセス、認証鍵の確認
operations/admin/backup-restore-mount|バックアップと復元|バックアップ範囲を決め、別の環境に復元して原本と照合
operations/tuning|書き込みと検索の負荷を切り分ける|対象期間、実行計画、メモリ配分を確認
{{< /v2-cards >}}

## 障害が発生した場合 {#if-a-service-fails}

| 症状 | 確認する順序 |
|---|---|
| SQL で検索できない | [起動と接続](/ja/dbms-v2/troubleshooting/server-connection/) → [Express の検索制限](/ja/dbms-v2/troubleshooting/express-3038/) |
| 取り込まれた行が想定より少ない | [入力方法とエラー](/ja/dbms-v2/troubleshooting/item/) → [最後の取り込み結果](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) |
| 検索だけが遅い | [実行計画](/ja/dbms-v2/operations/tuning/performance-query-tuning/) → [キャッシュの状態](/ja/dbms-v2/operations/tuning/cache-tuning-memory/) |
| 復元したテーブルが見つからない | [復元手順の点検](/ja/dbms-v2/troubleshooting/recovery-backup/) → [復元後の検証](/ja/dbms-v2/cookbook/check-restore/) |

[クラスタの運用](/ja/dbms-v2/operations/admin/cluster/)では、管理ノードに加え、実際に要求を処理するノードとレプリケーションの状態も確認してください。
