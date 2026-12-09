---
type: docs
title: '19.3.5 検索インデックスの状態とIVFメモリ'
weight: 80
toc: true
aliases:
  - /dbms-8.9/reference/system-catalog/search-indexes/
---

{{< dbms_since "v8.9.0" >}}

Standard Editionの検索インデックスとIVFの資源を照会する読み取り専用のビューです。

## V$TEXT_INDEXES

BM25インデックスの状態を返します。通常のB-treeは含みません。

| 列 | 型 | 意味 |
|---|---|---|
| DATABASE_ID / TABLE_ID / INDEX_ID | LONG | データベース、テーブル、インデックスのID |
| USER_ID | INTEGER | 所有者のID |
| DATABASE_NAME / TABLE_NAME / COLUMN_NAME / INDEX_NAME | VARCHAR | オブジェクトの名前 |
| STATE | VARCHAR | BUILDING/READY/REBUILDING/FAILED |
| ANALYZER | VARCHAR | テキスト解析器 |
| ACTIVE_GENERATION | LONG | 公開された検索の世代。0であれば、まだ公開した世代はない |
| BUILD_GENERATION | LONG | 構築中の世代 |
| ERROR_CODE | INTEGER | 構築エラーのコード。0であればエラーなし |
| LAST_ERROR | VARCHAR | エラーメッセージ、最大1024バイト |

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ANALYZER,ACTIVE_GENERATION,
 BUILD_GENERATION,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES;
```

## V$VECTOR_INDEXES

HNSWとIVFインデックスの状態を返します。BM25とB-treeは含みません。

| 列 | 型 | 意味 |
|---|---|---|
| DATABASE_ID | LONG | データベースのID |
| DATABASE_NAME | VARCHAR | データベースの名前 |
| USER_ID | INT | 所有者のID |
| TABLE_ID | LONG | テーブルのID |
| TABLE_NAME | VARCHAR | テーブルの名前 |
| COLUMN_NAME | VARCHAR | 対象の列 |
| INDEX_ID | LONG | インデックスのID |
| INDEX_NAME | VARCHAR | インデックスの名前 |
| STATE | VARCHAR | BUILDING/READY/REBUILDING/FAILED の状態 |
| METRIC | VARCHAR | 距離の方式 |
| DIMENSIONS | INT | ベクトルの次元 |
| PRECISION | VARCHAR | インデックスの保存精度 |
| COMMITTED_SEQ | LONG | コミットされた変更の順番 |
| INDEXED_SEQ | LONG | インデックスが反映した変更の順番 |
| PENDING_VECTOR_ROWS | LONG | 現在存在する non-NULL の未反映ベクトルの行数 |
| PENDING_VECTOR_BYTES | LONG | 未反映ベクトルのFLOAT32の元のバイト数 |
| SEGMENT_COUNT | LONG | セグメントの数 |
| REGISTERED_FILE_BYTES | LONG | manifestに登録されたファイルの論理サイズの合計（バイト） |
| MEMORY_BYTES | LONG | インデックスに帰属する現在の計測メモリ（バイト） |
| DISK_BYTES | LONG | 所有するファイルの長さの合計（バイト）。帰属が不明で計算できない場合はNULL |
| ACTIVE_GENERATION | LONG | 検索に公開した世代 |
| BUILD_GENERATION | LONG | 構築中の世代 |
| ERROR_CODE | INT | 構築エラーのコード。0はエラーなし |
| LAST_ERROR | VARCHAR | 直近の構築エラーの情報、最大1024バイト |
| INDEX_TYPE | VARCHAR | HNSW または IVF |
| LIST_COUNT | INT | IVFのリスト数 |
| PROBE_COUNT | INT | IVFの探索リスト数 |
| BUILD_PHASE | VARCHAR | IVFの構築段階 |
| PROCESSED_ROWS | LONG | IVFの現在の元データ巡回で処理した行数 |
| PEAK_BYTES | LONG | IVFに帰属するメモリの同時使用量の最大値（バイト）。HNSWは0 |

```sql
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,PROCESSED_ROWS,
 COMMITTED_SEQ,INDEXED_SEQ,PENDING_VECTOR_ROWS,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES;
```

### 状態の解釈

- READYであっても、その後の変更で未反映の行が生じることがあります。順番の差は未反映の行数ではありません。
- IVFのBUILD_PHASEは WAITING/PREPARE/SAMPLE/TRAIN/CREATE/WRITE/SEAL/VERIFY/PUBLISH で、
  構築がなければIDLE、失敗すればFAILED、MOUNTではDISABLEDです。
- PROCESSED_ROWSは全体の累積進捗率ではありません。TRAINはSAMPLEの値を保持し、
  WRITEの開始前に0へ初期化します。WAITING/IDLE/FAILED/DISABLED では0です。
  HNSWにIVFの進行段階は適用しません。
- REGISTERED_FILE_BYTESは登録されたファイルを一度ずつ合算します。DISK_BYTESは一時ファイルや残存ファイルも
  含むことがあります。いずれもディスクの割り当てブロック数や、デバイス全体の使用量ではありません。
- MEMORY_BYTESはRSSではありません。IVFのPEAK_BYTESは作業ごとの最大値の合計ではなく、
  インデックスに帰属するメモリの同時使用量の最大値です。同じインデックスのREBUILDで初期化はされません。
- MOUNTはバックアップの元データを変更しません。インデックスファイルが使用できない場合は、診断の状態と
  Exactの経路が使われている理由を確認し、MOUNTにREBUILDを実行してはなりません。

<a id="ivf-memory"></a>

## V$VECTOR_IVF_MEMORY

TOTAL、BUILD、CACHE、SEARCHのプールごとのメモリ状態を返します。

| 列 | 型 | 意味 |
|---|---|---|
| POOL | VARCHAR | プールの名前 |
| LIMIT_BYTES | LONG | プールの予算（バイト） |
| MEMORY_BYTES | LONG | 現在の実際の計測メモリ（バイト） |
| PEAK_BYTES | LONG | 実際の計測メモリの最大値（バイト） |
| OWNER_COUNT | LONG | 残存する割り当てを含む、メモリを所有するオブジェクトの数 |
| ACTIVE_COUNT | LONG | SEARCHの有効な予約の数。BUILD/CACHEはretire前の所有オブジェクトの数 |
| RESERVED_BYTES | LONG | 受付時の予約と、終了した作業の残存メモリ（バイト） |
| RETIRED_BYTES | LONG | 作業の終了後も残っているメモリ（バイト） |

```sql
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

OWNER_COUNTは、SEARCHの同時受付上限である8を超えることがあります。終了した作業の割り当てが残る
ためです。予約量と実際の使用量を同じ値として解釈してはなりません。
インデックスごとの計測に帰属しない共用のコストがあるため、インデックスごとの合計と全体の合計も異なることがあります。

## 照会権限と観測の時点

インデックスの状態ビューは、照会権限のあるオブジェクトを表示し、SYSは全体の一覧を確認できます。
ユーザートランザクションの過去のsnapshotや未コミットの状態ではなく、照会時点のコミットされた診断状態を
読みます。複数ファイルの単一時点のsnapshotは保証せず、DROPや排他的なDDLの進行中の項目は
照会から除外されることがあります。診断の照会がインデックスの設定を変更することはありません。

- [IVFメモリの設定](../../configuration/configuration/#vector_ivf_memory_limit)
- [検索インデックスの作成と変更](../../sql/syntax/index-syntax/#transaction-search-indexes)
