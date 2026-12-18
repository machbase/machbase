---
type: dbms-v2
title: "llms.txt と個別の Markdown"
weight: 120
toc: true
original: /ja/dbms/reference/ai-agent-reference/llms-txt/
description: "公開版と v2 レビュー版の入口を区別し、モデルに必要な資料だけを渡します。"
nextstep: reference/ai-agent-reference/llms-full-txt-chunk-index
---

{{< dbms_since >}}

質問の対象が 1 ページ内の関数やエラーコードであれば、そのページの **Markdown を表示** で本文を渡せます。どのページを使えばよいかわからない場合は `llms.txt` から始めてください。公開 DBMS 統合版の主要項目をまとめた UTF-8 テキストの目次です。

| 作業 | 使用する資料 |
|---|---|
| 公開マニュアルで最初に読むトピックを探す | [言語別の llms.txt](#url) |
| 1 つの機能の引数と例外条件を伝える | 1 ページの Markdown と対象バージョン |
| 複数のページを検索アプリに取り込む | [全文とページ単位の索引](/ja/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/) |
| 現在の日本語版 v2 で回答を確認する | このページの検索欄と [v2 専用の検索データ](/ja/dbms-v2/search.json) |

## URL {#url}

以下の 3 つの URL は **公開 DBMS 統合版** の目次です。

| 言語 | 公開ファイル | アドレス |
|---|---|---|
| 英語 | [英語の目次](https://docs.machbase.com/llms.txt) | `https://docs.machbase.com/llms.txt` |
| 韓国語 | [韓国語の目次](https://docs.machbase.com/kr/llms.txt) | `https://docs.machbase.com/kr/llms.txt` |
| 日本語 | [日本語の目次](https://docs.machbase.com/ja/llms.txt) | `https://docs.machbase.com/ja/llms.txt` |

各ファイルはその言語の公開統合版を指しています。Machbase Neo、別途保存している DBMS 8.5、下書き、旧 URL の別名は含みません。8.5 以降の機能履歴は、統合版の該当機能の本文で確認できます。

日本語版 v2 の資料を探すときは、`/ja/dbms-v2/` の **専用検索** を使います。サイト全体の検索と上記 3 つの目次には v2 を含みません。

## 内容 {#contents}

目次には製品名、マニュアルが対象とするバージョンの範囲、主要トピックの代表 URL があります。SQL 構文、SDK、運用、対応範囲、エラーコード、AI エージェント向けリファレンスをたどれます。全文とページ索引の URL も同じファイルの先頭で確認してください。目次だけでは SQL のオプションや特定エディションでの対応可否は判断できません。

## 利用方法 {#usage}

### この画面から 1 ページだけ共有する {#share-a-single-page-from-this-manual}

1. v2 の検索欄に `COPY` を入力し、[COPY FROM FILE と COPY TO FILE](/ja/dbms-v2/sql/syntax/copy-syntax/) を開きます。
2. **Markdown を表示** を選びます。[このページの Markdown](/ja/dbms-v2/sql/syntax/copy-syntax.md) には本文とコードがあります。対話型の構文図や結果を見るときは HTML 画面も確認してください。
3. 必要な節と表を選び、エディション、読み込むファイル、期待する結果を記載します。

> Machbase 9.0 Standard で CSV ファイルをテーブルに読み込みたいです。
> 元のヘッダーと対象列の順序が異なります。このページをもとに、列名を使って入力する方法と、
> 実際に書き込む前に検査する方法を分けて教えてください。

[列順と名前によるマッピング](/ja/dbms-v2/sql/syntax/validate/#mapping)も参照してください。検査に合格した行数と、実際に保存された行数を区別して確認できます。

### アプリで公開統合版のページを選択する {#select-a-published-page-from-an-application}

1. `llms.txt` で必要な言語とトピックを確認します。
2. 同じ言語の `llms-chunks.json` でページのタイトルと上位ページの URL を照合します。
3. `markdown_url` から本文を読み、利用者が原文を見るリンクには `url` を使います。

以下は日本語の公開統合版の URL 構造です。実際のプログラムではページごとの `markdown_url` をそのまま使えば、両方の形式に対応できます。

| 種類 | 公開 HTML のパス | 公開 Markdown のパス |
|---|---|---|
| セクション | `/ja/dbms/getting-started/` | `/ja/dbms/getting-started/index.md` |
| 個別ページ | `/ja/dbms/getting-started/choose-next-doc/` | `/ja/dbms/getting-started/choose-next-doc.md` |

英語の個別ページには `/dbms/getting-started/choose-next-doc.md` のように言語の接頭辞がありません。v2 の参照先を外部に共有する場合は、先に[作業別の公開 URL](/ja/dbms-v2/reference/ai-agent-reference/canonical-url-map/)で対応する原文と内容を確認してください。
