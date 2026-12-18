---
type: dbms-v2
title: "V$TEXT_INDEXES とベクトルインデックスの状態"
weight: 80
toc: true
original: /ja/dbms/reference/system-catalog/search-indexes/
description: "追加した文書が BM25 検索やベクトル検索で見つからない場合に、公開中の世代、未反映の行、IVF のメモリ使用量を確認します。"
nextstep: ai-search/operations
---

追加した保守文書が検索結果に出ない場合は、まず検索方法を区別してください。通常の SQL インデックスと検索インデックスは別々の一覧で確認します。

{{< dbms_since "v9.0.0" >}}

以下の診断ビューは **Standard Edition** で使います。必要な検索機能と権限があるか先に確認してください。

| 確認したい問題 | 使用するビュー | 最初に見る値 |
|---|---|---|
| BM25 で新しい段落が検索できない | [V$TEXT_INDEXES](#vtext_indexes) | `STATE` と検索に公開した `ACTIVE_GENERATION` |
| 入力したベクトルが候補に含まれない | [V$VECTOR_INDEXES](#vvector_indexes) | `INDEX_TYPE`、`PENDING_VECTOR_ROWS`、エラー |
| IVF の処理が待機する、メモリが不足する | [V$VECTOR_IVF_MEMORY](#ivf-memory) | プール別の `LIMIT_BYTES`、`RESERVED_BYTES`、`RETIRED_BYTES` |
| 主キーまたは UNIQUE インデックスが見当たらない | [M$SYS_INDEXES](/ja/dbms-v2/reference/system-catalog/meta/#msys_indexes) | キーの種類と[列順](/ja/dbms-v2/reference/system-catalog/meta/#msys_index_columns) |

まず DB、所有者、対象テーブル、インデックスの名前を照合してください。利用可能なインデックスがあっても、条件と検索モードによって全候補を厳密に比較する経路が選択される場合があります。[実行計画と実際の検索](/ja/dbms-v2/ai-search/operations/)で確認します。

## V$TEXT_INDEXES {#vtext_indexes}

BM25 インデックスの状態を返します。通常の B-tree は含みません。

| 列 | 型 | 意味 |
|---|---|---|
| DATABASE_ID / TABLE_ID / INDEX_ID | LONG | データベース、テーブル、インデックスの ID |
| USER_ID | INTEGER | 所有者の ID |
| DATABASE_NAME / TABLE_NAME / COLUMN_NAME / INDEX_NAME | VARCHAR | オブジェクトの名前 |
| STATE | VARCHAR | BUILDING/READY/REBUILDING/FAILED |
| ANALYZER | VARCHAR | テキスト解析器 |
| ACTIVE_GENERATION | LONG | 公開された検索の世代。0 であれば、まだ公開した世代はない |
| BUILD_GENERATION | LONG | 構築中の世代 |
| ERROR_CODE | INTEGER | 構築エラーのコード。0 であればエラーなし |
| LAST_ERROR | VARCHAR | エラーメッセージ、最大 1024 バイト |

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ANALYZER,ACTIVE_GENERATION,
 BUILD_GENERATION,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES;
```

| 状態 | 次に確認 |
|---|---|
| 0 行 | 検索インデックスの有無、現在の DB、テーブルの照会権限を確認します。通常の KEYWORD インデックスや B-tree はここには表示されません。 |
| `BUILDING` | `ACTIVE_GENERATION` が 0 なら、まだ公開された世代はありません。 |
| `REBUILDING` | 現在利用できる世代と新しく構築している世代を区別してください。 |
| `FAILED` | `ERROR_CODE` と `LAST_ERROR` を記録し、[検索のトラブルシューティング](/ja/dbms-v2/ai-search/troubleshooting/)で原因を確認してください。 |
| `READY` | 実際の検索式、アナライザー、アクセスできる文書の範囲も確認します。 |

## V$VECTOR_INDEXES {#vvector_indexes}

HNSW と IVF インデックスの状態を返します。BM25 と B-tree は含みません。

| 列 | 型 | 意味 |
|---|---|---|
| DATABASE_ID | LONG | データベースの ID |
| DATABASE_NAME | VARCHAR | データベースの名前 |
| USER_ID | INT | 所有者の ID |
| TABLE_ID | LONG | テーブルの ID |
| TABLE_NAME | VARCHAR | テーブル名 |
| COLUMN_NAME | VARCHAR | 対象の列 |
| INDEX_ID | LONG | インデックスの ID |
| INDEX_NAME | VARCHAR | インデックス名 |
| STATE | VARCHAR | BUILDING/READY/REBUILDING/FAILED の状態 |
| METRIC | VARCHAR | 距離の方式 |
| DIMENSIONS | INT | ベクトルの次元 |
| PRECISION | VARCHAR | インデックスの保存精度 |
| COMMITTED_SEQ | LONG | コミットされた変更の順番 |
| INDEXED_SEQ | LONG | インデックスが反映した変更の順番 |
| PENDING_VECTOR_ROWS | LONG | 現在存在する non-NULL の未反映ベクトルの行数 |
| PENDING_VECTOR_BYTES | LONG | 未反映ベクトルの FLOAT32 の元のバイト数 |
| SEGMENT_COUNT | LONG | セグメントの数 |
| REGISTERED_FILE_BYTES | LONG | manifest に登録されたファイルの論理サイズの合計（バイト） |
| MEMORY_BYTES | LONG | インデックスに帰属する現在の計測メモリ（バイト） |
| DISK_BYTES | LONG | 所有するファイルの長さの合計（バイト）。帰属が不明で計算できない場合は NULL |
| ACTIVE_GENERATION | LONG | 検索に公開した世代 |
| BUILD_GENERATION | LONG | 構築中の世代 |
| ERROR_CODE | INT | 構築エラーのコード。0 はエラーなし |
| LAST_ERROR | VARCHAR | 直近の構築エラーの情報、最大 1024 バイト |
| INDEX_TYPE | VARCHAR | HNSW または IVF |
| LIST_COUNT | INT | IVF のリスト数 |
| PROBE_COUNT | INT | IVF の探索リスト数 |
| BUILD_PHASE | VARCHAR | IVF の構築段階 |
| PROCESSED_ROWS | LONG | IVF の現在の元データ巡回で処理した行数 |
| PEAK_BYTES | LONG | IVF に帰属するメモリの同時使用量の最大値（バイト）。HNSW は 0 |

```sql
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,PROCESSED_ROWS,
 COMMITTED_SEQ,INDEXED_SEQ,PENDING_VECTOR_ROWS,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES;
```

### 状態の解釈 {#interpreting-the-state}

次は[保守文書検索の実習](/ja/dbms-v2/cookbook/hybrid-search/)のベクトルインデックスで見られる結果の一例です。

| INDEX_TYPE | STATE | BUILD_PHASE | PROCESSED_ROWS | COMMITTED_SEQ | INDEXED_SEQ | PENDING_VECTOR_ROWS |
|---|---|---|---:|---:|---:|---:|
| IVF | READY | IDLE | 0 | 5 | 5 | 0 |

現在構築中の作業がないため `PROCESSED_ROWS` は 0 です。保存済み文書が 0 件という意味ではありません。変更の連番は一致し、未反映のベクトル行は 0 件です。ベクトルが NULL の文書は未反映行に数えないため、[テキスト検索で見つかる文書](/ja/dbms-v2/cookbook/hybrid-search/)がベクトルの結果にはない場合があります。

- READY であっても、その後の変更で未反映の行が生じることがあります。順番の差は未反映の行数ではありません。
- IVF の BUILD_PHASE は WAITING/PREPARE/SAMPLE/TRAIN/CREATE/WRITE/SEAL/VERIFY/PUBLISH で、構築がなければ IDLE、失敗すれば FAILED、MOUNT では DISABLED です。
- PROCESSED_ROWS は全体の累積進捗率ではありません。TRAIN は SAMPLE の値を保持し、 WRITE の開始前に 0 へ初期化します。WAITING/IDLE/FAILED/DISABLED では 0 です。 HNSW に IVF の進行段階は適用しません。
- REGISTERED_FILE_BYTES は登録されたファイルを一度ずつ合算します。DISK_BYTES は一時ファイルや残存ファイルも含むことがあります。いずれもディスクの割り当てブロック数や、デバイス全体の使用量ではありません。
- MEMORY_BYTES は RSS ではありません。IVF の PEAK_BYTES は作業ごとの最大値の合計ではなく、インデックスに帰属するメモリの同時使用量の最大値です。同じインデックスの REBUILD で初期化はされません。
- MOUNT はバックアップの元データを変更しません。インデックスファイルが使用できない場合は、診断の状態と Exact の経路が使われている理由を確認し、MOUNT に REBUILD を実行してはなりません。

<a id="ivf-memory"></a>

## V$VECTOR_IVF_MEMORY {#vvector_ivf_memory}

TOTAL、BUILD、CACHE、SEARCH のプールごとのメモリ状態を返します。

| 列 | 型 | 意味 |
|---|---|---|
| POOL | VARCHAR | プールの名前 |
| LIMIT_BYTES | LONG | プールの予算（バイト） |
| MEMORY_BYTES | LONG | 現在の実際の計測メモリ（バイト） |
| PEAK_BYTES | LONG | 実際の計測メモリの最大値（バイト） |
| OWNER_COUNT | LONG | 残存する割り当てを含む、メモリを所有するオブジェクトの数 |
| ACTIVE_COUNT | LONG | SEARCH の有効な予約の数。BUILD/CACHE は retire 前の所有オブジェクトの数 |
| RESERVED_BYTES | LONG | 受付時の予約と、終了した作業の残存メモリ（バイト） |
| RETIRED_BYTES | LONG | 作業の終了後も残っているメモリ（バイト） |

```sql
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

既定の上限は `TOTAL` が 1 GiB、`BUILD` が 512 MiB、`CACHE` と `SEARCH` が各 256 MiB です。`TOTAL` は全体を表しているため、ここに 3 つのプールの値を加えると上限を二重に数えてしまいます。

- 新しい検索が待機する場合は、最初に `SEARCH` の `ACTIVE_COUNT` と `RESERVED_BYTES` を確認してください。
- 処理が終了しても空き容量が不足する場合は `RETIRED_BYTES` を照合し、結果カーソルとトランザクションが終了したか確認してください。
- 次の処理に使えるメモリの余裕は、最大使用量 `PEAK_BYTES` だけでは判断できません。

OWNER_COUNT は、SEARCH の同時受付上限である 8 を超えることがあります。終了した作業の割り当てが残るためです。予約量と実際の使用量を同じ値として解釈してはなりません。インデックスごとの計測に帰属しない共用のコストがあるため、インデックスごとの合計と全体の合計も異なることがあります。

## 照会権限と状態の観測時点 {#query-privileges-and-when-status-is-measured}

インデックスの状態ビューは、照会権限のあるオブジェクトを表示し、SYS は全体の一覧を確認できます。ユーザートランザクションの過去の snapshot や未コミットの状態ではなく、照会時点のコミットされた診断状態を読みます。複数ファイルの単一時点の snapshot は保証せず、DROP や排他的な DDL の進行中の項目は照会から除外されることがあります。診断の照会がインデックスの設定を変更することはありません。

- [IVF メモリの設定](/ja/dbms-v2/reference/configuration/configuration/#vector_ivf_memory_limit)
- [検索インデックスの作成と変更](/ja/dbms-v2/sql/syntax/index-syntax/#transaction-search-indexes-ref)
