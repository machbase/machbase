---
type: docs
title: '11.9 運用と性能管理'
weight: 90
toc: true
---

検索と関係探索をサービスに適用する際に必要な、変更の反映、読み取り一貫性、資源管理と復旧の手順です。

## 変更が検索に反映される時点

TRANSACTIONテーブルのINSERT/UPDATE/DELETEと検索は、トランザクションの寿命に従います。
同じセッションの未コミットの変更は自分には見え、他の接続にはCOMMIT後の新しい読み取りsnapshotで
反映されます。

インデックスの種類によって反映のしかたが異なります。

- READY状態のBM25のDML変更は、元データと同じトランザクションに含まれます。最初の構築とREBUILDだけが
  バックグラウンドの作業です。
- HNSW/IVFは物理ファイルへの反映がバックグラウンドです。それでも検索は、同じsnapshotの未反映の
  変更分と現在の行を併せて確認するため、COMMITごとにREBUILDを呼ぶ必要はありません。

`WAIT` と `REBUILD` は、ユーザートランザクションの外で呼び出します。

### 本文を修正するとき

ベクトルを作るのはアプリケーションの役割です。本文を変えてもDBが新しい文のベクトルを生成することは
ないため、新しい本文とともに、同じモデルで作った新しいベクトルを保存する必要があります。

文書全体を差し替える場合は、新しいチャンクの埋め込みを先に作ってから、次の順序で処理します。

1. `BEGIN`
2. 該当する tenant/doc_id の既存チャンクをDELETE
3. 新しいチャンク全体をINSERT
4. `COMMIT`

11.3節のreplaceのコードがこの流れです。

### ロック競合の待機制限

既定値 `TRANSACTION_BUSY_TIMEOUT_MS=0` は、待たずにすぐbusyを返す方針です。
ロックが解放されるまで待つには `-1` を指定します。ローカルのconfに明示した値がこの既定値を
上書きすることがあります。接続単位で正の待機制限が必要な場合は、次のように設定します。

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS=5000;
```

クライアントの応答timeoutとサーバーのtransaction busy timeoutは別の値です。書き込みの応答を
受け取れなかったとしても、サーバーがrollbackしたと想定せず、一意なIDや業務キーで実際に反映されたかを
確認してから再試行します。

## 検索の状態と性能

### まず状態を確認する

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR
FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,
 PROCESSED_ROWS,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

- `STATE` は READY/BUILDING/REBUILDING/FAILED で、エラーコードとメッセージも併せて見ます。
- `PENDING_VECTOR_ROWS` は、物理インデックスへの反映を待っている**ベクトルの行数**です。ファイル数では
ありません。
- READYになった後も入力が続けば、pendingが再び生じることがあります。

| インデックス | 作成オプションと既定値 | 変更方法 |
|---|---|---|
| BM25 | ANALYZER='CJK_EN' または 'KO_EN' | analyzerの変更は新しいインデックスの作成 |
| HNSW | DISTANCE=COSINE, M=16(2～64), EF_CONSTRUCTION=200(M～4096), EF_SEARCH=100(1～10000), STORAGE_PRECISION=FLOAT32/FLOAT16 | 固定オプションは再作成 |
| IVF | DISTANCE=COSINE、LISTSは自動、PROBES=min(32,実際のLISTS) | PROBESのみSETで動的に変更 |

```sql
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=2;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

`WAIT` の既定の待機時間は60秒で、`TIMEOUT 0` は待たずに現在の状態だけを確認します。
待機時間が終わっても構築が取り消されることはないため、REBUILDの**受付**と**完了**を区別して
確認します。

`CREATE INDEX IF NOT EXISTS` は、名前が同じであれば既存の定義をそのまま残します。新しい要求の
距離関数や属性が既存のインデックスと同じかは検証しないため、実際にどの定義が生きて
いるかを管理ビューで確認してください。

インデックスのオプションには次の制約があります。

- HNSWのFLOAT16はインデックス内部の表現です。元のVECTOR列はFLOAT32のまま残ります。
- IVFの `LISTS` の自動値は、`min(1024,ceil(sqrt(ベクトルの行数)))` を求めたうえでメモリ予算に合わせて
  決めます。直接指定した `LISTS` が1024以下に制限されるという意味ではなく、明示した値を資源
  不足のために黙って下げることもありません。
- `PROBES` は1から実際の `LISTS` までで、変更する際にREBUILDは必要ありません。
- `LISTS` やHNSWの `M`/`EF` を `ALTER ... SET` で変更する構文はありません。

### 実際の経路とコスト

