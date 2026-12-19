---
type: dbms
title: 検索した根拠を使った Ollama の回答生成
weight: 70
nextstep: ai-search/application-integration
toc: true
description: DBMS で確認した候補だけをモデルに渡し、回答に含まれる文書と経路を照合します。
aliases:
  - /dbms/ai-search-graphrag/ollama/
  - /dbms-9.0/ai-search-graphrag/ollama/
---

{{< dbms_since "v9.0.0" >}}

## 言語モデルを接続する前に {#before-connecting-a-language-model}

1. [SQL だけの検索](/ja/dbms/ai-search/graph-search/)で、結果の文書 ID と版の確認方法を把握します。今回の実習は別の資料を使用します。
2. モデルを呼び出すのはアプリです。どこで呼び出し、どのデータまで送信するかを決めます。
3. 回答が根拠文書と一致しない場合は、原文を表示し、回答の提示を保留します。

## 実習環境 {#example-environment}

アプリから Ollama サービスに **埋め込みの生成と回答の生成** をそれぞれ依頼します。[CPU での埋め込みの例](/ja/dbms/ai-search/document-rag/)で作った根拠とプロンプトに加え、この例では検索した段落をモデルに渡し、実際の回答と引用まで確認します。

{{< dbms-path "根拠の確認と公開" "原文と仕様を照合" "埋め込みを準備" "人による確認" "実習用 DB に取り込み" "回答と引用の確認" >}}

**実習の DBMS は 9.0 です。** このパッケージに収録した英語と日本語の TAG マニュアルは 8.7.0 の範囲です。9.0 で加わった機能や実際のポンプの保全手順の根拠には使えません。`M89_DOCS`、`M89_RAG`、`M89_G_` の実習を事前に行う必要はありません。

## 例題のインストール {#installing-the-example}

[GraphRAG 例題パッケージのダウンロード](/assets/dbms/ja/9.0/graph-rag-example.zip)

