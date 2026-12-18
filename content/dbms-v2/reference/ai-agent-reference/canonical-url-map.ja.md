---
type: dbms-v2
title: "作業別の参照先 URL"
weight: 20
toc: true
original: /ja/dbms/reference/ai-agent-reference/canonical-url-map/
description: "改訂前の統合版と v2 レビュー版のパスを混同しないよう、ページ名と基準の URL を照合します。"
nextstep: reference/ai-agent-reference/llms-txt
---

{{< dbms_since >}}

v2 で読んだ内容をほかの人に伝えるには、以下の表で **公開統合版の同じトピック** を探します。先頭の列は現在の日本語版 v2 のページに移動します。最後の列は公開統合版のパスです。掲載または引用するリンクは対象言語の[ページ索引](/ja/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-index)の `url` で確認してください。

たとえば、COPY を説明する 2 つのパスは次のように使い分けます。

| 用途 | アドレス |
|---|---|
| v2 で読み比べる | [COPY 構文](/ja/dbms-v2/sql/syntax/copy-syntax/) |
| 公開統合版から引用する | `https://docs.machbase.com/ja/dbms/reference/sql/syntax/copy-syntax/` |

v2 のパスから `-v2` だけを取り除くと `reference` が抜けるため、元のページにたどり着けません。ページ上部に **従来版と比較** があれば、リンク先で対象バージョンと内容を直接照合します。新しく作成した実習には対応する単独の原文がない場合があります。その場合は[トピック別マップ](/ja/dbms-v2/reference/manual-map/)で機能を探し、公開ページで実際に説明している内容だけをそのページの記載として引用してください。

## はじめにと基本概念 {#getting-started-and-concepts}

| v2 で読む | 質問例 | 公開統合版のパス |
|---|---|---|
| [DBMS マニュアル](/ja/dbms-v2/) | サーバーのユーザーマニュアルはどこから読み始めますか。 | `/ja/dbms/` |
| [はじめに](/ja/dbms-v2/getting-started/) | 接続を切り替えずに最初の検索を試せますか。 | `/ja/dbms/getting-started/` |
| [基本概念](/ja/dbms-v2/concepts/) | エディションとノードの役割はどう違いますか。 | `/ja/dbms/core-concepts/` |
| [インストールとアップグレード](/ja/dbms-v2/operations/install/) | 既存データを移行するとき、何を保管しますか。 | `/ja/dbms/installation-deployment-upgrade/` |
| [テーブルタイプの選択](/ja/dbms-v2/schema-design/) | 装置の履歴と基準値はどこに分けて保存しますか。 | `/ja/dbms/data-modeling-table-design/` |

## テーブルと分析 {#tables-and-analytics}

| v2 で読む | 質問例 | 公開統合版のパス |
|---|---|---|
| [TAG](/ja/dbms-v2/tables/tag/) | 測定値と装置の属性をどう区別しますか。 | `/ja/dbms/tag-table-usage/` |
| [ROLLUP](/ja/dbms-v2/tables/rollup/) | 過去のデータを訂正したあと、集計をどう再計算しますか。 | `/ja/dbms/tag-rollup-usage/` |
| [LOG](/ja/dbms-v2/tables/log/) | サーバーが行を受信した時刻をどう確認しますか。 | `/ja/dbms/log-table-usage/` |
| [TRANSACTION](/ja/dbms-v2/tables/transaction/) | 2 行の変更をまとめて取り消すにはどうしますか。 | `/ja/dbms/rdb-table-usage/` |
| [LOOKUP](/ja/dbms-v2/tables/lookup/) | 装置コードごとに基準値を検索するにはどうしますか。 | `/ja/dbms/lookup-table-usage/` |
| [DFQ](/ja/dbms-v2/files/read/) | ファイルをロードする前に内容を読むにはどうしますか。 | `/ja/dbms/dfq/` |
| [DFE](/ja/dbms-v2/files/export/) | 検索結果を新しいファイルに保存するにはどうしますか。 | `/ja/dbms/dfe/` |
| [COPY](/ja/dbms-v2/sql/syntax/copy-syntax/) | 入力列の選択と名前によるマッピングはどう違いますか。 | `/ja/dbms/reference/sql/syntax/copy-syntax/` |
| [VOLATILE](/ja/dbms-v2/tables/volatile/) | 再起動後に再投入できる値はどこに置きますか。 | `/ja/dbms/volatile-table-usage/` |

<a id="development-operations-and-reference-ref"></a>

## 開発・運用・リファレンス {#development-operations-and-reference}

| v2 で読む | 質問例 | 公開統合版のパス |
|---|---|---|
| [SDK/API](/ja/dbms-v2/connect/) | ドライバーで結果を受け取るにはどうしますか。 | `/ja/dbms/development-tools-integration/` |
| [性能](/ja/dbms-v2/operations/tuning/) | 同じ条件での 2 回の実行をどう比較しますか。 | `/ja/dbms/performance-tuning/` |
| [運用と復旧](/ja/dbms-v2/operations/admin/) | どのサーバーにバックアップを復元しますか。 | `/ja/dbms/operations-configuration-recovery/` |
| [セキュリティ](/ja/dbms-v2/operations/security/) | ファイルとテーブルにどのような権限が必要ですか。 | `/ja/dbms/security-access-control/` |
| [トラブルシューティング](/ja/dbms-v2/troubleshooting/) | エラーを読んだら何から確認しますか。 | `/ja/dbms/troubleshooting/` |
| [SQL](/ja/dbms-v2/sql/) | どの句と引数を使えますか。 | `/ja/dbms/reference/sql/` |
| [設定](/ja/dbms-v2/reference/configuration/) | 設定値はいつ反映されますか。 | `/ja/dbms/reference/configuration/` |
| [システムカタログ](/ja/dbms-v2/reference/system-catalog/) | 現在の接続とテーブルの状態をどこで確認できますか。 | `/ja/dbms/reference/system-catalog/` |
| [対応範囲](/ja/dbms-v2/reference/support-scope-constraints/) | エディションごとにどの動作が異なりますか。 | `/ja/dbms/reference/support-scope-constraints/` |
| [エラーコード](/ja/dbms-v2/reference/error-codes/) | エラー番号の正確な意味は何ですか。 | `/ja/dbms/reference/error-codes/` |

## 機械可読の URL {#machine-readable-urls}

以下は公開サイト `https://docs.machbase.com` を基準にしたパスです。言語別の公開統合版で資料を探すときに使います。

| 出力 | 韓国語 | 英語 | 日本語 |
|---|---|---|---|
| 主要ページの目次 | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| 全文 | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| ページ単位の索引 | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

現在の日本語版 v2 を検索するには [v2 検索データ](/ja/dbms-v2/search.json)を使います。配列内の `url` は v2 のページを開くパスです。公開統合版から引用する URL とは分けて管理します。[ページの Markdown を開く方法](/ja/dbms-v2/reference/ai-agent-reference/llms-txt/#usage)も確認してください。
