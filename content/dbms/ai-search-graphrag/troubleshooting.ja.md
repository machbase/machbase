---
type: docs
title: '11.10 トラブルシューティングと演習の整理'
weight: 100
toc: true
aliases:
  - /dbms-9.0/ai-search-graphrag/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

演習の結果が想定と異なる場合は、下の表で症状を探します。後半の整理コマンドは、その演習で
自分が作ったオブジェクトにのみ実行します。

| 症状 | まず確認すること |
|---|---|
| VECTORや検索の構文そのもののエラー | 機能を含むサーバーか、Standard のTRANSACTIONか、実際の接続先 host/port か |
| TO_VECTORに文を入れてエラー | まず外部のモデルで文を数値配列に埋め込む |
| 次元とSPACEのエラー | モデルの出力次元、column dimension、SPACEのリテラル、同一のrevisionと正規化 |
| NORMALIZE/COSINEのゼロベクトルエラー | 空または失敗した埋め込みと前処理、zero paddingのみのベクトルの検査 |
| INDEX_NOT_READY | BM25の状態とLAST_ERRORの確認。WAITのtimeoutはキャンセルではない |
| AUTOがExactになる、またはPROBESの変更が効かない | 実際にB-tree Exactの経路かをEXPLAIN FULLで確認 |
| 投入後にCPUとディスクの使用が増える | BUILD_PHASE、PENDING、学習、REBUILD、残り容量の点検 |
| 別の事業所の文書が返る | 検索関数の内部のFILTERにtenantとACLを入れたか |
| 結果は出るが質問に答える根拠がない | Top-Kは回答可能性の保証ではない。evidenceと適切なabstentionの方針を確認 |
| Vector is not a constructor / enum がない | 実際の最新SDKの経路とローカルのpackageを確認 |
| VECTORを数値ARRAYに変換した値をクライアントで受け取れない | 対象ARRAYの宣言上限と、接続のARRAY拡張機能の交渉を確認 |
| 質問ごとにモデルの読み込みに時間がかかる | CLIの新規プロセスという性質。サービスではモデルのインスタンスを再利用 |
| 再実行時のテーブル・PKの衝突 | 先行する演習の状態を確認。自分が作った M89_ オブジェクトのみを明示して整理 |

### 検索品質を測る二つの方法

**ANN Recall@K** は、インデックスがExactの結果をどれだけ再現するかを見ます。**同じモデル、質問ベクトル、
フィルタ、snapshot**で、Exact Top-KとAUTOの結果を比較します。

Exactの結果のID集合をE、AUTOの集合をAとすると、`|A∩E|/|E|` がRecallです。Eが空で
あればN/Aとして扱います。latencyは、executeからすべての結果をfetchし終えるまでを同じ条件で
測定します。

**文書の意味的な品質**は、これとは別に測定します。Recall@Kが100%でも、埋め込み、チャンク分割、正解の定義が
誤っていれば、業務上の質問は解決できません。

- 検索を実行する**前に**、質問ごとの正解の根拠と出典を固定します。
- Hit@K、抜け落ちた根拠、正解のない質問を確認します。
- 設定は開発用の質問で選び、確認は別の評価用の質問で行います。
- 検索結果を見た後に正解の根拠を追加した場合、そのスコアを未公開の評価結果として使ってはなりません。

### 整理

実行した例題のオブジェクトだけを選んで削除します。Pythonのloadが作ったM89_RAGは、次のCLIで
整理します。

```bash
python 89_rag.py cleanup --yes
```

SQL・SDKの演習オブジェクトは、次のSQLをファイルに保存して実行します。

```sql
DROP TABLE IF EXISTS M89_ACL;
DROP TABLE IF EXISTS M89_DOCS;
DROP TABLE IF EXISTS M89_SDK;
```

演習のために自分で起動した専用サーバーだけを `machadmin -s` で停止します。

## グラフ検索のトラブルシューティング

| 症状 | 確認する内容 |
|---|---|
| WITH RECURSIVE そのものが拒否される | WITH RECURSIVEをサポートするDBMS 9.0サーバーか、実際の接続先 host/port と Standard 版か |
| [ERR-02392](../../reference/error-codes/#recursive-input) | 初期項と再帰項の参照先を確認します。通常の CTE、VIEW、サブクエリ経由の参照も対象です。TRANSACTION で設備キーを探し、探索後に TAG の測定値や LOG のアラームを結合します。 |
| 循環で終わらない | UNIONの出力タプル全体に depth/path を入れたか、UNION ALL に深さと訪問条件があるか |
| 同じノードが何度も出る | 平行なedge、異なる経路、UNION ALL の意図した結果か |
| 文字列の経路が切れる、または型のエラー | anchorとrecursive termのCASTと長さ、整数IDのLONG型 |
| 空のanchorなのにエラー | 静的な検証は省略されない。再帰termの列、参照、型を確認 |
| Top-Kより結果の行が多い | HITと PATH/STEP/EDGE_SOURCE を区別する。原文の根拠の行を文書数として数えない |
| 古い、または未公開の原文が検索される | DOCUMENT.state/current_version と CHUNK.document_version、すべての根拠JOINの kb_id |
| EXPLAINをpreparedで実行してエラー | 通常のcursorで計画を実行する。業務用SELECTのpreparedとは分ける |
| FULLだけでインデックスの使用を判定できない | 通常のEXPLAINのツリー・KEY RANGEと、FULLの実行統計を併せて確認 |
| SQLは成功したが回答の根拠がない | グラフと検索スコアは業務上の正解の保証ではない。原文とabstentionの方針を確認 |

### 意図した拒否の例題

次の二つのクエリは**拒否されるのが正常**なので、通常の演習とは分けて実行します。一つ目は列
数が合わず、二つ目は再帰UNIONがTEXTの重複排除をサポートしないためです。

エラーの後に同じ接続で `SELECT 1 AS N` を実行してみれば、接続をそのまま再利用できることを
確認できます。

```sql
-- どちらのSQLも拒否されるのが正常である。通常の例題の実行とは分ける。
WITH RECURSIVE R(N) AS (SELECT 1 UNION ALL SELECT N,2 FROM R) SELECT * FROM R;
WITH RECURSIVE R(T) AS (SELECT CAST('seed' AS TEXT) UNION SELECT T FROM R) SELECT T FROM R;
```

### 演習の整理

以下は、**この節で自分が作った `M89_G_` オブジェクトであることを確認してから**実行します。テーブルを削除すると、その
テーブルのインデックスも併せて整理されます。

他の演習のM89_DOCSや `GRRAG_` の資料まで削除しないよう、名前を確認してください。

```sql
-- 自分がグラフ演習で作ったオブジェクトであることを確認してから実行する。
DROP TABLE M89_G_EVIDENCE;
DROP TABLE M89_G_EDGE;
DROP TABLE M89_G_NODE;
DROP TABLE M89_G_CHUNK;
DROP TABLE M89_G_DOCUMENT;
```

自分で起動した演習サーバーだけを正常に停止します。すでに稼働していた業務サーバーを、演習の整理コマンドで
停止してはなりません。
