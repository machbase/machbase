---
type: dbms-v2
title: "PVO ステートメントキャッシュの設定と状態確認"
weight: 40
toc: true
original: /ja/dbms/reference/configuration/pvo-cache/
description: "設定した上限と実際の使用量、SQL ごとの実行計画数、使用中のハンドル数を区別します。"
nextstep: reference/system-catalog/virtual-table-full
---

画面を更新しても以前の温度が表示されますか。PVO ステートメントキャッシュは、SQL を解析・検証・最適化して作成した実行計画を再利用します。結果の行は現在の条件と[トランザクションの読み取り時点](/ja/dbms-v2/architecture/visibility/)に従って読み直します。値が更新されない場合は、まずバインド値、時刻範囲、接続のトランザクションを確認してください。

{{< dbms_since >}}

**Standard Edition** のグローバルキャッシュです。8.5 の結果キャッシュとは保存する対象が異なります。[8.7 でサポートが終了した結果キャッシュ](/ja/dbms-v2/reference/configuration/configuration/#removed-properties-870)の設定を移行するときは、まず用途を確認します。

| 質問 | 確認先 |
|---|---|
| どのような上限が設定されていますか。 | [V$PROPERTY](#checking-cache-settings) でキーごとの適用値と組み込み既定値を照合 |
| 計画は再利用されていますか。 | [V$PVO_CACHE_STAT](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_stat) の `CACHE_HIT` と `CACHE_MISS` の変化 |
| 1 つの SQL に複数の計画が必要ですか。 | [V$PVO_CACHE_LIST](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_list) の `HANDLE_COUNT` と `BUSY_COUNT` |
| 再割り当て時に項目が頻繁に追い出されますか。 | `EVICT_COUNT` とメモリ上限、エントリ数の上限を一緒に確認 |

## プロパティ一覧 {#properties}

| プロパティ | 既定値 | 範囲 | 動的変更 | 説明 |
|----------|--------|------|----------|------|
| `PVO_CACHE_ENABLE` | 1 | 0~1 | 可 | PVO Cache の有効化。0=無効、1=有効 |
| `PVO_CACHE_MAX_MEMORY_SIZE` | 268435456 | 32768~2^64-1 | 可 | PVO キャッシュ全体の最大メモリ（バイト）。既定は 256 MiB |
| `PVO_CACHE_SHARD_COUNT` | 16 | 1~256 | 不可 | キャッシュのシャード数。変更にはサーバーの再起動が必要 |
| `PVO_CACHE_MAX_SQL_ENTRIES` | 0 | 0~2^64-1 | 可 | キャッシュに保持する SQL エントリーの最大数。0=無制限 |
| `PVO_CACHE_MAX_PLANS_PER_SQL` | 512 | 1~512 | 可 | SQL 1 文当たりの最大計画数（ハンドル数） |

## プロパティの詳細 {#property-details}

### PVO_CACHE_ENABLE {#pvo_cache_enable}

PVO Statement Cache を有効にするかどうかを設定します。

```
PVO_CACHE_ENABLE = 1
```

### PVO_CACHE_MAX_MEMORY_SIZE {#pvo_cache_max_memory_size}

PVO Cache 全体が使用できる最大メモリサイズ（バイト）です。設定値は `PVO_CACHE_SHARD_COUNT` に従って均等に分配されます。

```
PVO_CACHE_MAX_MEMORY_SIZE = 536870912   # 512MB
```

### PVO_CACHE_SHARD_COUNT {#pvo_cache_shard_count}

キャッシュ内部のシャード数です。初期化時のみ適用されるため、変更にはサーバーの再起動が必要です。同時接続数が多い環境では、シャード数を増やすとロック競合を軽減できます。

```
PVO_CACHE_SHARD_COUNT = 32
```

### PVO_CACHE_MAX_SQL_ENTRIES {#pvo_cache_max_sql_entries}

PVO Cache に保持できる SQL エントリーの最大数です。0 は無制限です。値を設定するとシャード数に応じて分配されます。

```
PVO_CACHE_MAX_SQL_ENTRIES = 10000
```

### PVO_CACHE_MAX_PLANS_PER_SQL {#pvo_cache_max_plans_per_sql}

1 つの SQL に対して保持できる計画数の上限です。同じ SQL でもバインドパラメーターの型によって違う計画が作られることがあります。

```
PVO_CACHE_MAX_PLANS_PER_SQL = 256
```

## 動的変更 {#dynamic-change}

{{< callout type="warning" >}}
次のコマンドは同じサーバーのほかのユーザーが使うキャッシュにも影響します。状態を確認するだけなら[読み取り専用の照会](#checking-cache-settings)に進んでください。変更するときは `ALTER SYSTEM` 権限と変更前の適用値を確認し、必要な項目だけを実行します。
{{< /callout >}}

サーバーを再起動せずに変更できるプロパティは、`ALTER SYSTEM SET` で適用します。

```sql
-- PVO Cacheを有効化
ALTER SYSTEM SET PVO_CACHE_ENABLE = 1;

-- 最大メモリを512MBに変更
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;

-- SQLエントリー数を制限
ALTER SYSTEM SET PVO_CACHE_MAX_SQL_ENTRIES = 5000;
```

## キャッシュの初期化 {#clearing-the-cache}

次のコマンドは PVO に保存された実行計画を消去します。キャッシュを空にすると、次の検索から必要な計画を再び準備します。既存の接続で値が変わらないという理由で、最初にキャッシュを初期化しないでください。

```sql
ALTER SYSTEM FLUSH PVO_CACHE;
```

## キャッシュの状態確認 {#checking-cache-settings}

サーバー起動後に値を変更した場合、`VALUE` と `DEFLT` が異なることがあります。最初のクエリは適用値を表示し、次のクエリは既定値と比較します。

```sql
SELECT name, value
  FROM v$property
 WHERE name LIKE 'PVO_CACHE%'
 ORDER BY name;
```

```sql
SELECT name, value, deflt
FROM v$property
WHERE name LIKE 'PVO_CACHE%'
ORDER BY name;
```

### キャッシュ全体と SQL ごとの状態を比較する {#compare-the-whole-cache-with-individual-sql-statements}

```sql
SELECT cache_entry_count, cache_handle_count, cache_memory_usage,
       cache_max_memory_size, cache_hit, cache_miss,
       build_fail, evict_count, flush_count
FROM v$pvo_cache_stat;

SELECT handle_count, busy_count, hit_count, build_in_progress
FROM v$pvo_cache_list
ORDER BY hit_count DESC LIMIT 5;
```

| 観測結果 | 解釈と次の確認 |
|---|---|
| `CACHE_HANDLE_COUNT` が `CACHE_ENTRY_COUNT` より大きい | 1 つの SQL に複数の実行計画が存在する場合があります。SQL ごとの `HANDLE_COUNT` を照合します。 |
| `CACHE_HIT` と `CACHE_MISS` がどちらも大きい | 累積件数だけでは最近の変化を判断できません。同じサーバーで観測区間の前後の差を比較してください。 |
| `EVICT_COUNT` が増加 | `CACHE_MEMORY_USAGE` と `CACHE_MAX_MEMORY_SIZE` を同じ単位で比較し、エントリ数の上限も確認します。 |
| `FLUSH_COUNT` が増加 | 管理者が直接消去したか、同じ時点に DDL が実行されたかを確認してください。 |

2 番目の照会は SQL ごとの保有計画数と使用中の数を表示し、SQL 本文は出力しません。特定の文を識別する必要がある場合だけ `QUERY` を必要な範囲で確認し、共有資料では入力値を隠してください。再起動後も変更を維持するには、対象サーバーの設定ファイルに記録します。
