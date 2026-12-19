---
type: dbms
title: 検索漏れと誤った引用の診断
weight: 100
nextstep: cookbook/manual-search
toc: true
description: SQL 検索で文書が漏れたのか、モデルが回答で別の文書を誤って引用したのかを切り分けます。
aliases:
  - /dbms/ai-search-graphrag/troubleshooting/
  - /dbms-9.0/ai-search-graphrag/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

## 症状別の調査箇所 {#where-to-investigate-each-symptom}

| 症状 | 最初に照合する結果 |
|---|---|
| 検索結果がない | 元の行、文書の現行版、公開状態、ユーザーフィルター |
| 意味検索の順位が予想と異なる | モデル、ベクトルの次元数、距離基準、厳密検索の候補 |
| 回答が別の機器の資料を引用する | 開始ノードのナレッジベースと経路、モデルに渡した原文の段落 |

モデルに渡す前の[検索結果](/ja/dbms/cookbook/manual-search/)と最終回答を別々に記録すると、どの段階で問題が起きたかを特定しやすくなります。

## 実習用テーブルが見つからない場合 {#when-a-practice-table-is-missing}

`ERR-02025` が出たら、ホスト、SQL ポート、`SELECT CURRENT_DATABASE()` の結果、テーブル所有者を確認します。別の実習の準備ファイルを再実行しても必要なテーブルは作成されません。

