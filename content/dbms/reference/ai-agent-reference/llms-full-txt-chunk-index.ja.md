---
type: dbms
title: "全文とページ単位の索引"
weight: 130
toc: true
description: "公開中の統合版から本文と各ページの URL をまとめて取得するための形式を説明します。"
nextstep: reference/ai-agent-reference/evidence-map
aliases:
  - /dbms-9.0/reference/ai-agent-reference/llms-full-txt-chunk-index/
---

{{< dbms_since >}}

ドキュメントを検索して回答を作るアプリでは、**検索に使う本文** と **ユーザーに示す出典** を一緒に保管します。一括取得には `llms-full.txt` を使い、特定のページだけを選ぶ場合は `llms-chunks.json` の `markdown_url` を使ってください。

{{< dbms-path "ドキュメントから回答まで" "言語とバージョン範囲の確認" "ページの選択" "本文と出典の保存" "回答の根拠の照合" >}}

文書を取り込んだ後、[検索索引の項目](#search-index)と照合できます。

## 全文 {#full-text}

| 言語 | 公開統合版の Markdown 全文 |
|---|---|
| 英語 | [llms-full.txt](https://docs.machbase.com/llms-full.txt) |
| 韓国語 | [llms-full.txt](https://docs.machbase.com/kr/llms-full.txt) |
| 日本語 | [llms-full.txt](https://docs.machbase.com/ja/llms-full.txt) |

公開 DBMS の各ページがナビゲーション順に 1 ファイルに並びます。各ページは `<!-- document: /ja/dbms/.../ -->` のような開始マーカー、タイトル、言語、HTML URL、種類で始まり、そのあとに Markdown の本文が続きます。

ページの境界を判定するときは、開始マーカーと直後のメタデータを照合してください。水平線 `---` や見出し記号 `#` は本文中にも出現するため、これだけで分割すると、1 つの手順の準備と確認結果が別々になる場合があります。

## JSON インデックス {#json-index}

| 言語 | 公開統合版のページ単位の索引 |
|---|---|
| 英語 | [llms-chunks.json](https://docs.machbase.com/llms-chunks.json) |
| 韓国語 | [llms-chunks.json](https://docs.machbase.com/kr/llms-chunks.json) |
| 日本語 | [llms-chunks.json](https://docs.machbase.com/ja/llms-chunks.json) |

このファイルは JSON オブジェクトです。最初に形式バージョン 1 の最上位フィールドを確認します。

| フィールド | 取り込み時に確認する値 |
|---|---|
| `schema_version` | JSON 構造のバージョン。現在は `1` |
| `product` | `Machbase DBMS` |
| `manual_version` | 統合マニュアルが扱う製品バージョンの範囲。各機能の初回対応バージョンは本文で確認 |
| `language` | `en`、`kr`、`ja` |
| `document_count` | `documents` 配列の実際の要素数と照合 |
| `documents` | 公開ページのメタデータ一覧 |

各文書レコードには次の情報が含まれます。JSON 内に本文は重複して格納しません。

| 文書フィールド | 用途 |
|---|---|
| `id` | 本文と検索結果を同じページに関連付ける |
| `title`, `parent_url` | 上位トピックで似たタイトルを区別する |
| `kind` | セクション `section` と個別ページ `page` を区別する |
| `url` | 利用者がブラウザーで開く引用元 URL |
| `markdown_url` | アプリが 1 ページの本文を取得する URL |
| `weight` | マニュアル内のナビゲーション順。検索関連度のスコアとは別の値 |
| `last_modified` | 更新されたページを探す手がかり。空文字列も許容 |

### COPY のページを 1 件探す {#find-the-copy-page}

上記の日本語版の公開索引を `llms-chunks.json` として保存します。次の Python 例はローカルファイルから COPY のページを選んで 2 つの URL を表示します。ネットワークやデータベースに接続せずに実行できます。

```python
import json
from pathlib import Path

index = json.loads(Path("llms-chunks.json").read_text(encoding="utf-8"))
if index["schema_version"] != 1 or index["language"] != "ja":
    raise ValueError("日本語の統合版の索引形式を確認してください。")
if len(index["documents"]) != index["document_count"]:
    raise ValueError("索引の文書数が一致しません。")

key = "/ja/dbms/sql/syntax/copy-syntax"
doc = next((d for d in index["documents"] if d["id"] == key), None)
if doc is None:
    raise LookupError("文書 ID と上位トピックを確認してください。")
print(doc["markdown_url"])
print(doc["url"])
```

```text
https://docs.machbase.com/ja/dbms/sql/syntax/copy-syntax.md
https://docs.machbase.com/ja/dbms/sql/syntax/copy-syntax/
```

最初の URL で取得した本文と 2 番目の URL を同じレコードに保存すると、回答から該当ページにリンクできます。

## チャンクの境界 {#chunk-boundaries}

`llms-chunks.json` の各項目は公開ページ 1 件に対応します。関数リファレンスなどの長いページを検索用に細分化する場合は、ページの `id` はそのままにし、各部分に節の見出しとチャンク番号を追加してください。たとえば `COPY` の入力とエクスポートは同じページでも作業対象が異なります。節を分ける場合も、対応するオプション表、バージョン、例外条件を一緒に取り込みます。

公開索引と全文にはサイトの生成時刻を含めません。Neo、別途保存している DBMS 8.5、下書き、旧 URL の別名も収集対象外です。

## 検索索引の確認 {#search-index}

DBMS の検索欄は [search.json](/ja/dbms/search.json) から **配列** を読み込みます。
上の Python 例で使った `llms-chunks.json` は `documents` 配列を含むオブジェクトです。
検索データの `url` を[ページ索引](#json-index)の `url` のパス部分と照合すると、同じページを特定できます。

| 確認する情報 | 検索データのフィールド |
|---|---|
| ページのタイトルと目次内の位置 | `title`、`path` |
| キーワードを含む概要や本文の抜粋 | `summary`、`text` |
| HTML ページのパス | `url` |

検索結果には本文の一部が表示されます。[マニュアルの全体図](/ja/dbms/reference/manual-map/)または検索結果から
ページを開き、**Markdown を表示** で SQL 全体を確認してください。実習結果を引用するときは画面で選んだ条件も添えてください。
