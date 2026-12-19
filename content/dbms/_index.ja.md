---
type: dbms
title: "Machbase DBMS 9.0 · 産業用データベース技術ガイド"
weight: 30
toc: false
outputs:
- html
- rss
- markdown
- dbmssearch
description: "設備の測定履歴と作業記録に合うテーブルを選び、SQL で検索します。単体サーバーの導入から運用、バックアップ、復旧までを扱います。"
aliases:
  - /dbms-9.0/
---

{{< dbms-start >}}

## 現場の作業から始める {#start-with-a-task-on-the-factory-floor}

{{< dbms-cards >}}
getting-started|導入と最初のクエリ|単体サーバーに接続して最初の行を確認します。
schema-design|データモデリング|測定値、警報、部品、作業指示に適したテーブルを選びます。
sql|SQL 文法と関数|データ型、構文図、関数の使用例を探します。
ingestion|入力と検証|INSERT、Append、ファイル一括入力を使い分けます。
query|時系列分析|イベント直前の値、最近傍の実測値、補間値を比較します。
operations|運用と復旧|構成、監視、バックアップ、復旧の手順を確認します。
{{< /dbms-cards >}}

センサー履歴、イベント、作業指示、保守文書を扱う産業用データベースです。
単体で導入する場合は[インストール](/ja/dbms/operations/install/)と[最初の SQL](/ja/dbms/getting-started/quick-start/)から始めます。
[ポンプ振動 8 件の演習](/ja/dbms/getting-started/pump/)は DBMS 単体で実行できます。
同じデータを可視化するには [Neo の活用ガイド](/ja/neo/getting-started/first-dashboard/)を開きます。

[SQL でファイルを読む](/ja/dbms/files/) · [保守文書と設備の関係を検索する](/ja/dbms/ai-search/) · [バックアップと復旧](/ja/dbms/operations/admin/backup-restore-mount/)

## モーターが停止したとき、何を確認しますか？ {#what-happened-when-the-motor-stopped}

午前 10 時、生産ラインでモーターの停止アラームが鳴りました。設備担当者が必要とするのは、停止直前の温度、振動波形、直近の整備内容、その機種の点検手順です。現場のエッジサーバーに記録を集めておくと、設備のそばでこれらの情報をまとめて確認できます。

{{< dbms-path "停止原因を調べる手順" "[アラーム時刻](/ja/dbms/tables/log/)" "[直前の温度](/ja/dbms/cookbook/before-stop/)" "[振動波形](/ja/dbms/cookbook/array-export/)" "[整備履歴](/ja/dbms/tables/transaction/)" "[点検手順書](/ja/dbms/cookbook/manual-search/)" >}}

[PRESS-07 の停止原因を調べる](/ja/dbms/getting-started/press-incident/) · [エッジで処理する理由](/ja/dbms/getting-started/edge-platform/) · [産業データの活用例 25 選](/ja/dbms/cookbook/)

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
