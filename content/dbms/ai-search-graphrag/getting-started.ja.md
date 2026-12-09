---
type: docs
title: '11.1 はじめる'
weight: 10
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/getting-started/
---

{{< dbms_since "v8.9.0" >}}

この節では、数値ベクトルで検索SQLを身につけます。埋め込みモデルとLLMは必要ありません。

| 方式 | 適した出発点 | 必要な準備 | 結果の解釈 |
|---|---|---|---|
| BM25 | 製品名、エラーコード、正確な用語、キーワード | BODYのBM25インデックス | テキストスコアが大きいほど上位 |
| Exact vector | 小規模な文書、狭い業務条件、ANN精度の比較 | 保存ベクトルと質問ベクトル | 距離が小さいほど上位 |
| HNSW | 近傍グラフを用いたANN | VECTORのHNSWインデックス | 近似検索、グラフ資源を考慮 |
| ディスクIVF | インデックス全体をメモリに置きにくい規模 | VECTORのIVFインデックスと学習 | 一部のリストを検索し、PROBESで探索量を調節 |
| Hybrid | キーワードと意味を併せて反映 | BM25と質問・文書ベクトル | 二つの分岐の順位をRRFで結合 |

- **Standard のTRANSACTIONテーブルが対象**です。LOG/TAGのベクトル検索やClusterのサポートとは解釈しません。
- VECTORをサポートするプラットフォームは Linux x86-64、Darwin arm64、Windows x86-64 MinGW UCRT64 です。
  同じプラットフォームでも、インストールしたパッケージにVECTOR機能が含まれているか確認します。
- `VECTOR(n)` は有限のFLOAT32数値を1～65,536個保存します。数値ARRAYは宣言した上限の範囲で、行ごとに実際の長さが異なることがあります。
- 文書を段落・節・表・手順の単位の**チャンク**に分けて出典を保存すること、埋め込みモデルの実行、最終的なLLM呼び出しはアプリケーションが担当します。
- `TO_VECTOR('文章',1024)` は埋め込みAPIではありません。この関数は**数値配列のテキスト**をVECTORに変換します。
- HNSWとIVFはANN方式です。`MODE AUTO` はANNの強制ではなく、インデックスの状態、距離、フィルタに応じてExactの経路を選択することがあります。

## 接続の準備

以下のBashコマンドで、実際のインストールhomeと**演習サーバー**のアドレスおよびポートを指定します。すでに起動している演習サーバーがあれば、DB作成コマンドは必要ありません。

```bash
export MACHBASE_HOME=/opt/machbase89-lab
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp '실습 DB 비밀번호: ' M89_PASSWORD
export M89_PASSWORD
printf '\n'
```

DBを新しく作るのは、**管理者が新しい専用のインストールhomeを用意し、そのhomeにまだDBがない
場合だけ**です。この場合はそのhomeで `machadmin -c` で作成し、`machadmin -u` で
起動します。

ポートは三か所が一致していなければなりません。

- `M89_PORT` 環境変数
- 実際の `conf/machbase.conf` の `PORT_NO`
- 既存の `MACHBASE_PORT_NO` 環境変数（別のポートに設定されていれば修正します）