- `EXPLAIN` は実行前の計画です。`EXPLAIN FULL` は実際の問い合わせを実行するため負荷が発生します。
- `BTREE_EXACT` は条件インデックスで絞った行のExact計算、`ANN_DIRECT` はANN候補から
  始まる経路です。AUTOを使った場合は、どの経路だったかをまず確認します。
- `SOURCE_ROWS=0` は、その元データを全件巡回した回数が0であるという意味です。候補の元データのfetch、
  インデックスのI/O、フィルタの検証がなかったという意味ではありません。
- DELTA/EXACT_REFILL、IVF VISITS、FP64、BLOCK IO/CACHE は、それぞれ変更分、補完、探索量、
  キャッシュの影響を示します。BLOCK IOは物理SSDのread回数と同じではありません。
- HNSWは、インデックスで処理できるFILTERにB-tree Exactを使うことがあります。IVFは条件の
  選択度と事前探索の予算を見て、ExactとANNのいずれかを選びます。複雑なFILTERには通常の
  評価経路が残ります。
- 通常のSQLに `ORDER BY VECTOR_DISTANCE(...)` を書いても、ANNの使用が自動的に保証されることは
ありません。ANNが必要であれば、検索関係のVECTOR_SEARCHを使用してください。

### IVFの資源予算

IVFのメモリは、サーバー起動時の設定 `VECTOR_IVF_MEMORY_LIMIT` で決めます。既定値は
1 GiB（`1073741824`）、最小値は1 MiBで、実行中に `ALTER SYSTEM` で変更することはできません。
既定の1 GiBは BUILD 512 MiB、CACHE 256 MiB、SEARCH 256 MiB に分かれます。検索は同時に
8件まで有効化され、検索一件あたりの既定予算は32 MiBです。

この値は**IVF専用の予算**です。HNSW、元データのDBバッファ、通常のSQL、OSのファイルキャッシュを含む
プロセスRSS全体の上限ではありません。

ディスクの空きも併せて確認します。

- 学習の標本がBUILD予算より大きい場合は、一時ディスクを使用します。中心点と補助配列に必要な
  最小の容量まで不足していれば、エラーで終わります。
- 大きなインデックスを構築する間、ソートのstageと新しい検索ファイルが一時的に同時に存在します。最終ファイルの
  サイズだけを見ず、その分の空きを確保します。

性能を測るときは、初回検索のファイル検証および読み込みの時間と、warmな繰り返しの遅延を分けます。モデルの
推論時間、DBのexecuteと全fetch、rerank、LLMの生成時間も分けて記録してください。

## バックアップと互換性

### ツールの入出力

machsqlはVECTORを数値JSONとして表示します。次はクライアント側のformat/CSVのexportで、
モデルなしで進める11.1節の演習の後に実行できます。

```bash
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -c -t M89_DOCS -f m89_docs.fmt -I
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -o -f m89_docs.fmt -d m89_docs.csv -I
```

別の新しい演習DBに同じschemaとテーブルを用意したのであれば、同じformatで
`-i -f m89_docs.fmt -d m89_docs.csv -I` を使って適載します。

- CSVのベクトル配列にはカンマが含まれるため、quotingを維持してください。
- formatとCSVは、テーブルのDDL、インデックス、SPACEの設定を代替しません。
- 値のroundtripは、出力文字列の見た目だけでなく、FLOAT32の値、NULL、次元まで確認します。

```sql
SAVE DATA INTO '/サーバーで書き込み可能な演習用の絶対パス/m89_docs.csv'
AS SELECT ID,TENANT,DOC_ID,BODY,V FROM M89_DOCS ORDER BY ID;
```

SAVE DATAのパスはサーバー側のファイルシステムです。リモートサーバーに書かれたファイルは、クライアントの現在の
ディレクトリには作られません。

### バックアップと読み取り専用MOUNT

バックアップは新しい名前で実行します。次のパスは、サーバーが解釈するバックアップのパスです。

```sql
BACKUP DATABASE INTO DISK='m89_manual_backup';
MOUNT DATABASE 'm89_manual_backup' TO M89_BAK;
SELECT COUNT(*) AS BACKUP_ROWS FROM M89_BAK.SYS.M89_DOCS;
SELECT ID,BODY,VECTOR_DIM(V) AS DIM FROM M89_BAK.SYS.M89_DOCS ORDER BY ID;
UMOUNT DATABASE M89_BAK;
```

11.1節だけを実行した状態であれば `BACKUP_ROWS` は6です。MOUNTしたDBは読み取り専用で、ベクトル検索は
Exactの経路でのみ動作するため、MOUNT対象にREBUILDは行いません。

物理復元は、**同じ機能を含むバイナリを備えた新しい独立したhome**で進めます。

