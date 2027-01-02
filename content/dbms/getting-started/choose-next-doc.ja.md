---
type: dbms
title: 作業別の学習ガイド
weight: 95
toc: true
description: センサー収集、CSV の検査、アプリ開発、障害対応など、担当する作業に合ったページから読み始めてください。
aliases:
  - /dbms-9.0/getting-started/choose-next-doc/
---

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)

{{< dbms_since >}}

## すぐに試せる実習 {#hands-on-exercises}

{{< dbms-cards >}}
getting-started/first-sensor|温度センサーから始める|タグ名と測定時刻で最初のデータを保存します。
getting-started/first-file|テーブルを作る前に CSV を開く|サーバー上のファイルの列と値を SQL で確認します。
ingestion/validate-load|ファイル内のエラー行を探す|検証結果から不正な値と重複キーを調べ、必要な行だけを再処理します。
getting-started/first-query|最新の測定値と変化量を求める|同じセンサーの測定履歴を比較します。
getting-started/first-python|Python から照会する|プログラムで接続し、照会結果を処理します。
cookbook|業務の実例を試す|設備停止、欠測値、使用量計算、文書検索の例から選びます。
{{< /dbms-cards >}}

## 設計前に確認すること {#questions-to-answer-before-designing}

温度センサーを 2 台設置したとします。片方は毎秒、もう片方は 10 秒ごとに温度を送信します。どのように記録を比較するかは、知りたいことによって変わります。

| 必要な情報 | 先に決めること | 次に読むページ |
|---|---|---|
| 現在と 1 時間前の温度 | 同じ対象の履歴を蓄積するか、最新の状態だけを残すか | [テーブルの選択](/ja/dbms/schema-design/)、[TAG](/ja/dbms/tables/tag/)、[VOLATILE](/ja/dbms/tables/volatile/) |
| 設備が停止したときの直前の温度 | 発生時刻と受信時刻のどちらで結合するか | [LOG](/ja/dbms/tables/log/)、[停止直前の状態](/ja/dbms/cookbook/before-stop/) |
| 2 台のセンサーの温度差 | 同じ時刻の値がないとき、直前の値、最も近い値、補間値のどれを許容するか | [時系列 JOIN の選択](/ja/dbms/query/joins/) |
| 1 か月分の記録を 1 枚のグラフに表示 | 区間ごとの統計を計算するか、元の観測点から一部を選ぶか | [SAMPLE BY](/ja/dbms/query/sample/), [SUBSAMPLE](/ja/dbms/query/subsample/) |
| 遅延到着と重複入力 | 訂正可能な範囲と重複を判定するキー | [変更ポリシー](/ja/dbms/schema-design/alter-data-mutation-policy/)、[入力方法](/ja/dbms/ingestion/) |
| 設備別の月次集計と事故の再現 | 元データと集計データをそれぞれいつまで保持するか | [ROLLUP](/ja/dbms/tables/rollup/)、[保存ポリシー](/ja/dbms/operations/admin/policy-data-retention/) |

## 次に読む文書 {#next-paths}

| 作業 | 最初に読むページ | 併せて確認すること |
|---|---|---|
| 保存と照会の仕組みを理解する | [基本概念](/ja/dbms/concepts/) | [ストレージと SQL 実行の仕組み](/ja/dbms/architecture/storage/) |
| マスターデータと作業履歴を管理する | [LOOKUP](/ja/dbms/tables/lookup/) | [TRANSACTION](/ja/dbms/tables/transaction/) |
| サーバーのファイルを照会し結果を出力する | [ファイルの直接照会](/ja/dbms/files/read/) | [ファイルに保存](/ja/dbms/files/export/) |
| アプリケーションから入力・クエリを行う | [接続方式の選択](/ja/dbms/connect/selection-integration-method/) | [SDK 対応表](/ja/dbms/connect/sdk-support-scope/) |
| SQL の作成時や実行時のエラーを調べる | [SQL リファレンス](/ja/dbms/sql/) | [エラー番号一覧](/ja/dbms/reference/error-codes/) |
| 設備文書を検索し、根拠に基づいて回答する | [AI とベクトル検索](/ja/dbms/ai-search/) | [設備資料の検索](/ja/dbms/cookbook/manual-search/) |
| 運用、バックアップ、権限を設定する | [運用とデプロイ](/ja/dbms/operations/) | [バックアップと復旧](/ja/dbms/operations/admin/backup-restore-mount/)、[アカウントと権限](/ja/dbms/operations/security/) |
| 入力・照会の遅延や障害を調査する | [トラブルシューティング](/ja/dbms/troubleshooting/) | [性能チューニング](/ja/dbms/operations/tuning/) |

## 実環境に適用する前に {#before-using-your-own-data}

1. 使用中のバージョンとエディションを確認します。Machbase 9.0 の時系列拡張 SQL、DFQ、AI ベクトル検索の実習は Standard Edition を使います。Cluster Edition は[エディション別対応表](/ja/dbms/reference/support-scope-constraints/edition/)で対象範囲を確認してください。
2. 少量の代表データを入力し、頻繁に使うクエリの結果を確認します。再起動後も必要な履歴と、再作成できる状態を分けて考えます。
3. 実際の入力速度、照会の遅延、保存容量を測定し、収集方法、インデックス、集計、保存ポリシーを調整します。
