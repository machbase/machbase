---
type: dbms
title: 数値ベクトルで初めての文書検索
weight: 10
nextstep: ai-search/search-indexes
toc: true
description: 3 個の数値で表したサンプルの段落で、キーワードの一致と距離による順位を比較します。
aliases:
  - /dbms/ai-search-graphrag/getting-started/
  - /dbms-9.0/ai-search-graphrag/getting-started/
---

{{< dbms_since "v9.0.0" >}}

## モデルのインストール前に検索を試す {#try-search-before-installing-a-model}

拠点 1 の担当者が **ポンプ** を検索します。`M89_DOCS` の 1 番と 4 番はベクトルが同じですが、拠点が異なります。`TENANT=1` を適用したときに 4 番が外れることを確認してください。6 番にはまだ埋め込みがありませんが、本文に「ポンプ」があります。[ハイブリッド検索の実習](/ja/dbms/cookbook/hybrid-search/)では、この行がテキスト検索によって候補に戻る様子を確認できます。

{{< dbms-path "初回だけ実行する実習" "サーバーとアカウントを確認" "6 段落を保存" "キーワードと距離を比較" "2 つの順位を統合" "閲覧可能な段落を確認" >}}

文書検索だけを試す場合は、このページの[接続準備](#preparing-the-connection)と[最初の実習](#run-first)だけで十分です。6 行の原文とインデックスを残して[クエリだけを繰り返す](#repeat)ことができます。

## 方法別に必要なもの {#what-you-need-for-each-method}

この節では、数値ベクトルで検索 SQL を身につけます。埋め込みモデルと LLM は必要ありません。

| 方式 | 適した出発点 | 必要な準備 | 結果の解釈 |
|---|---|---|---|
| BM25 | 製品名、エラーコード、正確な用語、キーワード | BODY の BM25 インデックス | テキストスコアが大きいほど上位 |
| Exact vector | 小規模な文書、狭い業務条件、ANN 精度の比較 | 保存ベクトルと質問ベクトル | 距離が小さいほど上位 |
| HNSW | 近傍グラフを用いた ANN | VECTOR の HNSW インデックス | 近似検索、グラフ資源を考慮 |
| ディスク IVF | インデックス全体をメモリに置きにくい規模 | VECTOR の IVF インデックスと学習 | 一部のリストを検索し、PROBES で探索量を調節 |
| Hybrid | キーワードと意味を併せて反映 | BM25 と質問・文書ベクトル | 二つの分岐の順位を RRF で結合 |

- **Standard の TRANSACTION テーブルが対象**です。LOG/TAG のベクトル検索や Cluster のサポートとは解釈しません。
- VECTOR をサポートするプラットフォームは Linux x86-64、Darwin arm64、Windows x86-64 MinGW UCRT64 です。同じプラットフォームでも、インストールしたパッケージに VECTOR 機能が含まれているか確認します。
- `VECTOR(n)` は有限の FLOAT32 数値を 1～65,536 個保存します。数値 ARRAY は宣言した上限の範囲で、行ごとに実際の長さが異なることがあります。
- 文書を段落・節・表・手順の単位の**チャンク**に分けて出典を保存すること、埋め込みモデルの実行、最終的な LLM 呼び出しはアプリケーションが担当します。
- `TO_VECTOR('文',1024)` で文章の埋め込みは生成できません。この関数は **数値配列を表す文字列** を VECTOR に変換します。
- HNSW と IVF は ANN 方式です。`MODE AUTO` は ANN の強制ではなく、インデックスの状態、距離、フィルタに応じて Exact の経路を選択することがあります。

## 接続の準備 {#preparing-the-connection}

起動済みの **9.0 Standard 実習用サーバー** を選びます。テーブルとインデックスの作成・削除、データの入力・更新・取得ができるアカウントが必要です。[インストールの確認](/ja/dbms/operations/install/validation-checklist/)が済んでいれば、DB 作成とサーバー起動は省略します。

以下の Bash の `MACHBASE_HOME` は `machsql` があるローカルのインストール先です。`M89_HOST`、`M89_PORT`、`M89_USER` をサーバーアドレス、SQL ポート、ユーザー名に置き換えます。例の `SYS` は隔離した実習環境でのみ使ってください。別のアカウントでは[必要な権限](/ja/dbms/operations/security/privileges/)を確認します。

```bash
export MACHBASE_HOME=/opt/machbase
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp '実習用 DB のパスワード  ' M89_PASSWORD
export M89_PASSWORD
printf '\n'
```

DB を新しく作るのは、**管理者が新しい専用のインストール home を用意し、その home にまだ DB がない場合だけ**です。この場合はその home で `machadmin -c` で作成し、`machadmin -u` で起動します。

`M89_PORT` にはアプリから到達できる **実際の SQL ポート** を指定します。サーバーの `MACHBASE_PORT_NO` が `conf/machbase.conf` の `PORT_NO` より優先される場合があります。ポートマッピングがあれば、クライアントの接続ポートとサーバー内部のポートが異なることもあります。`M89_` はこの実習専用で、[連携例の環境変数](/ja/dbms/connect/#common-connection-information)と区別してください。

まずコンソールから接続し、プロンプトにパスワードを入力します。

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER"
```

`Mach>` でエディション、現在のデータベース、実習名の重複を確認します。プログラムが接続するデータベースも同じ方法で照合してください。

```sql
SELECT EDITION FROM V$VERSION;
SELECT CURRENT_DATABASE();
SHOW TABLES;
EXIT;
```

最初の結果が `STANDARD` で、`M89_DOCS` と `M89_ACL` がどちらもなければ新しく始められます。由来の分からない `M89_DOCS` があれば削除せず、別の実習環境を選んでください。`SHOW TABLES` と `EXIT` は `machsql` 専用のコマンドです。

| 実習 | ランタイムの準備 |
|---|---|
| SQL | DBMS 9.0 Standard サーバー、machsql |
| Python RAG | Python 3.10 以上と [BGE-M3 実習用パッケージ](/ja/dbms/ai-search/document-rag/#installation) |
| JDBC | Java 8 以上と VECTOR 対応の `machbase.jar` |
| Node | Node.js 18 以上と VECTOR 対応の ts-client |
| Go | Go 1.22 以上と VECTOR 対応の neo-client/v2 |
| .NET | この例は .NET 8 と `4.0-full` を指定した統合コネクターを使用 |

SQL だけを実習する場合、Python のモデル、ONNX、LLM は必要ありません。

native VECTOR SDK の実習では、サーバーと SDK の両方が CMI 4.0.5 をサポートしている必要があります。以前にインストールした wheel、JAR、npm、NuGet のファイルが残っていることがあるため、実際に読み込まれるファイルのバージョンを確認してください。

<a id="run-first-ref"></a>

## 最初の検索実習 {#run-first}

[89_quickstart.sql をダウンロード](/assets/dbms/ja/9.0/89_quickstart.sql)

保存先のディレクトリに移動し、次のコマンドを **1 回だけ** 実行します。ファイルと以下のコード全文は同じです。引数でパスワードを渡すとプロセス一覧に表示される場合があります。共有機器では `-p` を省略し、プロンプトでパスワードを入力してください。

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_quickstart.sql
```

すでに `M89_DOCS` がある場合は下の[繰り返し実行できるクエリ](#repeat)を使います。ファイルは段落を入力してインデックスを作成し、途中で HNSW インデックスを削除して IVF に置き換えます。文書別アクセスリスト `M89_ACL` は重複行の確認後に削除し、`M89_DOCS` は残します。途中で `ERR-` が出たら、最初からやり直す前に[残ったオブジェクト](/ja/dbms/ai-search/troubleshooting/#cleanup)を確認してください。

`VECTOR(3)` に入れる 3 つの数値は、検索構文と順位を比較するために決めた値です。この段階では実際の文章を埋め込むモデルは使用しません。

<details>
<summary>コード全体を表示</summary>

```sql
-- 9.0 の検索実習です。新しい実習用 DB で一度だけ実行し、M89_DOCS は残します。
CREATE TRANSACTION TABLE M89_DOCS (
 ID INTEGER PRIMARY KEY, TENANT INTEGER, DOC_ID INTEGER, BODY TEXT,
 V VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-numeric-v1')
);
INSERT INTO M89_DOCS VALUES(1,1,10,'ポンプのバルブと漏れの点検','[1,0,0]');
INSERT INTO M89_DOCS VALUES(2,1,10,'ポンプの振動・騒音点検',TO_VECTOR('[0.8,0.2,0]',3));
INSERT INTO M89_DOCS VALUES(3,1,20,'モーターのベアリング交換',TO_VECTOR('[0,1,0]',3));
INSERT INTO M89_DOCS VALUES(4,2,30,'別拠点のポンプ点検','[1,0,0]');
INSERT INTO M89_DOCS VALUES(5,1,40,'データベースのバックアップを復元','[0,0,1]');
INSERT INTO M89_DOCS VALUES(6,1,50,'ポンプ点検の埋め込み待ち',NULL);
SELECT ID,TENANT,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS ORDER BY ID;
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE FROM TEXT_SEARCH(
 TABLE M89_DOCS,TEXT BODY,QUERY_TEXT 'ポンプ',FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE FROM VECTOR_SEARCH(
 TABLE M89_DOCS,VECTOR V,QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
 SPACE 'm89-numeric-v1',METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;
CREATE INDEX M89_DOCS_TENANT ON M89_DOCS(TENANT) INDEX_TYPE BTREE;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V) INDEX_TYPE HNSW DISTANCE=COSINE;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 MODE AUTO,FILTER(TENANT=1),TOP_K 3) R;
DROP INDEX M89_DOCS_VECTOR;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_SCORE,R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE
 FROM HYBRID_SEARCH(TABLE M89_DOCS,VECTOR V,TEXT BODY,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT 'ポンプ',SPACE 'm89-numeric-v1',
 MODE AUTO,VECTOR_WEIGHT 0.5,VECTOR_CANDIDATES 10,TEXT_CANDIDATES 10,
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_SCORE DESC,R.ID;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=1;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER,DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
INSERT INTO M89_ACL VALUES(7,10);
SELECT R.ID,R.BODY FROM TEXT_SEARCH(TABLE M89_DOCS AS D,TEXT D.BODY,
 QUERY_TEXT 'ポンプ',FILTER(D.TENANT=1 AND EXISTS(
 SELECT 1 FROM M89_ACL A WHERE A.USER_ID=7 AND A.DOC_ID=D.DOC_ID)),TOP_K 10) R
 ORDER BY R.ID;
DROP TABLE M89_ACL;
SELECT R.ID,R.V_VECTOR_DISTANCE FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE EXACT,
 RESULT_PREFIX 'V_',FILTER(TENANT=1),TOP_K 3) R ORDER BY R.V_VECTOR_DISTANCE,R.ID;
BEGIN;
UPDATE M89_DOCS SET BODY='ポンプのバルブ点検手順の改訂',V=TO_VECTOR('[0.9,0.1,0]',3) WHERE ID=1;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
ROLLBACK;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,STATE,BUILD_PHASE,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT
 FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS PADDED;
SELECT VECTOR_DIM(TO_VECTOR('[3,4]',2)) AS DIM,VECTOR_NORM(TO_VECTOR('[3,4]',2)) AS NORM;
SELECT VECTOR_TO_JSON(VECTOR_NORMALIZE(TO_VECTOR('[3,4]',2))) AS UNIT_VECTOR;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),TO_VECTOR('[0,4]',2),'L2') AS D;
SELECT CAST(TO_VECTOR('[1,2,3]',3) AS FLOAT[3]);
-- 後片付けは別途実行します。 DROP TABLE M89_DOCS;
```

</details>

### 結果の読み方 {#reading-the-results}

| `TENANT=1` で検索した例 | 返された ID の順序 | 確認する点 |
|---|---|---|
| テキスト検索 | 2, 6, 1 | 6 番にも検索語「ポンプ」がある |
| ベクトル距離順の厳密検索 | 1, 2, 3 | 6 番にはベクトルがなく、4 番は別拠点 |
| ハイブリッド検索 | 2, 1, 6 | 両方の検索に現れた 2 番と 1 番が上位になり、6 番はテキストスコアで残る |
| ユーザー 7 のアクセスリストを適用 | 1, 2 | アクセスリストにある文書 10 の段落だけが残る |

この表は上記の 6 行と指定の質問・並べ替えを使った例です。段落やインデックスの状態が変わると、スコアや順位も変わることがあります。

1. 最初のクエリは 6 行を返します。ID 6 のベクトル全体が SQL NULL です。
2. `TEXT_SEARCH` は tenant=1 で「ポンプ」を含む ID 1、2、6 を返します。ID 4 は tenant=2 なので除外されます。スコアとその順序はインデックスの統計によって変わることがあります。
3. COSINE の厳密検索では ID 1 の距離が 0、ID 2 が約 0.0298575 です。ID 3 と 5 は共に距離が 1 なので、明示した `ORDER BY distance,ID` によって 3 が先になります。上位 3 件は 1、2、3 です。ベクトルが SQL NULL の ID 6 はベクトル検索から外れます。
4. HNSW インデックスがあっても、テナント条件で対象が少なくなる場合は `BTREE_EXACT` で実行されることがあります。この小さな例での `AUTO` の結果だけでは、大規模データでの ANN の再現率は判断できません。
5. 同じ VECTOR インデックスを削除し、IVF で作り直しました。HNSW と IVF を並べて比較するには、別々のテーブルに同じデータを入れてください。
6. アクセスリストのクエリは、ユーザー 7 が閲覧できる文書 10 の ID 1 と 2 を返します。EXISTS で登録の有無を確認するため、リストの行が重複しても元のチャンクは重複しません。
7. UPDATE 直後は新しい値が見えますが、ROLLBACK 後に ID 1 の原文とベクトルが元に戻ります。

<a id="repeat-ref"></a>

### 繰り返し実行できる検索 {#repeat}

`M89_DOCS` と BM25 インデックスが残っているので、次のブロックは単独で実行できます。最初の 2 つは拠点 1 だけを検索します。最後の `EXPLAIN FULL` はフィルターなしで検索を実行するので、隔離された実習環境で計画を確認する場合にだけ使ってください。

```sql
-- キーワードのみで検索
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE
FROM TEXT_SEARCH(TABLE M89_DOCS,TEXT BODY,QUERY_TEXT 'ポンプ',
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;

-- ベクトルだけを検索します。SQL の METRIC とスカラー関数の metric 引数を区別します。
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE
FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;

-- フィルターなしの計画は検索経路の確認用です。サービスのテナント条件や ACL 条件を外さないでください。
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE AUTO,TOP_K 3) R;
```

BM25 の既定のアナライザーは `CJK_EN` です。次の規則でトークンに分けます。

- 英字、数字、アンダースコアが連続する部分は一つのトークンとみなします。
- ハングル、漢字、ひらがな、カタカナは、一文字のトークンと、互いに重なる二文字のトークンに分割します。
- 形態素解析、翻訳、簡体字と繁体字の変換は行いません。

空白で区切った検索語は OR で結合します。`QUERY_TEXT` には通常のテキストを渡します。FTS の MATCH 式は直接実行できません。

既存の `KO_EN` インデックスは引き続き動作し、REBUILD してもアナライザーは変わりません。変更するには新しいインデックスを作成し、`WAIT` で準備完了を確認してから切り替えます。