1. 復元するDBをあらかじめ `-c` で作成しません。
2. `machadmin -r <バックアップの絶対パス>` を実行します。業務DBを上書きしないよう、対象のhomeを
   再度確認します。
3. サーバーを起動し、データと索引の状態を確認してから `WAIT` します。

バックアップの範囲は次のとおりです。

- TRANSACTIONの元データとcatalogがバックアップに入っているか確認してください。
- BM25の資料は、元のSQLiteファイルに含まれます。
- HNSW/IVFは復元後に元データから新しいincarnationとして再構築されるため、物理ファイルをliveと
  共有しません。
- SQL catalogの論理RESTOREは、検索インデックスの物理復元を代替できません。

### 互換性

| 項目 | サポート内容 |
|---|---|
| DB形式 | 7.0 |
| プロトコル | 4.0.5 |
| METAバージョン | Standard 19.0、Cluster 18.0 |
| native VECTOR | VECTOR型コード173 |
| 新SDK → 検証済みの旧4.0.4サーバー | そのサーバーの既存のSQL/ARRAY/DECIMAL機能は維持、native VECTORは機能不足のエラー |
| 旧SDK → 新サーバー | VECTORのSQL関数があるサーバーであれば、JSONの数値文字列/TO_VECTORとVECTOR_TO_JSONの経路を使用 |

DBの起動、バックアップのMOUNT、物理復元には、サーバーとデータのMETAのmajor、minorがいずれも一致している必要が
あります。8.7の物理データとバックアップはMETAバージョンが異なるため8.9では拒否されます。したがって8.7から上がってくる
アップグレードは、論理的なデータの搬出と再適載として計画し、専用の環境で事前に確認します。

