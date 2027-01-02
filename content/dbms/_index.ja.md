---
type: dbms
title: "Machbase DBMS 9.0 · 高性能リアルタイムデータベース技術ガイド"
weight: 30
toc: false
outputs:
- html
- rss
- markdown
- dbmssearch
description: "時系列、イベント、トランザクション、ファイル、ベクトルを扱う SQL と、単体サーバーの設計、導入、運用、バックアップ、復旧を説明します。"
aliases:
  - /dbms-9.0/
---

{{< dbms-start >}}

## 作業から探す {#start-with-a-task-on-the-factory-floor}

モーターの停止原因を調べるには、停止時刻を基準に直前の温度と振動を探します。テーブル設計、入力、照会の順に進むと一連の流れを学べます。運用中の方は以下から目的の作業を選べます。

{{< dbms-path "測定から原因の調査まで" "設備で測定" "行を保存" "期間を指定して照会" "警報の原因を調査" >}}

{{< dbms-cards >}}
getting-started|導入と最初のクエリ|単体サーバーに接続して最初の行を確認します。
schema-design|データモデリング|約定、サーバーログ、計測値に合うキーと時間軸を決めます。
sql|SQL 文法と関数|データ型、構文図、関数の使用例を探します。
ingestion|入力と検証|INSERT、Append、ファイル一括入力を使い分けます。
query|時系列分析|イベント直前の値、最近傍の実測値、補間値を比較します。
operations|運用と復旧|構成、監視、バックアップ、復旧の手順を確認します。
{{< /dbms-cards >}}

## 分野別 SQL 演習 {#sectors}

調べたい課題を選びます。各演習に表の作成、投入、分析、検証に使う SQL が含まれています。

{{< sector-cards >}}

[演習ファイル一式 ZIP](/assets/examples/all.zip) · [同じデータで Neo のダッシュボードを作成](/ja/neo/cookbook/)

単体で導入する場合は[インストール](/ja/dbms/operations/install/)と[最初の SQL](/ja/dbms/getting-started/quick-start/)から始めます。
[ポンプ振動 8 件の演習](/ja/dbms/getting-started/pump/)は DBMS 単体で実行できます。
同じデータを可視化するには [Neo の活用ガイド](/ja/neo/getting-started/first-dashboard/)を開きます。

[ファイルの共有と管理 · STAGE](/ja/dbms/stage/) · [ファイルの直接照会と出力 · DFQ/DFE](/ja/dbms/files/) · [保守文書と設備の関係を検索する](/ja/dbms/ai-search/) · [バックアップと復旧](/ja/dbms/backup/)

## モーターが停止したとき、何を確認しますか？ {#what-happened-when-the-motor-stopped}

午前 10 時、生産ラインでモーターの停止アラームが鳴りました。設備担当者が必要とするのは、停止直前の温度、振動波形、直近の整備内容、その機種の点検手順です。現場のエッジサーバーに記録を集めておくと、設備のそばでこれらの情報をまとめて確認できます。

{{< dbms-path "停止原因を調べる手順" "[アラーム時刻](/ja/dbms/tables/log/)" "[直前の温度](/ja/dbms/cookbook/before-stop/)" "[振動波形](/ja/dbms/cookbook/array-export/)" "[整備履歴](/ja/dbms/tables/transaction/)" "[点検手順書](/ja/dbms/cookbook/manual-search/)" >}}

[PRESS-07 の停止原因を調べる](/ja/dbms/getting-started/press-incident/) ·
[エッジで処理する理由](/ja/dbms/getting-started/edge-platform/) · [SQL 演習 32 件](/ja/dbms/cookbook/)

## 運用とトラブルシューティング {#operations-and-troubleshooting}

{{< dbms-cards >}}
operations|サービスを運用する|導入前の確認、監視、バックアップと復元、権限管理を行います。
troubleshooting|症状から原因を探す|接続失敗、行の欠落、時刻のずれ、エラー番号から原因を調べます。
reference|システムリファレンス|設定名、仮想テーブル、管理ツール、機能の対応範囲を確認します。
{{< /dbms-cards >}}

## 以前のバージョンをお使いの方へ {#using-an-earlier-release}

このマニュアルでは **8.5、8.7、9.0** の機能と使用例を扱います。バージョン表示は各機能のサポート開始時点を示します。8.5 より前から利用できる機能には、対象範囲の先頭である 8.5.0 を表示します。エディション別の対応状況も確認してください。

| 使用中の機能 | 対応バージョンと移行方法 |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [機能別の移行方法](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector と従来のストレージ設定 | {{< dbms_version_status "unsupported" "v9.0.0" >}} [収集プログラムと設定の移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[バージョン表示の見方](/ja/dbms/release-notes/) · [移行前の確認](/ja/dbms/whats-new/upgrade/) · [エディション比較](/ja/dbms/reference/support-scope-constraints/edition/) · [マニュアル全体の目次](/ja/dbms/reference/manual-map/)
