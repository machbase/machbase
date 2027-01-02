---
type: dbms
title: "作業別の参照先 URL"
weight: 20
toc: true
description: "質問に合ったページを探し、HTML と Markdown の URL を確認します。"
nextstep: reference/ai-agent-reference/llms-txt
aliases:
  - /dbms-9.0/reference/ai-agent-reference/canonical-url-map/
---

{{< dbms_since >}}

読者にページを共有するときは **HTML の URL**、検索アプリに本文を取り込むときは
**Markdown の URL** を使います。各言語の[ページ索引](/ja/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-index)で、
`url` と `markdown_url` を確認できます。

たとえば、[COPY の構文](/ja/dbms/sql/syntax/copy-syntax/)に関する回答では、次のように使い分けます。

| 用途 | URL |
|---|---|
| 読者が構文と実行例を確認する | `https://docs.machbase.com/ja/dbms/sql/syntax/copy-syntax/` |
| 検索アプリに本文を取り込む | `https://docs.machbase.com/ja/dbms/sql/syntax/copy-syntax.md` |

以下の表でトピックを選ぶと該当ページが開きます。
以前の章番号から探すときは[マニュアルの全体図](/ja/dbms/reference/manual-map/)を参照してください。

## はじめにと基本概念 {#getting-started-and-concepts}

| トピック | 質問例 | ページのパス |
|---|---|---|
| [DBMS マニュアル](/ja/dbms/) | サーバーのユーザーマニュアルはどこから読み始めますか。 | `/ja/dbms/` |
| [はじめに](/ja/dbms/getting-started/) | 接続を切り替えずに最初の検索を試せますか。 | `/ja/dbms/getting-started/` |
| [基本概念](/ja/dbms/concepts/) | エディションとノードの役割はどう違いますか。 | `/ja/dbms/concepts/` |
| [インストールとアップグレード](/ja/dbms/operations/install/) | 既存データを移行するとき、何を保管しますか。 | `/ja/dbms/operations/install/` |
| [テーブルタイプの選択](/ja/dbms/schema-design/) | 装置の履歴と基準値はどこに分けて保存しますか。 | `/ja/dbms/schema-design/` |

## テーブルと分析 {#tables-and-analytics}

| トピック | 質問例 | ページのパス |
|---|---|---|
| [TAG](/ja/dbms/tables/tag/) | 測定値と装置の属性をどう区別しますか。 | `/ja/dbms/tables/tag/` |
| [ROLLUP](/ja/dbms/tables/rollup/) | 過去のデータを訂正したあと、集計をどう再計算しますか。 | `/ja/dbms/tables/rollup/` |
| [LOG](/ja/dbms/tables/log/) | サーバーが行を受信した時刻をどう確認しますか。 | `/ja/dbms/tables/log/` |
| [TRANSACTION](/ja/dbms/tables/transaction/) | 2 行の変更をまとめて取り消すにはどうしますか。 | `/ja/dbms/tables/transaction/` |
| [LOOKUP](/ja/dbms/tables/lookup/) | 装置コードごとに基準値を検索するにはどうしますか。 | `/ja/dbms/tables/lookup/` |
| [STAGE](/ja/dbms/stage/) | 共有ファイルをコピーまたは移動するには？ | `/ja/dbms/stage/` |
| [BACKUP](/ja/dbms/backup/) | 復元やマウントに必要な範囲は？ | `/ja/dbms/backup/` |
| [USER](/ja/dbms/stage/personal/) | 個人ファイルの保存先は？ | `/ja/dbms/stage/personal/` |
| [Internal](/ja/dbms/stage/internal/) | 一般利用者が共有するには？ | `/ja/dbms/stage/internal/` |
| [DFQ](/ja/dbms/files/read/) | ファイルをロードする前に内容を読むにはどうしますか。 | `/ja/dbms/files/read/` |
| [DFE](/ja/dbms/files/export/) | 検索結果を新しいファイルに保存するにはどうしますか。 | `/ja/dbms/files/export/` |
| [COPY](/ja/dbms/sql/syntax/copy-syntax/) | 入力列の選択と名前によるマッピングはどう違いますか。 | `/ja/dbms/sql/syntax/copy-syntax/` |
| [VOLATILE](/ja/dbms/tables/volatile/) | 再起動後に再投入できる値はどこに置きますか。 | `/ja/dbms/tables/volatile/` |

<a id="development-operations-and-reference-ref"></a>

## 開発・運用・リファレンス {#development-operations-and-reference}

| トピック | 質問例 | ページのパス |
|---|---|---|
| [SDK/API](/ja/dbms/connect/) | ドライバーで結果を受け取るにはどうしますか。 | `/ja/dbms/connect/` |
| [性能](/ja/dbms/operations/tuning/) | 同じ条件での 2 回の実行をどう比較しますか。 | `/ja/dbms/operations/tuning/` |
| [運用と復旧](/ja/dbms/operations/admin/) | どのサーバーにバックアップを復元しますか。 | `/ja/dbms/operations/admin/` |
| [セキュリティ](/ja/dbms/operations/security/) | ファイルとテーブルにどのような権限が必要ですか。 | `/ja/dbms/operations/security/` |
| [トラブルシューティング](/ja/dbms/troubleshooting/) | エラーを読んだら何から確認しますか。 | `/ja/dbms/troubleshooting/` |
| [SQL](/ja/dbms/sql/) | どの句と引数を使えますか。 | `/ja/dbms/sql/` |
| [設定](/ja/dbms/reference/configuration/) | 設定値はいつ反映されますか。 | `/ja/dbms/reference/configuration/` |
| [システムカタログ](/ja/dbms/reference/system-catalog/) | 現在の接続とテーブルの状態をどこで確認できますか。 | `/ja/dbms/reference/system-catalog/` |
| [対応範囲](/ja/dbms/reference/support-scope-constraints/) | エディションごとにどの動作が異なりますか。 | `/ja/dbms/reference/support-scope-constraints/` |
| [エラーコード](/ja/dbms/reference/error-codes/) | エラー番号の正確な意味は何ですか。 | `/ja/dbms/reference/error-codes/` |

## 機械可読の URL {#machine-readable-urls}

以下は公開サイト `https://docs.machbase.com` を基準にしたパスです。言語別の公開統合版で資料を探すときに使います。

| 出力 | 韓国語 | 英語 | 日本語 |
|---|---|---|---|
| 主要ページの目次 | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| 全文 | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| ページ単位の索引 | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

この言語の[検索データ](/ja/dbms/search.json)から関連するページを探し、引用する前にタイトルと対象バージョンを確認してください。[ページを Markdown で開く方法](/ja/dbms/reference/ai-agent-reference/llms-txt/#usage)も参照してください。