[接続用の環境変数](/ja/dbms/ai-search/getting-started/#preparing-the-connection)を設定します。Python 3.10 以上と 9.0 用の [Python SDK の wheel](/ja/dbms/connect/python/#installation) が必要です。実際のファイル名が異なる場合は、手元の wheel の絶対パスに置き換えてください。

```bash
export M89_PYTHON_WHEEL="$MACHBASE_HOME/3rd-party/python3-module/machbaseapi-2.5-py3-none-any.whl"
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
```

Ollama は別途インストールし、アプリを実行するコンピューターの `http://127.0.0.1:11434` でサービスが動いていることを確認します。次のコマンドはモデルをダウンロードします。ダウンロードが許可された環境と十分な保存領域を先に用意してください。

```bash
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

例題は次の構成で動作します。

| 構成 | 既定値・役割 |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| 埋め込み | bge-m3:latest、1,024 次元、L2 正規化 |
| 回答生成用 LLM | qwen3.5:9b、コンテキスト長 32,768 トークン |
| データ | TAG マニュアルの原文 26 件（英語 13 件、日本語 13 件）と原文を参照する関係の明細 |
| DB オブジェクト | 専用の `GRRAG_` テーブル 5 個。前節の `M89_G_` とは別のテーブル |
| 既定のキャッシュ | graph-rag-cache |

既定の `prepare` は `semantic_assertions.json` と原文ファイルのハッシュおよび引用文を照合します。ファイルと引用の整合性の確認と、人による関係の意味の承認は別の手順です。準備の段階では **人による確認は未完了** です。

新しい文書を加えてもオントロジーが自動的に完成することはありません。原文を変更したら該当する関係の明細も見直してください。

`rebuild-ontology --propose` で LLM が提案する関係は DRAFT または REVIEW の状態にとどまり、自動では公開されません。公開前に人が原文と関係を照合します。

## モデルと DB の接続確認 {#test-the-model-and-database-connections}

実習用ディレクトリで実行します。このプログラムは `GRAPH_RAG_` で始まる環境変数を読みます。前に設定した `M89_` から接続値を移します。特に接続先ポートとパスワードが必要です。

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
```

`doctor` はモデル一覧、埋め込みの次元数、生成モデルの応答、DB 接続を確認します。次元数は 1024 です。`doctor --models-only` は DB 確認を省略します。`DB: NOT_RUN` と表示されたら、DB 接続は未確認です。

## 資料の準備と確認 {#prepare-and-review-the-data}

```bash
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
```

`prepare` は原文、関係、埋め込みをまとめてキャッシュに準備します。`verify` は確認結果を検査して `graph-rag-cache/verification.json` に書き込みます。`integrity` と `semantic_quality` のいずれかが `PASS` でない場合、終了コードは 2 です。原文の照合と人による確認を終えてから取り込みに進んでください。

| 確認が必要なときに生成されるファイル | 確認結果の保存名 |
|---|---|
| `semantic-review-template.csv` | `semantic-review.csv` |
| `edge-review-template.csv` | `edge-review.csv` |
| `alias-review-template.csv` | `alias-review.csv` |

`NOT_REVIEWED` が表示されたらキャッシュ内のテンプレートを上の名前でコピーします。既存の確認ファイルは上書きしないでください。出力した確認用 HTML と原文を見比べ、項目ごとに `verdict` に `PASS` または `FAIL`、`reviewer` に確認者、`notes` に根拠を記録し、`machbase-graph-rag verify` を再実行します。DB との連携確認は別の手順です。

## 初回の取り込みと再開 {#first-load-and-restart}

新しい実習環境で `GRRAG_` の 5 表がすべて存在しない場合にだけ `init` を実行します。作成済みのものがあれば、まず `status` で状態を確認してください。

```bash
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag status
```

| 確認した状態 | 次の操作 |
|---|---|
| 取り込み完了、`ready` が真で状態は `LOADED` | `chat` を開始します。同じデータを再投入する必要はありません。 |
| `LOADING` のまま中断 | 行が一部残っている可能性があります。キャッシュと DB を照合し、別の実習環境で再度準備します。 |
| 別の資料や既存オブジェクトと競合 | 既存の資料を保持します。キャッシュディレクトリを変えても DB のテーブルは残るため、接続先も確認します。 |

同じ資料と行数がすでに読み込まれていれば処理を省き、別の資料で自動的には上書きしません。質問と引用原文を保護するため、セッションの保存先のアクセス権限を確認してください。

## 質問と引用の確認 {#check-questions-and-citations}

```bash
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

まず「TAG テーブルで BASETIME はどのような役割を果たしますか？」のように原文にある質問を入力します。`/sources` と `/source S1` で、回答の根拠となる原文と位置を確認します。次に「P-101 のベアリングを交換したのはいつですか？」のように資料にない事実を尋ね、推測せず根拠不足と回答するか確認してください。

質問ごとに次の段階を実行します。

1. LLM による質問の解釈と概念候補の抽出
2. 質問の埋め込み
3. 正確な名前・別名と概念のハイブリッド検索
4. 関係の探索と文書候補のハイブリッド検索
5. 承認済み命題と現在の原文の照会
6. 関連する命題の選別、必要なら SQL 例題の周辺文脈を追加照会
7. LLM が命題、条件、原文を根拠に自然言語の回答を作成
8. 回答状態と引用の確認、必要に応じて 1 回修正

各段階の開始と完了、所要時間、累積時間、全体の時間を表示します。長い処理は 5 秒ごとに経過時間を表示します。`/trace` と保存したセッションの `timing` でも確認できます。

8 段階のうち DB 検索は一部です。RAG の応答時間を報告するときは処理全体の時間を使用してください。

| チャットコマンド | 機能 |
|---|---|
| /sources, /source S1 | 回答の根拠一覧と、選択した原文 |
| /graph, /concept ID | 連結経路と、DB 上の概念、関係、出典 |
| /trace, /status | 質問の分析、SQL、バインド値、所要時間、取り込みの状態 |
| /mode direct, graph, hybrid | 直接検索／グラフ候補検索／空のグラフ結果を直接検索で補完 |
| /policy context, taxonomy | 文脈関係のみ／分類関係も拡張 |
| /clear, /quit | 対話の初期化／終了 |

`/mode hybrid` はグラフ候補が空のときに直接検索で補う **アプリ側の探索方針** です。SQL の `HYBRID_SEARCH` はベクトル検索とテキスト検索を組み合わせて **段落の順位を計算** します。直接検索に戻るときも同じユーザー権限と文書権限を適用してください。

回答の状態は二つです。根拠を引用して自然言語の回答を作れば CITED、根拠が不足していれば INSUFFICIENT です。

このプログラムは、引用 ID と原文の SQL 文が実際に存在するか、観測された範囲と矛盾しないかを検査します。これは回答の意味がすべて正しいという保証ではありません。

`/policy taxonomy` で分類関係まで拡張すると、共通の CLASS を経由して候補が大きく広がることがあるため、目的に合わせて使用します。既定の `/policy context` は、クラスを共有しているという理由だけですべてのノードを拡張することはありません。

## 検索計画と性能の比較 {#search-plans-and-performance-comparison}

取り込みを終えた同じ資料で検索モードごとの経路を比較します。以下のポンプの質問は検索経路を比較するための例です。付属の TAG マニュアルだけでは実際のポンプの保全方法は判断できません。

```bash
machbase-graph-rag explain 'ポンプの振動点検手順は？' --mode graph
machbase-graph-rag explain 'ポンプの振動点検手順は？' --mode graph --full
machbase-graph-rag benchmark 'ポンプの振動点検手順は？' --output graph-rag-cache/benchmark
```

`explain --full` は実際の検索を実行します。benchmark は direct、graph、hybrid それぞれの初回実行と繰り返し実行、p50、p95、実行計画を保存します。モードごとに候補の範囲が異なるため、時間だけでなく、返された根拠と経路も比較します。

DB 検索の時間は、質問の解釈、埋め込み、LLM の回答生成までを含む全体の時間ではありません。全体の応答遅延は `/trace` の段階ごとの時間と併せて確認します。