以降のSQLブロックは、たとえば `m89.sql` として保存し、次の形式で実行します。

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f m89.sql
```

| 演習 | ランタイムの準備 |
|---|---|
| SQL | DBMS 8.9 Standard サーバー、machsql |
| Python RAG | Python3.10以上、該当するPython SDK、下記の固定した埋め込みパッケージ |
| JDBC | Java8互換の例題、最新の machbase.jar |
| Node | Node18以上、VECTORが反映された ts-client |
| Go | Go1.22以上、VECTORが反映された neo-client/v2 |
| .NET | この例題は net8.0、最新の 4.0/full または Universal provider |

SQLだけを演習する場合、Pythonのモデル、ONNX、LLMは必要ありません。

native VECTOR SDKの演習では、サーバーとSDKの両方がCMI 4.0.5をサポートしている必要があります。以前に
インストールした wheel、JAR、npm、NuGet のファイルが残っていることがあるため、実際に読み込まれるファイルのバージョンを
確認してください。

## 最初の検索演習

次のブロック全体を `89_quickstart.sql` として保存し、上記の `machsql ... -f 89_quickstart.sql` で
実行します。同じ名前のオブジェクトがすでにある場合は実行を止め、先に整理してください。

作成したテーブルは後続の節の演習で使い続けるため、最後まで残しておきます。

最初の三つの数値は、文の意味を表した実際の埋め込みではなく、SQLの動作を確認するための仮のベクトルです。

[コード全体のダウンロード: 89_quickstart.sql](/assets/dbms-8.9/89_quickstart.sql)

<details>
<summary>コード全体を見る</summary>

```sql
-- 8.9 検索演習: 新しい専用DBで一度だけ実行する。M89_DOCSは最後まで残す。
CREATE TRANSACTION TABLE M89_DOCS (
 ID INTEGER PRIMARY KEY, TENANT INTEGER, DOC_ID INTEGER, BODY TEXT,
 V VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-numeric-v1')
);
INSERT INTO M89_DOCS VALUES(1,1,10,'펌프 밸브 점검과 누수 확인','[1,0,0]');
INSERT INTO M89_DOCS VALUES(2,1,10,'펌프 진동과 소음 점검',TO_VECTOR('[0.8,0.2,0]',3));
INSERT INTO M89_DOCS VALUES(3,1,20,'모터 베어링 교체',TO_VECTOR('[0,1,0]',3));
INSERT INTO M89_DOCS VALUES(4,2,30,'다른 사업장의 펌프 점검','[1,0,0]');
INSERT INTO M89_DOCS VALUES(5,1,40,'데이터베이스 백업 복원','[0,0,1]');
INSERT INTO M89_DOCS VALUES(6,1,50,'펌프 점검 임베딩 대기',NULL);
SELECT ID,TENANT,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS ORDER BY ID;
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE FROM TEXT_SEARCH(
 TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',FILTER(TENANT=1),TOP_K 3) R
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
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT '펌프',SPACE 'm89-numeric-v1',
 MODE AUTO,VECTOR_WEIGHT 0.5,VECTOR_CANDIDATES 10,TEXT_CANDIDATES 10,
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_SCORE DESC,R.ID;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=1;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER,DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
INSERT INTO M89_ACL VALUES(7,10);
SELECT R.ID,R.BODY FROM TEXT_SEARCH(TABLE M89_DOCS AS D,TEXT D.BODY,
 QUERY_TEXT '펌프',FILTER(D.TENANT=1 AND EXISTS(
 SELECT 1 FROM M89_ACL A WHERE A.USER_ID=7 AND A.DOC_ID=D.DOC_ID)),TOP_K 10) R
 ORDER BY R.ID;
DROP TABLE M89_ACL;
SELECT R.ID,R.V_VECTOR_DISTANCE FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE EXACT,
 RESULT_PREFIX 'V_',FILTER(TENANT=1),TOP_K 3) R ORDER BY R.V_VECTOR_DISTANCE,R.ID;
BEGIN;
UPDATE M89_DOCS SET BODY='펌프 밸브 점검 절차 개정',V=TO_VECTOR('[0.9,0.1,0]',3) WHERE ID=1;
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
-- 整理は別に実行: DROP TABLE M89_DOCS;
```

</details>

### 結果の読み方

1. 最初の照会は6行です。ID6のベクトル全体はSQL NULLです。
2. `TEXT_SEARCH` は tenant=1 で `펌프` を含むID1、2、6を返します。ID4は tenant=2 のため
   除外されます。テキストスコアとその順序は、索引の統計によって変わることがあります。
3. COSINE Exact検索では、ID1の距離は0、ID2は約0.0298575です。ID3とID5は距離がどちらも
   1なので、明示した `ORDER BY distance,ID` が表示順を決めます。したがってTop-3はID1、2、
   3です。ベクトルがSQL NULLであるID6は、ベクトル検索から除外されます。
4. HNSWインデックスがあっても、tenantフィルタが狭ければ `BTREE_EXACT` で実行されることがあります。この小さな
   例題で `AUTO` がうまく動いたことを、大規模なANN Recallの根拠としては使いません。
5. 同じVECTORインデックスをDROPした後、IVFで再作成しました。HNSWとIVFを並べて比較するには、
   別のテーブルに同じデータを適載する必要があります。
6. ACLの照会は、ユーザー7が読める文書10のID1と2を返します。ACLの行が重複していても、
   JOINではなくEXISTSを使っているため、元のチャンクは複製されません。
7. UPDATEの直後は新しい値が見えますが、ROLLBACKの後にID1の原文とベクトルが復元されます。

### 独立して再実行できる検索の例

テーブルとBM25が残っているため、次のブロックは単独で実行できます。

```sql
-- キーワードのみで検索
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE
FROM TEXT_SEARCH(TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;

-- ベクトルのみで検索: SQL文字列のMETRICと、scalar関数のmetric引数を区別する。
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE
FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;

-- フィルタなしの計画は経路確認用の診断である。サービスのtenant/ACLフィルタを外してはならない。
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE AUTO,TOP_K 3) R;
```

BM25の既定のanalyzerは `CJK_EN` です。トークンは次のように分割します。

- 英字、数字、アンダースコアが連続する部分は一つのトークンとみなします。
- ハングル、漢字、ひらがな、カタカナは、一文字のトークンと、互いに重なる二文字のトークンに分割します。
- 形態素解析、翻訳、簡体字と繁体字の変換は行いません。

検索語を空白で区切って書くとORで結合します。`QUERY_TEXT` は通常のテキストであり、FTSの
MATCH式をそのまま入れて実行するインターフェースではありません。

既存の `KO_EN` インデックスはそのまま動作し、REBUILDしてもanalyzerは変わりません。analyzerを
変えるには、新しいインデックスを作成し `WAIT` で準備を確認してから切り替えます。
