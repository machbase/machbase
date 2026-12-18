---
type: dbms-v2
title: Machbase V9 · エッジで稼働する産業用データプラットフォーム
weight: 0
toc: false
original: /ja/dbms/
outputs:
- html
- markdown
- v2search
cascade:
  excludeSearch: true
  sitemap:
    disable: true
excludeSearch: true
description: Machbase V9 は、センサーの履歴、停止アラーム、作業記録、保守文書を設備の近くでまとめて分析できる産業用データプラットフォームです。
---

{{< v2-start >}}

## 現場の作業から始める {#start-with-a-task-on-the-factory-floor}

{{< v2-cards >}}
getting-started|インストールと接続|環境に合った方法でインストールし、最初の 1 行を取得します。
schema-design|データに合うテーブルを選ぶ|センサーの履歴、アラーム、部品表、作業指示に合う構造を設計します。
ingestion|データを取り込む|連続して届く測定値の記録と、ファイルの一括取込を試します。
files|SQL でファイルを読む|CSV、Parquet、MCAP を直接照会し、別の形式で保存します。
query|時刻の異なるデータを結び付ける|イベント直前の値、最も近い実測値、補間値を比較します。
ai-search|保守文書と設備の関係を調べる|キーワード検索、ベクトル検索、再帰 SQL で根拠をたどります。
{{< /v2-cards >}}

## モーターが停止したとき、何を確認しますか？ {#what-happened-when-the-motor-stopped}

午前 10 時、生産ラインでモーターの停止アラームが鳴りました。設備担当者が必要とするのは、停止直前の温度、振動波形、直近の整備内容、その機種の点検手順です。現場のエッジサーバーに記録を集めておくと、設備のそばでこれらの情報をまとめて確認できます。

{{< v2-path "停止原因を調べる手順" "[アラーム時刻](/ja/dbms-v2/tables/log/)" "[直前の温度](/ja/dbms-v2/cookbook/before-stop/)" "[振動波形](/ja/dbms-v2/cookbook/array-export/)" "[整備履歴](/ja/dbms-v2/tables/transaction/)" "[点検手順書](/ja/dbms-v2/cookbook/manual-search/)" >}}

[PRESS-07 の停止原因を調べる](/ja/dbms-v2/getting-started/press-incident/) · [エッジで処理する理由](/ja/dbms-v2/getting-started/edge-platform/) · [産業データの活用例 25 選](/ja/dbms-v2/cookbook/)

## 運用とトラブルシューティング {#operations-and-troubleshooting}

{{< v2-cards >}}
operations|サービスを運用する|導入前の確認、監視、バックアップと復元、権限管理を行います。
troubleshooting|症状から原因を探す|接続失敗、行の欠落、時刻のずれ、エラー番号から原因を調べます。
reference|システムリファレンス|設定名、仮想テーブル、管理ツール、機能の対応範囲を確認します。
{{< /v2-cards >}}

## 以前のバージョンをお使いの方へ {#using-an-earlier-release}

このマニュアルでは **8.5、8.7、9.0** の機能と使用例を扱います。バージョン表示は各機能のサポート開始時点を示します。8.5 より前から利用できる機能には、対象範囲の先頭である 8.5.0 を表示します。エディション別の対応状況も確認してください。

| 使用中の機能 | 対応バージョンと移行方法 |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [機能別の移行方法](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector と従来のストレージ設定 | {{< dbms_version_status "unsupported" "v9.0.0" >}} [収集プログラムと設定の移行](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[バージョン表示の見方](/ja/dbms-v2/release-notes/) · [移行前の確認](/ja/dbms-v2/whats-new/upgrade/) · [エディション比較](/ja/dbms-v2/reference/support-scope-constraints/edition/) · [マニュアル全体の目次](/ja/dbms-v2/reference/manual-map/)
