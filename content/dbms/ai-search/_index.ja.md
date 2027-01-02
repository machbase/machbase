---
type: dbms
title: AI とベクトル検索
weight: 100
toc: true
description: 文書内の語句、意味が近い段落、機器につながる部品の資料など、探したい情報に合わせて検索方法を選びます。
nextstep: ai-search/getting-started
aliases:
  - /dbms/ai-search-graphrag/
  - /dbms-9.0/ai-search-graphrag/
---

{{< dbms_since "v9.0.0" >}}

**全文検索**は文書に含まれる単語を探します。**ベクトル検索**は質問や文章を数値の並びで表し、互いに近いものを探します。文章の意味をこのようなベクトルで表す処理を**埋め込み**（Embedding）と呼びます。

ポンプ P-101 で振動アラームが発生しました。作業者は機器番号が記載された保全記録と、部品の取扱説明書の関連箇所を一緒に探したいと考えています。Machbase 9.0 Standard は TRANSACTION テーブルに保存した本文、ベクトル、関係を SQL で検索します。アプリで該当箇所を元の位置と一緒に表示したり、許可された段落を言語モデルに渡して回答を生成したりできます。

「ポンプが激しく揺れる」という質問では、`P-101` のような機器番号はキーワードで、「振動の増加」のように表現が異なる症状はベクトルで探せます。**ハイブリッド検索**は両方の情報で順位を付けます。

**検索拡張生成**（RAG）では、アプリケーションが検索した文章を根拠として言語モデルに回答を求めます。**GraphRAG** は設備と部品のつながりなど、関係もたどって根拠を探します。

{{< dbms-figure "rag" >}}

障害調査では SQL で[直前の負荷とエラー](/ja/dbms/cookbook/it/)を絞り込み、メッセージで運用文書を検索できます。
[ロボットの関節](/ja/dbms/cookbook/robotics/)の時系列は工程ごとの数値の差を先に計算し、関連する手順書の検索にベクトルを使います。

## どんな質問に答えたいですか？ {#what-question-do-you-want-to-answer}

{{< dbms-lab "retrieval" "質問に合わせた検索方法" >}}

- **機器コードが明確な場合** は[キーワードとインデックス](/ja/dbms/ai-search/search-indexes/)から始めます。
- **表現の異なる類似事例** は[ベクトル距離](/ja/dbms/cookbook/manual-search/)で並べます。
- **部品名と症状の説明が混在する場合** は[ハイブリッド検索](/ja/dbms/cookbook/hybrid-search/)で両方の手掛かりを組み合わせます。
- **設備につながる部品の情報が必要な場合** は[グラフ探索](/ja/dbms/cookbook/graph/)で候補を絞り込みます。

## モデルなしで始める {#start-without-a-model}

[固定の数値ベクトル](/ja/dbms/ai-search/getting-started/)で検索結果を確認します。この例は既知の値で順位を調べるためのものです。実際の文章の意味を検索する場合は、現場の文書を使って[文書の分割と埋め込み](/ja/dbms/ai-search/document-rag/)を行います。

## 必要な実習を選ぶ {#choose-lab}

ファイル名の `89_` とテーブル名の `M89_` は実習用の接頭辞です。以下では **Machbase 9.0** を使用します。すべてを順番にインストールする必要はありません。

| 目的 | 初回に用意するもの | 繰り返し実行する部分 |
|---|---|---|
| キーワード、ベクトル、ハイブリッドの順位を比較 | [89_quickstart.sql](/ja/dbms/ai-search/getting-started/#run-first) で `M89_DOCS` に 6 行を入力 | [検索用 SELECT](/ja/dbms/ai-search/getting-started/#repeat) |
| 経路と根拠を確認 | [89_graph_setup.sql](/ja/dbms/ai-search/knowledge-model/#setup) で `M89_G_` の 5 表を作成 | [再帰クエリ](/ja/dbms/ai-search/recursive-sql/)と[関係の検索](/ja/dbms/ai-search/graph-search/) |
| 同じモデルで実文書と質問を比較 | [89_rag.py](/ja/dbms/ai-search/document-rag/) の `load` で `M89_RAG` を作成 | `ask` で質問、`status` でインデックスを確認 |
| ベクトルの入力と取得をコードで確認 | [使用する SDK](/ja/dbms/ai-search/application-integration/#sdk-vector) と `M89_SDK` | 検索だけを繰り返す。同じ ID の再入力は主キーの重複エラー |
| 回答を生成し引用を確認 | [Ollama の例](/ja/dbms/ai-search/ollama/)と専用の `GRRAG_` テーブル 5 個 | `status` と `chat` |

`M89_DOCS`、`M89_G_`、`M89_SDK` の固定値にはモデルのダウンロードは不要です。`M89_RAG` は Python プロセス内で CPU を使って埋め込みを作ります。`GRRAG_` の例は Ollama サービスに質問と資料を渡します。出力の次元数が同じでも、同じデータや同じ埋め込み空間であるとは限りません。

終了時は[対象ごとの後片付けの手順](/ja/dbms/ai-search/troubleshooting/#cleanup)を確認します。

## 関係と根拠を一緒に示す {#show-relationships-and-supporting-evidence}

{{< dbms-path "グラフ SQL の実行順" "[データの準備](/ja/dbms/ai-search/knowledge-model/#setup)" "[再帰クエリ](/ja/dbms/ai-search/recursive-sql/)" "[開始ノードの確認](/ja/dbms/ai-search/graph-search/#seed)" "[根拠の検索](/ja/dbms/ai-search/graph-search/#evidence)" >}}

運用時には検索の段階から文書の状態と拠点ごとの権限を適用します。外部モデルの呼び出し前に社内文書の送信可能範囲を確認し、回答に含まれる引用を原文の該当箇所と照合してください。

## 構成 {#contents}

| 節 | 学習内容 |
|---|---|
| [はじめに](/ja/dbms/ai-search/getting-started/) | 検索の概要、サポート環境、モデルなしの SQL 実習 |
| [検索方法とインデックスの選択](/ja/dbms/ai-search/search-indexes/) | 検索方式、距離、インデックスと権限フィルタ |
| [自分の文書を使った検索と RAG](/ja/dbms/ai-search/document-rag/) | 実際の埋め込み、文書の取り込み、検索、RAG |
| [概念・関係・根拠のモデル作成](/ja/dbms/ai-search/knowledge-model/) | 5 つのテーブルと別名、関係、原文の根拠 |
| [再帰 SQL による関係の探索](/ja/dbms/ai-search/recursive-sql/) | 反復、重複排除、循環、深さ、経路 |
| [関係を使った GraphRAG 検索](/ja/dbms/ai-search/graph-search/) | 概念検索、関係候補、ハイブリッド検索と結果の解釈 |
| [Ollama による根拠付き回答の生成](/ja/dbms/ai-search/ollama/) | 例題のインストール、回答生成、引用と経路の確認 |
| [アプリケーション連携](/ja/dbms/ai-search/application-integration/) | 言語別の VECTOR バインディングと再帰 Python の例 |
| [運用と性能管理](/ja/dbms/ai-search/operations/) | トランザクション、実行計画、メモリ、バックアップとリストア |
| [トラブルシューティングと後片付け](/ja/dbms/ai-search/troubleshooting/) | エラー診断、品質評価、実習オブジェクトの整理 |
