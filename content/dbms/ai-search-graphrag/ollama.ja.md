---
type: docs
title: '11.7 Ollamaで根拠のある回答を作る'
weight: 70
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/ollama/
---

{{< dbms_since "v8.9.0" >}}

ローカルのOllamaとDBMSをつなぎ、根拠を引用する回答を生成します。前の節のモデルなしのSQL
演習とは別に実行します。

## 例題のインストール

[GraphRAG 例題パッケージのダウンロード](/assets/dbms-8.9/graph-rag-example.zip)

11.1節の接続用環境変数とDBMS 8.9 Python SDKを準備します。Ollamaをインストールしてから次のコマンドを実行します。

```bash
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

Ollamaサービスは `http://127.0.0.1:11434` で動作している必要があります。

例題は次の構成で動作します。

| 構成 | 既定値・役割 |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| 埋め込み | bge-m3:latest、1024次元、L2正規化 |
| 生成LLM | qwen3.5:9b、文脈32,768 |
| データ | 提供された韓・英のTAGマニュアル26件と、原文と照合した関係の仕様 |
| DBオブジェクト | `GRRAG_` で始まる専用の5テーブル。前の節の `M89_G_` 演習とは別 |
| 既定のキャッシュ | graph-rag-cache |

既定の `prepare` は、原文のSHAと正確な引用に照合しておいた `semantic_assertions.json` を
使用します。つまりこの仕様は人が検証した資料です。

したがって、新しい文書を入れたからといってオントロジーが自動的に完成するわけではありません。文書を変えたら仕様も
再度検討する必要があります。

`rebuild-ontology --propose` が作るLLMの提案はDRAFTとREVIEWの状態にとどまり、自動で
公開されることはありません。公開する前に、原文と関係が合っているかを人が確認します。

例題ディレクトリで次を実行します。このプログラムは自身の `GRRAG_` オブジェクトのみを使うため、
前の節の `M89_G_` 演習を整理したかどうかに関係なく動作します。すでにある `GRRAG_` 名前空間や
他のsnapshotを自動的に上書きすることもありません。

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
# 検討が終わっていない場合は、終了コード2とNOT_REVIEWEDが表示されます。
# 以下の init/load は、空の GRRAG_ 名前空間で実行します。
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

`verify` が `NOT_REVIEWED` を返した場合は、キャッシュディレクトリの
`semantic-review-template.csv`、`edge-review-template.csv`、`alias-review-template.csv` を
それぞれ `semantic-review.csv`、`edge-review.csv`、`alias-review.csv` へコピーします。
検討用HTMLと原文を照合し、各検討項目の `verdict` に `PASS` または `FAIL`、
`reviewer` に検討者、`notes` に判定の根拠を記録してから `verify` を再実行します。
検討を通過した資料のみを適載します。

質問ごとに次の段階を実行します。

1. LLMによる質問の解釈と概念候補の抽出
2. 質問の埋め込み
3. 正確な名前・別名と概念のHybrid検索
4. 関係の探索と文書候補のHybrid検索
5. 承認済み命題と現在の原文の照会
6. 関連する命題の選別、必要ならSQL例題の周辺文脈を追加照会
7. LLMが命題、条件、原文を根拠に自然言語の回答を作成
8. 回答の状態と引用の検査、必要なら1回の補正

各段階の開始と完了、所要時間と累積時間、全体の時間を表示します。時間のかかる段階は
5秒ごとに進行時間を示します。同じ値は `/trace` と、保存したセッションのtimingでも見ることが
できます。

上の8段階のうちDB検索は一部です。DB検索の時間をRAG全体の応答時間として報告しては
なりません。

| チャットコマンド | 機能 |
|---|---|
| /sources, /source S1 | 回答の根拠一覧と、選択した原文 |
| /graph, /concept ID | 連結経路と、DB上の概念、関係、出典 |
| /trace, /status | 問い合わせの分析、SQL、バインド、時間および適載の状態 |
| /mode direct, graph, hybrid | 直接検索／グラフ候補検索／空のグラフ結果を直接検索で補完 |
| /policy context, taxonomy | 文脈関係のみ／分類関係も拡張 |
| /clear, /quit | 対話の初期化／終了 |

回答の状態は二つです。根拠を引用して自然言語の回答を作ればCITED、根拠が不足していれば
INSUFFICIENTです。

このプログラムは、引用IDと原文のSQL文が実際に存在するか、観測された範囲と矛盾しないかを
検査します。これは回答の意味がすべて正しいという保証ではありません。

`/policy taxonomy` で分類関係まで拡張すると、共通のCLASSを経由して候補が大きく広がることが
あるため、目的に合わせて使用します。既定の `/policy context` は、クラスを共有しているという理由だけで
すべてのノードを拡張することはありません。

## 検索計画と性能の比較

適載を終えた同一のデータに対して、検索モードごとの経路を確認します。

```bash
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph --full
machbase-graph-rag benchmark '펌프 진동 점검 절차는?' --output graph-rag-cache/benchmark
```

`explain --full` は実際の検索を実行します。benchmarkは direct、graph、hybrid それぞれの
初回実行と繰り返し実行、p50、p95、実行計画を保存します。モードごとに候補の範囲が異なるため、
時間だけでなく、返された根拠と経路も比較します。

DB検索の時間は、質問の解釈、埋め込み、LLMの回答生成までを含む全体の時間ではありません。
全体の応答遅延は `/trace` の段階ごとの時間と併せて確認します。
