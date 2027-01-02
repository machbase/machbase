---
type: dbms
title: 基本概念
weight: 30
toc: true
description: 1 行が何を表すか、時刻をどこで記録するか、元データをいつまで保存するかを決めます。
nextstep: schema-design
aliases:
  - /dbms/core-concepts/
  - /dbms-9.0/core-concepts/
---

**時系列データ**は、同じ対象の観測値を時刻とともに記録したものです。35°C という 1 件だけではその瞬間の状態しか分かりません。同じモーターの値を時刻順に並べると、いつからどの程度の速さで上昇したかが分かります。

測定値と一緒に残す情報は分析の目的で変わります。機器番号でモーターを区別し、時刻を手掛かりに警報や作業履歴と結び付けます。

{{< dbms_since >}} テーブルと時間モデルの基本的な考え方は 8.5 の環境にも適用できます。

## モーターの記録 1 行から始める {#start-with-a-single-motor-reading}

`motor-A, 2026-01-01 10:00:10, 35` という行を受信しました。35 の単位が摂氏なのか、時刻が測定時刻なのか送信時刻なのかが分からなければ、ほかの記録と正しく比較できません。

{{< dbms-figure "model" >}}

| 決めること | 例 | 関連ページ |
|---|---|---|
| 1 行でどの事実を記録するか | 特定の時刻における 1 台のモーターの温度 | [行の意味と時間モデル](/ja/dbms/concepts/concepts/) |
| 履歴を残すか、現在の状態を上書きするか | 温度の履歴と直近の接続状態 | [テーブルの選び方](/ja/dbms/tables/) |
| 遅れて届いた値をどう扱うか | 9 時 59 分の測定値が 10 時 1 分に到着 | [入力と照会のタイミング](/ja/dbms/architecture/visibility/) |
| 毎日繰り返し見る値は何か | 時間平均、瞬間最大値、グラフの変化 | [集計とダウンサンプリングの違い](/ja/dbms/concepts/features-concepts/) |
| 元データの復元が必要か | 発生から 30 日以上たったアラームの原因調査 | [保存ポリシー](/ja/dbms/operations/admin/policy-data-retention/)と[バックアップ](/ja/dbms/operations/admin/backup-restore-mount/) |
| どの環境で実行するか | 現場のサーバー 1 台、中央の複数ノード | [エディションの選択](/ja/dbms/concepts/concepts-edition/) |

時刻と識別子が決まったら、[スキーマ設計](/ja/dbms/schema-design/)で列を選びます。ディスク、インデックス、実行の流れは[アーキテクチャ](/ja/dbms/architecture/)を参照してください。

<a id="dfe--copy"></a>

{{< dbms_since "v9.0.0" >}} Linux、macOS、Windows の Standard Edition では、分析結果を
[ファイルに出力](/ja/dbms/files/export/)して保管できます。Parquet には Arrow、HDF5 には HDF5 ライブラリ、リモート保存には libcurl など、必要な構成要素が導入済みか確認してから [`COPY TO FILE`](/ja/dbms/sql/syntax/copy-syntax/) を実行します。

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[個人・Internal・External](/ja/dbms/stage/) はインスタンスで管理され、USE で DB を切り替えても維持されます。テーブル権限と直接アクセスの DIRECTORY・ENDPOINT 権限は選択した DB で確認します。

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` は [machsql の PUT・GET](/ja/dbms/reference/command-line-tools/machsql/#transfer-paths) では**クライアント**、[ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/#paths) では **DB サーバー**のパスです。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)