| 見つからない対象 | 準備手順 |
|---|---|
| `M89_DOCS` | 空の実習用 DB で [89_quickstart.sql](/ja/dbms/ai-search/getting-started/#run-first) を 1 回実行 |
| `M89_ACL` | 最初の SQL で削除するテーブル。[アクセスリストの実習](/ja/dbms/ai-search/search-indexes/#search-only-passages-that-user-7-can-read)で再作成 |
| `M89_RAG` | [文書埋め込みプログラム](/ja/dbms/ai-search/document-rag/#running-the-steps-in-order)で `load` の完了と `status` を確認 |
| `M89_G_NODE`、`M89_G_CHUNK` など | [グラフ準備 SQL](/ja/dbms/ai-search/knowledge-model/#setup) でテーブル 5 個と BM25 インデックス 2 個を作成 |
| `M89_SDK` | [言語別の実習](/ja/dbms/ai-search/application-integration/#sdk-vector)の共通テーブルを 1 回作成 |
| `GRRAG_` テーブル | [Ollama パッケージ](/ja/dbms/ai-search/ollama/)専用の `init` と `load` で使用した接続設定と `status` を確認 |

`M89_BAK.SYS.M89_DOCS` を読むときに `ERR-02839` が出たら、[マウント一覧](/ja/dbms/reference/system-catalog/vstorage-mount/)でバックアップイメージのパスと別名を先に照合してください。元のテーブルを作り直したり変更したりする必要はありません。

## エラー別の確認事項 {#checks-by-error}

実習で期待した結果が得られないときは、次の表から症状を探してください。後半の削除コマンドは実習で自分が作成したオブジェクトにだけ実行します。

| 症状 | まず確認すること |
|---|---|
| VECTOR や検索の構文そのもののエラー | 機能を含むサーバーか、Standard の TRANSACTION か、実際の接続先 host/port か |
| TO_VECTOR に文を入れてエラー | まず外部のモデルで文を数値配列に埋め込む |
| 次元数と SPACE のエラー | モデルの出力次元数と列の次元数、SPACE に指定した値、モデルの版と正規化方法の一致 |
| NORMALIZE や COSINE でゼロベクトルのエラー | 埋め込みの生成に失敗していないか、前処理やゼロ埋めの結果、全要素が 0 になっていないか確認 |
| INDEX_NOT_READY | BM25 の状態と LAST_ERROR の確認。WAIT の timeout はキャンセルではない |
| AUTO が Exact になる、または PROBES の変更が効かない | 実際に B-tree Exact の経路かを EXPLAIN FULL で確認 |
| 投入後に CPU とディスクの使用が増える | BUILD_PHASE、PENDING、学習、REBUILD、残り容量の点検 |
| 別の拠点の文書が返る | 検索関数の内部の FILTER に tenant と ACL を入れたか |
| 結果は出るが質問に答える根拠がない | 上位 K 件が返っても回答できるとは限らない。根拠と、根拠不足のとき回答を保留する規則を確認 |
| Vector is not a constructor、または列挙型が見つからない | SDK が読み込まれた実際のパスとローカルのパッケージを確認 |
| 数値配列に変換した VECTOR をクライアントで受け取れない | ARRAY の宣言上限と、接続時に ARRAY 拡張が有効になったかを確認 |
| 質問ごとにモデルの読み込みに時間がかかる | CLI の新規プロセスという性質。サービスではモデルのインスタンスを再利用 |
| 再実行時のテーブル・ PK の衝突 | 先行する実習の状態を確認。自分が作った M89_ オブジェクトのみを明示して整理 |

### 検索品質を測る二つの方法 {#two-ways-to-measure-search-quality}

**ANN Recall@K** は、インデックスが Exact の結果をどれだけ再現するかを見ます。**同じモデル、質問ベクトル、フィルタ、snapshot**で、Exact Top-K と AUTO の結果を比較します。

厳密検索で返った ID 集合を E、AUTO の集合を A とすると、再現率は `|A∩E|/|E|` です。
E が空なら N/A とします。遅延時間は同じ条件で実行開始から全行の取得完了までを測定します。

**文書が質問の根拠になるかどうか** は別に評価します。Recall@K が 100% でも、埋め込みやチャンクの分け方、正解の定義に問題があれば、業務上の質問に答えられない場合があります。

- 検索を実行する**前に**、質問ごとの正解の根拠と出典を固定します。
- Hit@K、抜け落ちた根拠、正解のない質問を確認します。
- 設定は開発用の質問で選び、確認は別の評価用の質問で行います。
- 検索結果を見た後に正解の根拠を追加した場合、そのスコアを未公開の評価結果として使ってはなりません。

<a id="cleanup-ref"></a>

### クリーンアップ {#cleanup}

テーブルを残せばほとんどの検索を再実行できます。最初からやり直す場合だけ、`machsql` の `SHOW TABLES;` で名前と所有者を確認し、**自分で作成した対象だけ** を削除してください。`IF EXISTS` を指定しても同名の別のテーブルは保護されません。

- このコマンドは **Python 文書埋め込み実習** の `M89_RAG` だけを削除します。現在の端末の `M89_HOST`、`M89_PORT`、`M89_USER` を先に確認してください。削除すると `replace` で入れた文書も失われます。

```bash
python 89_rag.py cleanup --yes
```

- **文書検索** をやり直すときは次の 2 つを確認します。基本の実習が正常に終わると `M89_ACL` は削除済みです。アクセスリストを作り直した場合は、そのテーブルも片付けます。

```sql
DROP TABLE IF EXISTS M89_ACL;
DROP TABLE IF EXISTS M89_DOCS;
```

- **SDK バインド** の入力結果を消して最初からやり直す場合だけ、以下を実行します。

```sql
DROP TABLE IF EXISTS M89_SDK;
```

グラフ SQL と Python の再帰実習が残っていれば、[グラフテーブルの削除](#clean-up)は最後に行います。すべての確認が終わったら、自分で起動した専用サーバーだけを `machadmin -s` で停止します。

## グラフ検索のトラブルシューティング {#graph-search-troubleshooting}

| 症状 | 確認内容 |
|---|---|
| WITH RECURSIVE そのものが拒否される | WITH RECURSIVE をサポートする DBMS 9.0 サーバーか、実際の接続先 host/port と Standard 版か |
| [ERR-02392](/ja/dbms/reference/error-codes/#recursive-input) | 初期項と再帰項の参照先を確認します。通常の CTE、VIEW、サブクエリ経由の参照も対象です。TRANSACTION で設備キーを探し、探索後に TAG の測定値や LOG のアラームを結合します。 |
| 循環で終わらない | UNION の出力タプル全体に depth/path を入れたか、UNION ALL に深さと訪問条件があるか |
| 同じノードが何度も出る | 同じ 2 点を結ぶ複数のエッジ、別経路での到達、UNION ALL の重複保持のいずれかを確認 |
| 文字列の経路が切れる、または型エラー | 初期項と再帰項の CAST と長さ、整数 ID の LONG 型を確認 |
| 初期項が空でもエラーになる | 静的検証は省略されない。再帰項の列、参照、型を確認 |
| Top-K より結果の行が多い | HIT と PATH/STEP/EDGE_SOURCE を区別する。原文の根拠の行を文書数として数えない |
| 古い、または未公開の原文が検索される | DOCUMENT.state/current_version と CHUNK.document_version、すべての根拠 JOIN の kb_id |
| 準備済みステートメントで EXPLAIN が失敗 | 実行計画は通常のカーソルで取得し、業務用 SELECT の準備済みステートメントと分ける |
| FULL だけでインデックスの使用を判定できない | 通常の EXPLAIN のツリー・ KEY RANGE と、FULL の実行統計を併せて確認 |
| SQL は成功したが回答の根拠がない | 検索スコアだけで判断せず、原文と、根拠不足のときに回答を控える基準を確認 |

### 意図した拒否の例題 {#examples-that-are-meant-to-fail}

次の二つのクエリは**拒否されるのが正常**なので、通常の実習とは分けて実行します。一つ目は列数が合わず、二つ目は再帰 UNION が TEXT の重複排除をサポートしないためです。

2 つのクエリを 1 つずつ実行します。エラーで止まるツールでは次のクエリを別途送ります。2 つ目では `ERR-02010` と、未対応の再帰 CTE 形式の診断が返る場合があります。エラーを確認し、同じ接続で `SELECT 1 AS N` が 1 を返せば検索を続けられます。

```sql
-- 両方とも失敗を確認する SQL です。正常終了する例とは分けて実行します。
WITH RECURSIVE R(N) AS (SELECT 1 UNION ALL SELECT N,2 FROM R) SELECT * FROM R;
WITH RECURSIVE R(T) AS (SELECT CAST('seed' AS TEXT) UNION SELECT T FROM R) SELECT T FROM R;
```

### 実習の後片付け {#clean-up}

以下は、**この節で自分が作った `M89_G_` オブジェクトであることを確認してから**実行します。テーブルを削除すると、そのテーブルのインデックスも併せて整理されます。

準備が途中で失敗した場合は、作成を完了したテーブルの文だけを実行します。`M89_DOCS`、`M89_RAG`、Ollama の `GRRAG_` データはこの一覧に含まれません。

```sql
-- 今回のグラフ実習で作成したオブジェクトか確認してから実行します。
DROP TABLE M89_G_EVIDENCE;
DROP TABLE M89_G_EDGE;
DROP TABLE M89_G_NODE;
DROP TABLE M89_G_CHUNK;
DROP TABLE M89_G_DOCUMENT;
```

自分で起動した実習サーバーだけを正常に停止します。すでに稼働していた業務サーバーは実習の後片付けで停止しないでください。
