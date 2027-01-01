---
type: dbms
title: アーキテクチャ
weight: 40
toc: true
description: 機器で 1 件のデータが発生してから、画面や報告書に表示されるまでの流れをたどります。
---

{{< dbms-figure "edge" >}}

## 要求の処理経路 {#how-a-request-travels-through-machbase}

{{< dbms-cards >}}
architecture/standard|現場のサーバー 1 台で運用|接続、SQL 実行、ストレージの役割
architecture/cluster|分散構成|Broker、Warehouse、Coordinator、Deployer、Lookup の役割
architecture/storage|ストレージと実行計画|読み取るブロックとインデックス候補、ソート負荷の関係
architecture/visibility|入力直後の照会|送信完了、保存、照会経路、コミットの違い
architecture/resources|メモリーとディスク|キャッシュ、ソート、保存期間、バックアップ用の容量を見積もります。
architecture/recovery|復旧できる範囲|データ損失の可能性がある期間と復旧時点を確認します。
{{< /dbms-cards >}}

構成図は論理的な役割を示します。アプリケーションの動作が内部ファイル名や処理順序に依存しないようにしてください。詳しくは[テーブルごとの特性](/ja/dbms/tables/)と[サポート範囲](/ja/dbms/reference/support-scope-constraints/)を参照してください。

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[個人・Internal・External](/ja/dbms/stage/) はインスタンスで管理され、USE で DB を切り替えても維持されます。テーブル権限と直接アクセスの DIRECTORY・ENDPOINT 権限は選択した DB で確認します。

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` は [machsql の PUT・GET](/ja/dbms/reference/command-line-tools/machsql/#transfer-paths) では**クライアント**、[ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/#paths) では **DB サーバー**のパスです。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)
