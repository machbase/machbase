---
type: dbms
title: 検索インデックスの運用と変更の反映
weight: 90
nextstep: ai-search/troubleshooting
toc: true
description: 元の行の変更、インデックスの準備状態、実際にクエリが選んだ検索経路を順に確認します。
aliases:
  - /dbms/ai-search-graphrag/operations/
  - /dbms-9.0/ai-search-graphrag/operations/
---

{{< dbms_since "v9.0.0" >}}

## 新しい段落が検索結果にない場合 {#when-a-new-passage-is-missing-from-results}

先に元の行を直接読み、文書の状態と版、ベクトルの有無を確認します。次に[インデックスのビュー](/ja/dbms/reference/system-catalog/search-indexes/)で状態と未処理件数を確認します。厳密検索で見つかるのに近似検索で見つからない場合に限り、探索設定と候補数を調整します。

## 検索状態の読み方 {#interpret-search-status}

| 確認内容 | 必要な準備 | 最初の確認点 |
|---|---|---|
| 本文またはベクトルが見つからない | [固定ベクトルの実習](/ja/dbms/ai-search/getting-started/#run-first)の `M89_DOCS` | 元の行、`V$TEXT_INDEXES`、`V$VECTOR_INDEXES` |
| インデックス設定の変更 | 実習用のインデックスが IVF かを確認 | `INDEX_TYPE`, `LIST_COUNT`, `PROBE_COUNT` |
| バックアップで結果が異なる | 元と同じビルドと形式で読み取り可能なバックアップイメージ | [マウントの別名とパス](/ja/dbms/reference/system-catalog/vstorage-mount/)、元の行数 |
| 再帰クエリの計画が読めない | [関係の実習 SQL](/ja/dbms/ai-search/knowledge-model/#setup) の `M89_G_` テーブル | 通常のカーソルで実行した `EXPLAIN` |

参照だけの場合は[状態の確認](#check-the-state-first)まで進めます。インデックス変更とバックアップは、[実行権限](/ja/dbms/operations/security/privileges/)を持つ管理者が別の実習環境で必要に応じて試します。

## 変更が検索に反映される時点 {#when-changes-become-visible-to-search}

TRANSACTION テーブルの変更が検索に現れる時点は、トランザクションの状態で決まります。INSERT、UPDATE、DELETE を実行したセッションではコミット前の変更も参照できます。ほかの接続には COMMIT 後の新しい読み取りスナップショットから反映されます。

インデックスの種類によって反映のしかたが異なります。

- READY 状態の BM25 の DML 変更は、元データと同じトランザクションに含まれます。最初の構築と REBUILD だけがバックグラウンドの作業です。
- HNSW と IVF はバックグラウンドでファイルに反映されます。検索時には同じスナップショットの未反映の変更と現在の行も確認するため、COMMIT ごとの REBUILD は不要です。

`WAIT` と `REBUILD` は、ユーザートランザクションの外で呼び出します。

### 本文を修正するとき {#when-you-change-the-body-text}

ベクトルを作るのはアプリケーションの役割です。本文を変えても DB が新しい文のベクトルを生成することはないため、新しい本文とともに、同じモデルで作った新しいベクトルを保存する必要があります。

文書全体を差し替える場合は、新しいチャンクの埋め込みを先に作ってから、次の順序で処理します。

1. `BEGIN`
2. 該当する tenant/doc_id の既存チャンクを DELETE
3. 新しいチャンク全体を INSERT
4. `COMMIT`

[文書 RAG](/ja/dbms/ai-search/document-rag/) の `replace` 処理はこの流れで動きます。

### ロック競合の待機制限 {#wait-limit-for-lock-contention}

同じ行や一意キーへの書き込みでは、相手のトランザクションが終了するまで待機する場合があります。行もキーも重ならない書き込みは並行できます。ロック待機中の DML にも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。オブジェクトの DDL ロックには別の `DDL_LOCK_TIMEOUT`（秒）を使います。

複数の TRANSACTION テーブルに対する変更は、同じ接続上で 1 つのトランザクションとしてコミットまたはロールバックします。コミット応答を受け取れなかった場合は、新しい接続で業務キーを使って結果を確認してから再試行してください。

## 検索の状態と性能 {#search-state-and-performance}

### まず状態を確認する {#check-the-state-first}

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR
FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,
 PROCESSED_ROWS,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

最初の検索実習の直後なら `M89_DOCS_TEXT` と `M89_DOCS_VECTOR` が 1 行ずつ表示されます。最終構成は BM25 と IVF です。ベクトルインデックスのリストは 2 個、`PROBE_COUNT` は 1 です。6 行のうち ID 6 は SQL NULL なので、ベクトルがあるのは 5 行です。ビューに該当名がなければ、接続先の DB とインデックス作成の成否を確認してください。

- `STATE` は READY/BUILDING/REBUILDING/FAILED で、エラーコードとメッセージも併せて見ます。
- `PENDING_VECTOR_ROWS` は、物理インデックスへの反映を待つ **ベクトルの行数** です。ファイル数ではありません。
- READY になった後も入力が続けば、pending が再び生じることがあります。

| インデックス | 作成オプションと既定値 | 変更方法 |
|---|---|---|
| BM25 | ANALYZER='CJK_EN' または 'KO_EN' | analyzer の変更は新しいインデックスの作成 |
| HNSW | DISTANCE=COSINE, M=16(2–64), EF_CONSTRUCTION=200(M–4096), EF_SEARCH=100(1–10000), STORAGE_PRECISION=FLOAT32/FLOAT16 | 固定オプションは再作成 |
| IVF | DISTANCE=COSINE、LISTS は自動、PROBES=min(32,実際の LISTS) | PROBES のみ SET で動的に変更 |

次は **リストが 2 つある実習用 IVF だけ** に適用する例です。最初の検索ファイルが途中で停止し、HNSW が残っている場合は `SET PROBES` を適用しないでください。`SET PROBES=2` と `REBUILD` は別の変更です。探索量の調整だけなら再構築は不要です。

```sql
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=2;
```

次の 2 文はインデックスの再構築を試す場合だけ実行します。

```sql
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

`WAIT` の既定の待機時間は 60 秒で、`TIMEOUT 0` は待たずに現在の状態だけを確認します。待機時間が終わっても構築が取り消されることはないため、REBUILD の**受付**と**完了**を区別して確認します。

`CREATE INDEX IF NOT EXISTS` は、名前が同じであれば既存の定義をそのまま残します。新しい要求の距離関数や属性が既存のインデックスと同じかは検証しないため、実際にどの定義が生きているかを管理ビューで確認してください。

インデックスのオプションには次の制約があります。

- HNSW の FLOAT16 はインデックス内部の表現です。元の VECTOR 列は FLOAT32 のまま残ります。
- IVF の `LISTS` を自動設定する場合、`min(1024,ceil(sqrt(ベクトルのある行数)))` を求め、メモリー予算に合わせて決定します。この式の 1024 は手動で指定した `LISTS` の上限ではありません。明示した値がリソース不足で暗黙に引き下げられることもありません。
- `PROBES` は 1 から実際の `LISTS` までで、変更する際に REBUILD は必要ありません。
- `LISTS` や HNSW の `M`/`EF` を `ALTER ... SET` で変更する構文はありません。

### 実際の経路とコスト {#the-actual-path-and-its-cost}

- `EXPLAIN` は実行前の計画です。`EXPLAIN FULL` は実際の問い合わせを実行するため負荷が発生します。
- `BTREE_EXACT` は条件インデックスで絞った行の Exact 計算、`ANN_DIRECT` は ANN 候補から始まる経路です。AUTO を使った場合は、どの経路だったかをまず確認します。
- `SOURCE_ROWS=0` は、その元データを全件巡回した回数が 0 であるという意味です。候補の元データの fetch、インデックスの I/O、フィルターの検証がなかったという意味ではありません。
- DELTA/EXACT_REFILL、IVF VISITS、FP64、BLOCK IO/CACHE は、それぞれ変更分、補完、探索量、キャッシュの影響を示します。BLOCK IO は物理 SSD の read 回数と同じではありません。
- HNSW は、インデックスで処理できる FILTER に B-tree Exact を使うことがあります。IVF は条件の選択度と事前探索の予算を見て、Exact と ANN のいずれかを選びます。複雑な FILTER には通常の評価経路が残ります。
- 通常の SQL に `ORDER BY VECTOR_DISTANCE(...)` を書いても、ANN が自動的に使われる保証はありません。近似検索を行う場合は `VECTOR_SEARCH` を使ってください。

### IVF の資源予算 {#ivf-resource-budget}

IVF のメモリは、サーバー起動時の設定 `VECTOR_IVF_MEMORY_LIMIT` で決めます。既定値は 1 GiB（`1073741824`）、最小値は 1 MiB で、実行中に `ALTER SYSTEM` で変更することはできません。既定の 1 GiB は BUILD 512 MiB、CACHE 256 MiB、SEARCH 256 MiB に分かれます。検索は同時に 8 件まで有効化され、検索一件あたりの既定予算は 32 MiB です。

この値は**IVF 専用の予算**です。HNSW、元データの DB バッファ、通常の SQL、OS のファイルキャッシュを含むプロセス RSS 全体の上限ではありません。

ディスクの空きも併せて確認します。

- 学習の標本が BUILD 予算より大きい場合は、一時ディスクを使用します。中心点と補助配列に必要な最小の容量まで不足していれば、エラーで終わります。
- 大きなインデックスを構築する間、ソートの stage と新しい検索ファイルが一時的に同時に存在します。最終ファイルのサイズだけを見ず、その分の空きを確保します。

性能を測るときは、初回検索のファイル検証および読み込みの時間と、warm な繰り返しの遅延を分けます。モデルの推論時間、DB の execute と全 fetch、rerank、LLM の生成時間も分けて記録してください。

## バックアップと互換性 {#backup-and-compatibility}

### ツールの入出力 {#tool-input-and-output}

`machsql` は VECTOR を数値の JSON 配列として表示します。[最初の検索](/ja/dbms/ai-search/getting-started/)の後、クライアント側で [machloader](/ja/dbms/reference/command-line-tools/machloader/) を使い、`-c` で書式ファイルを作ってから `-o` で書き出します。`-I` は進捗表示を減らします。既存のファイルと重複しないディレクトリで実行し、各作業の成否を確認してください。`-p` で渡すパスワードはプロセス一覧に表示される場合があります。

```bash
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -c -t M89_DOCS -f m89_docs.fmt -I
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -o -f m89_docs.fmt -d m89_docs.csv -I
```

別の新しい実習用 DB に同じスキーマとテーブルを準備したら、同じ書式ファイルを使い `-i -f m89_docs.fmt -d m89_docs.csv -I` で取り込みます。

- CSV のベクトル配列にはカンマが含まれるため、quoting を維持してください。
- format と CSV は、テーブルの DDL、インデックス、SPACE の設定を代替しません。
- 値の roundtrip は、出力文字列の見た目だけでなく、FLOAT32 の値、NULL、次元まで確認します。

```sql
SAVE DATA INTO '/absolute/writable/practice/path/m89_docs.csv'
AS SELECT ID,TENANT,DOC_ID,BODY,V FROM M89_DOCS ORDER BY ID;
```

SAVE DATA のパスはサーバー側のファイルシステムです。リモートサーバーに書かれたファイルは、クライアントの現在のディレクトリには作られません。

### バックアップと読み取り専用 MOUNT {#backup-and-read-only-mount}

以下は `SYS` が `M89_DOCS` を所有する専用の実習用 DB の例です。別のユーザーが作成した場合は、参照 SQL の所有者名を変更してください。`BACKUP DATABASE` は DB 全体をバックアップします。権限と空き容量を確認し、未使用のバックアップ先を指定します。`m89_manual_backup` はサーバーが解釈する名前です。

[第 16 章 バックアップと復元](/ja/dbms/backup/) · DB が 1 個でも名前省略はインスタンス全体です。マウントやオンライン復元には `BACKUP DATABASE MACHBASEDB` のように名前を明記します。

既定 DB に M89_DOCS がある例です。別 DB の場合は実際の名前に変更します。

```sql
BACKUP DATABASE MACHBASEDB INTO DISK='m89_manual_backup';
```

バックアップが成功し、[既存のマウント一覧](/ja/dbms/reference/system-catalog/vstorage-mount/)に `M89_BAK` がないことを確認してからマウントします。

```sql
MOUNT DATABASE 'm89_manual_backup' TO M89_BAK;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

一覧の `MOUNTDB` が `M89_BAK` で、`PATH` が今作成したイメージを指していることを確認します。マウントに失敗した場合や別のイメージであれば、検索や解除は行わずに中断します。`ERR-02839` は指定の別名が見つからない状態です。

```sql
SELECT COUNT(*) AS BACKUP_ROWS FROM M89_BAK.SYS.M89_DOCS;
SELECT ID,BODY,VECTOR_DIM(V) AS DIM FROM M89_BAK.SYS.M89_DOCS ORDER BY ID;
```

[最初の検索](/ja/dbms/ai-search/getting-started/)直後のイメージなら `BACKUP_ROWS` は 6、ID 1～5 は `DIM=3`、ID 6 の `DIM` は NULL です。マウントした DB は読み取り専用で、ベクトル検索は厳密検索の経路だけを使います。再構築は行わないでください。

すべての結果を読んでカーソルを閉じてから、今回マウントしたものだけを解除してください。

```sql
UMOUNT DATABASE M89_BAK;
```

> 下の物理復元には[別の全体バックアップ](/ja/dbms/backup/offline/)を使います。上の MACHBASEDB 単独イメージはマウントまたはオンライン復元用です。

物理復元は、**同じ機能を含むバイナリを備えた新しい独立した home**で進めます。

1. 復元する DB をあらかじめ `-c` で作成しません。
2. `machadmin -r <バックアップの絶対パス>` を実行します。本番 DB を上書きしないように対象のホームを再確認してください。
3. サーバーを起動し、データと索引の状態を確認してから `WAIT` します。

バックアップの範囲は次のとおりです。

- TRANSACTION の元データと catalog がバックアップに入っているか確認してください。
- バックアップには BM25 の原文とインデックス定義が含まれます。
- 復元後、HNSW と IVF は元データを基にインデックスファイルを作り直します。運用サーバーと復元サーバーはファイルを共有しません。
- SQL catalog の論理 RESTORE は、検索インデックスの物理復元を代替できません。

### 互換性 {#compatibility}

| 項目 | サポート内容 |
|---|---|
| DB 形式 | 7.0 |
| プロトコル | 4.0.5 |
| META バージョン | Standard 19.0, Cluster 18.0 |
| native VECTOR | VECTOR 型コード 173 |
| 新 SDK → 検証済みの旧 4.0.4 サーバー | そのサーバーの既存の SQL/ARRAY/DECIMAL 機能は維持、native VECTOR は機能不足のエラー |
| 旧 SDK → 新サーバー | VECTOR の SQL 関数があるサーバーであれば、JSON の数値文字列/TO_VECTOR と VECTOR_TO_JSON の経路を使用 |

DB の起動、バックアップのマウント、物理復元には、サーバーとデータの META のメジャー版とマイナー版が両方とも一致する必要があります。8.7 の物理データとバックアップは META の版が異なるため、9.0 では使用できません。8.7 からの移行は論理エクスポートと再取り込みを計画し、専用の環境で事前に確認します。

旧ストレージ形式のカタログを移行するには、論理エクスポートと再ロードが必要です。 [ストレージ形式をまたぐデータ移行](/ja/dbms/operations/install/upgrade/#storage-format-migration)

新しい SDK をインストールしても、別のパスから古い JAR、アセンブリ、モジュールを読み込むことがあります。実際のインポート元、クラスパス、アセンブリの場所を確認してください。

## 再帰 SQL のサポート範囲 {#recursive-sql-support-scope}

| 項目 | 現在の範囲 |
|---|---|
| 再帰構造 | 初期項と直接の自己参照が 1 つある再帰項を UNION または UNION ALL で結合 |
| 混在する CTE | 同じ WITH RECURSIVE に、非再帰 CTE と再帰 CTE を併せて定義できる |
| 複数箇所からの参照 | 同じ再帰クエリの累積結果を各参照先が独立して読み取る |
| 整数 | 反復中に値の範囲が狭まらないよう LONG または ULONG に拡張。参照先の ID の型もそろえる |
| DECIMAL | 初期項で精度と小数点以下の桁数を決め、再帰項の値も同じ型に CAST |
| 文字列の経路 | 初期項と再帰項で十分な VARCHAR の長さを指定。長い経路は処理負荷や末尾の切り捨てに注意 |
| 再帰 UNION の累積重複排除 | 整数、実数、DECIMAL、DATETIME、VARCHAR、BINARY、IP |
| 再帰 UNION で使えない型 | TEXT、CLOB、BLOB、JSON、ARRAY、VECTOR はエラー |
| UNION ALL の列 | 反復をまたいだ重複排除は行わない。値のサイズや NULL、データ型を実際のクエリで確認 |

**再帰項内の制約**  集計、ウィンドウ関数、並べ替え、LIMIT、サブクエリは使えません。相互再帰、再帰 CTE の外側への相関参照、SEARCH/CYCLE、Cluster への伝播にも対応していません。

再帰項内の制約は、最終結果を読み取るクエリや通常の非再帰 CTE には適用されません。たとえば実習のように、最終クエリの GROUP BY や ORDER BY、代表経路を選ぶための NOT EXISTS は使用できます。

次の三点はよく誤解される点です。

- 再帰を停止する深さと循環の条件を SQL に直接指定してください。`MAXRECURSION` オプションはサポートされていません。
- 実習用 CLI で指定できる深さが 0～4 なのは、このアプリの設定です。SQL エンジン全体が 4 回までしか反復できないという制限はありません。
- パーサーが CTE を展開できる上限と、実行時の再帰の反復回数や深さは別々に考えます。

## 読み取り一貫性 {#read-consistency}

再帰クエリで複数の TRANSACTION ファイルを参照するときは、読み取り時点が混在しないように固定します。読み取り状態を確保できなかった場合、途中の結果を成功として返すことはありません。

| エラー・状態 | 意味と対処 |
|---|---|
| RECURSIVE_READ_CAPTURE | 読み取り状態の確保の競合。変更頻度、クエリの範囲、負荷を確認し、アプリの方針に従って再試行 |
| RECURSIVE_READ_CONTEXT | すでに読んだユーザートランザクションと、新しい文の読み取り時点をそろえられない |
| QUERY_TIMEOUT / キャンセル | クエリを失敗として扱い、同じ要求の部分的な結果を最終回答に使わない |
| MAX_QPX_MEM の超過 | 範囲、関係の種類、深さ、経路の幅を減らし、実行メモリを確認 |
| 再帰の構文・型のエラー | 実行されない分岐や空の初期項でも静的検証が行われる。列、参照先、型を確認 |

`RECURSIVE_READ_CONTEXT` が発生しても、コミット前の変更は自動的にはロールバックされません。トランザクションを終了するか、明示的に ROLLBACK するか、再試行するかをアプリ側で決めます。

現在は読み取りの整合性を確認するための世代番号を全体で共有しています。ほかのテーブルへのコミットや、失敗したコミットの試みでも、開始済みのユーザートランザクションと競合したと判定される場合があります。BEGIN でまとめても競合は起こり得ます。

再帰の結果は実行時メモリーに置かれ、ディスクへの一時退避には対応していません。結果を読む側に LIMIT を付けても再帰の反復処理自体は終了しないため、`UNION ALL` には停止条件を指定します。循環のほか、分岐や同じ 2 点を結ぶ複数の関係でも経路の数が急増します。

## 再帰の実行計画 {#recursive-execution-plans}

[グラフ実習テーブル](/ja/dbms/ai-search/knowledge-model/#setup)を作成した DB で通常のカーソルか `machsql` を使います。`M89_DOCS` だけではここで参照する 2 つのテーブルを利用できません。

次の二つの文を別々に実行します。FULL は実際のクエリを実行するため、計画を確認するだけでも負荷が生じることがあります。

```sql
EXPLAIN WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
EXPLAIN FULL WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

計画で確認することは次のとおりです。

- 通常の EXPLAIN の演算子ツリーで `RECURSIVE CTE RESULT`/`WORK` と、実際のテーブルの INDEX/FULL SCAN および key range を見ます。
- 再帰処理の累積結果を読む RESULT と直前の作業集合を読む WORK を区別してください。通常の非再帰 CTE を繰り返しインライン展開するコストは別に確認します。
- 関係の順方向と逆方向には `(kb_id,source_id,predicate_id)` と `(kb_id,target_id,predicate_id)`、根拠には `(kb_id,target_kind,target_id,chunk_id)` のようなインデックスが有用です。実際の key range が ID まで下りているかを確認します。
- EXACT のベクトル候補のスコア付けと、通常の構造テーブルの FULL SCAN は区別して見ます。

次の三点は、計画の出力を読み誤りやすい箇所です。

- FULL は実行統計を提供しますが、一部の経路はプロファイルのみを返します。FULL の出力に FULL SCAN の文字列がないという理由だけで、インデックスを使ったと判断してはなりません。
- CTE 表示の ITERATIONS/ROWS/DUPLICATES が実際の実行後の値かを確認します。通常の EXPLAIN の 0 は推定 cardinality ではありません。UNION ALL の `DUPLICATES=0` は重複がないという意味ではなく、その重複を集計しないという意味です。
- インデックスの演算子が見えても、KB 全体のインデックス範囲を繰り返し巡回すれば遅くなることがあります。アクセス範囲、SCAN の open/fetch、全体の実行時間を併せて見ます。

測定は、入力グラフ、フィルタ、文書量、質問を固定して進めます。初回実行と warm な繰り返しを分け、execute から全 fetch までを計ってください。

EXPLAIN の公開列の幅は 128 バイトです。表示のインデント 16 を超える深さは `[DEPTH=N]` の行として保存するため、計画のテキストを解析するツールはこの表示を処理する必要があります。

運用では、開始点の数、許可する関係、方向、深さ、訪問条件、選択する文書数を併せて制限します。すべての経路を出力してから絞る方式と、必要な候補や代表経路だけを残す方式では、コストが異なります。この実習の小さなグラフで測った値を、大規模環境の遅延保証として使ってはなりません。

## 詳細リファレンス {#detailed-reference}

- [インデックスの作成、変更、完了待ち](/ja/dbms/sql/syntax/index-syntax/#transaction-search-indexes-ref)
- [検索インデックスの状態と IVF メモリ](/ja/dbms/reference/system-catalog/search-indexes/)
- [IVF メモリの設定](/ja/dbms/reference/configuration/configuration/#vector_ivf_memory_limit)
- [TRANSACTION のソート、LIMIT と再帰の実行計画](/ja/dbms/operations/tuning/performance-query-tuning/)