8.9の中では、Retentionのスケジュールのメタが追加されたことで、Standard METAが18から19に上がりました。
META 18で作成した既存の8.9 DBは起動時にアップグレードされますが、アップグレードされたDBを再びMETA 18の
エンジンで開くことはできません。詳しい範囲は
[バージョンと互換性](/dbms-8.9/reference/support-scope-constraints/compatibility-version/#dbms-89-array-meta)と
[8.9 Retentionの初回実行時刻](/dbms-8.9/reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility)に
あります。

新しいSDKパッケージをインストールしても、別のパスにある旧来のJARやassembly、moduleを読み込むことが
あります。実際のimportの経路、classpath、assemblyの位置を確認してください。

## 再帰SQLのサポート範囲

| 項目 | 現在の範囲 |
|---|---|
| 再帰の構造 | anchorと、直接の自己参照を1つ持つrecursive term、UNION/UNION ALL |
| 混在するCTE | 同じWITH RECURSIVEに、非再帰CTEと再帰CTEを併せて定義できる |
| 複数のconsumer | 同じ再帰producerの累積結果を独立して読む |
| 整数 | 反復中の範囲縮小を避けるためLONG/ULONGへ昇格。ID参照の型もそろえる |
| DECIMAL | anchorのprecision/scaleを保ち、再帰の値も同じドメインへCAST |
| 文字列の経路 | anchor/recursive termに十分なVARCHARの幅を明示。長い経路はコストと切り捨ての有無を確認 |
| 再帰UNIONの累積重複排除 | 整数、実数、DECIMAL、DATETIME、VARCHAR、BINARY、IP |
| 再帰UNIONの除外される型 | TEXT/CLOB/BLOB/JSON/ARRAY/VECTOR は明示的なエラー |
| UNION ALL の payload | 累積の重複排除なし。既存の行の運搬がサポートする型の範囲であり、大きな値、NULL、型は実際の問い合わせで確認 |

**サポートしない範囲:** 相互再帰、producerの外部相関参照、再帰term内の集計、ウィンドウ、
ソート、LIMIT、サブクエリ、SEARCH/CYCLE、Clusterへの伝播。

この一覧は再帰termの中で禁止される機能であり、最終のconsumerや非再帰CTEまで制限するものでは
ありません。たとえば最終consumerのGROUP BY/ORDER BYや、代表経路の選択に使うNOT EXISTSは、
上の演習のように使用できます。

次の三点はよく誤解される点です。

- PostgreSQLの再帰拡張のすべてや、SQL ServerのMAXRECURSIONオプションをサポートするわけではありません。
- デモCLIの depth 0～4 の制限はアプリ側の方針です。SQLエンジンの全体での最大反復回数が4という意味では
  ありません。
- parserのCTE展開の限度と、実行中の再帰反復回数および深さは、互いに別の概念です。

## 読み取り一貫性

再帰文が参照する複数のTRANSACTIONファイルは、読み取り時点が互いに混ざらないよう固定します。
読み取り状態を確保できない場合、部分的な結果を成功として返すことはありません。

| エラー・状態 | 意味と対処 |
|---|---|
| RECURSIVE_READ_CAPTURE | 読み取り状態の確保の競合。変更頻度、クエリの範囲、負荷を確認し、アプリの方針に従って再試行 |
| RECURSIVE_READ_CONTEXT | すでに読んだユーザートランザクションと、新しい文の読み取り時点をそろえられない |
| QUERY_TIMEOUT / キャンセル | クエリを失敗として扱い、同じ要求の部分的な結果を最終回答に使わない |
| MAX_QPX_MEM の超過 | 範囲、関係の種類、深さ、経路の幅を減らし、実行メモリを確認 |
| 再帰の構文・型のエラー | 実行していないbranchや空のanchorだからといって、静的なエラーを無視しない |

`RECURSIVE_READ_CONTEXT` が出たからといって、未コミットの変更が自動でrollbackされたわけではありません。
トランザクションを終えるか、明示的にROLLBACKするか、再試行するかは、アプリが決める必要があります。

現在の一貫性のepochは全体で共有されるため、無関係なテーブルのcommitや失敗したcommitの試みも、すでに
開始したユーザートランザクションと保守的に衝突することがあります。BEGINでまとめたという理由だけで
競合がなくなると想定しないでください。

再帰の結果は実行メモリ上に作られ、ディスクへのspillはサポートしません。consumer側のLIMITだけで
producerの反復が早く終わることはないため、`UNION ALL` には終了条件を入れます。経路の
数が急増する原因は、循環だけでなく分岐や平行な関係でもあります。

## 再帰の実行計画

次の二つの文を別々に実行します。FULLは実際のクエリを実行するため、計画を確認するだけでも
負荷が生じることがあります。

```sql
EXPLAIN WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
EXPLAIN FULL WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

計画で確認することは次のとおりです。

- 通常のEXPLAINの演算子ツリーで `RECURSIVE CTE RESULT`/`WORK` と、実際のテーブルの
  INDEX/FULL SCAN および key range を見ます。
- 同じ再帰producerを読むRESULT readerと、直前の作業集合を読むWORK readerを
  区別します。通常の非再帰CTEが繰り返しインライン展開されるコストは、これとは別です。
- 関係の順方向と逆方向には `(kb_id,source_id,predicate_id)` と
  `(kb_id,target_id,predicate_id)`、根拠には `(kb_id,target_kind,target_id,chunk_id)`
  のようなインデックスが有用です。実際のkey rangeがIDまで下りているかを確認します。
- EXACTのベクトル候補のスコア付けと、通常の構造テーブルのFULL SCANは区別して見ます。

次の三点は、計画の出力を読み誤りやすい箇所です。

- FULLは実行統計を提供しますが、一部の経路はプロファイルのみを返します。FULLの出力にFULL SCANの
  文字列がないという理由だけで、インデックスを使ったと判断してはなりません。
- CTE表示の ITERATIONS/ROWS/DUPLICATES が実際の実行後の値かを確認します。通常のEXPLAINの
  0は推定cardinalityではありません。UNION ALL の `DUPLICATES=0` は重複がないという意味ではなく、
  その重複を集計しないという意味です。
- インデックスの演算子が見えても、KB全体のインデックス範囲を繰り返し巡回すれば遅くなることがあります。アクセス範囲、
  SCANのopen/fetch、全体の実行時間を併せて見ます。

測定は、入力グラフ、フィルタ、文書量、質問を固定して進めます。初回実行とwarmな繰り返しを分け、
executeから全fetchまでを計ってください。

EXPLAINの公開列の幅は128バイトです。表示のインデント16を超える深さは `[DEPTH=N]` の行として
保存するため、計画のテキストを解析するツールはこの表示を処理する必要があります。

運用では、開始点の数、許可する関係、方向、深さ、訪問条件、選択する文書数を併せて制限します。
すべての経路を出力してから絞る方式と、必要な候補や代表経路だけを残す方式では、コストが異なります。
この演習の小さなグラフで測った値を、大規模環境の遅延保証として使ってはなりません。

## 詳細リファレンス

- [インデックスの作成、変更、完了待ち](/dbms-8.9/reference/sql/syntax/index-syntax/#transaction-search-indexes)
- [検索インデックスの状態とIVFメモリ](/dbms-8.9/reference/system-catalog/search-indexes/)
- [IVFメモリの設定](/dbms-8.9/reference/configuration/configuration/#vector_ivf_memory_limit)
- [TRANSACTIONのソート、LIMITと再帰の実行計画](/dbms-8.9/performance-tuning/performance-query-tuning/)
