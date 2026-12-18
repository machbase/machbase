---
type: dbms-v2
title: "クエリの遅延、空の結果、メモリエラー"
weight: 40
toc: true
description: "処理が遅いのか、正常に終了しても結果が異なるのか、エラーで終了したのかに応じて、確認する情報を選びます。"
original: /ja/dbms/troubleshooting/performance/
---

{{< dbms_since >}}

| 症状 | 確認する箇所 |
|---|---|
| 特定の検索だけが遅い | [検索時間と実行計画](#slow) |
| 収集直後に行がない、または時刻がずれる | [接続先と時間範囲](#search-results) |
| 同時刻の行で `ERR-02391` | [同順位の解消基準](/ja/dbms-v2/troubleshooting/tie-conflict/) |
| `MAX_QPX_MEM` 関連のエラーまたはプロセスメモリの急増 | [メモリの使用箇所](#memory-out-of) |
| 別セッションの書き込み中に待機、または `ERR-02031` | [TRANSACTION の競合](#write-conflict) |

<a id="slow"></a>

## クエリが遅い場合 {#a-query-is-slow}

対象 SQL、バインド値の範囲、開始・終了時刻、期待行数と実際の行数を記録します。

まず別の管理接続から実行中の文を確認します。同じ時間帯に収集プログラムやアプリのログで待ち時間が増えた区間も探します。

```sql
SELECT ID, SESS_ID, STATE, QUERY
  FROM V$STMT
 ORDER BY ID;
```

遅い検索の実際の `SELECT` の前に `EXPLAIN` を付けます。以下は書式です。[実行可能な LOG の例](/ja/dbms-v2/operations/tuning/performance-query-tuning/#reproducible-example)で先に練習できます。`EXPLAIN FULL` は実際にクエリを実行するため、本番環境の重い文にいきなり使わないでください。

```text
EXPLAIN SELECT ...;
```

実行計画で次を確認します。

- 時間・タグ条件が十分早い段階で適用されるか。
- 大きなテーブルを不必要に繰り返しスキャンしていないか。
- 結合キーの型と値の形式が一致するか。
- 必要なインデックスや ROLLUP が実際に使われているか。
- 不要な列や行を読んでいないか。

MINMAX キャッシュの現在のプロパティ名は `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` です。変更前に現在値と実行計画を記録し、隔離環境で比較してください。詳細は [性能チューニング](/ja/dbms-v2/operations/tuning/)に従います。

<a id="search-results"></a>

## 検索結果が期待と異なる場合 {#query-results-differ-from-expectations}

たとえば装置が昨日記録したイベントを今日受け取ると、イベント発生時刻と LOG の `_ARRIVAL_TIME` は異なる場合があります。以下はサーバー受信時刻の全範囲を調べる例です。`target_log` を実際の LOG テーブル名に置き換えてください。たとえば現場の収集テーブルが `ALARM_LOG` なら `FROM ALARM_LOG` で実行します。対象が見つからない場合は、アプリの設定で DB 名と所有者を先に確認してください。`_ARRIVAL_TIME` は LOG テーブルのサーバー受信時刻です。

```sql
SELECT COUNT(*), MIN(_ARRIVAL_TIME), MAX(_ARRIVAL_TIME)
  FROM target_log;
```

| 結果 | 対処 |
|---|---|
| `ERR-02025` | テーブルが見つかりません。接続先の DB、所有者、テーブル名を再確認します。 |
| 件数が 0 | テーブルはありますが、照会する行がありません。入力の成功件数と保持ポリシーを確認します。 |
| 件数が正の値 | 最小・最大の受信時刻と適用中の時刻フィルターを比較します。 |

1. 対象データベース、所有者、テーブル名を確認します。
2. フィルターなしで少量を読み、データの存在と実際の時刻を確認します。
3. 接続タイムゾーンと入力文字列の時刻解釈を確認します。
4. タグ名、大文字・小文字、境界演算子（`>`、`>=`、`<`、`<=`）を確認します。
5. ROLLUP なら gap と更新状態を確認します。

UTC の 0 時とソウルの 9 時は同じ瞬間です。[タイムゾーン設定](/ja/dbms-v2/reference/configuration/configuration-timezone/)と元データの `Z` または時差を確認して、同じ条件で再度読み取ります。`DEFAULT_TIMEZONE` というサーバープロパティを探すのではなく、接続やセッションで指定したタイムゾーンを確認します。

入力直後なら APPEND の成功件数、エラー通知、トランザクションの確定状況も確認します。1 つの照会が空だったことだけを理由に元データを再投入しないでください。集計を使う場合は [ROLLUP の状態と処理範囲](/ja/dbms-v2/troubleshooting/rollup/)も確認します。`SHOW ROLLUPGAP` は machsql コマンドです。

```sql
SHOW ROLLUPGAP;
SELECT * FROM V$ROLLUP;
```

<a id="memory-out-of"></a>

## メモリ不足 {#insufficient-memory}

| 確認する症状 | 最初に変更して試す条件 |
|---|---|
| 長い TEXT キーや大規模なソートで 1 文だけ失敗 | [キー長と入力範囲](/ja/dbms-v2/operations/tuning/performance-query-tuning/#text-window-memory)、出力列数 |
| 再帰探索の経路が急増 | 探索の深さと循環の除外条件 |
| 同時実行が増えるとサーバー全体が遅くなる | 接続プールからの同時要求数、一時ソートとキャッシュのメモリ合計 |
| 結果を受け取るアプリだけメモリが急増 | クライアントが一度に保持する結果行数 |

```sql
SELECT * FROM V$SYSMEM;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
```

OS メモリ、スワップ、OOM 記録と、同時刻の Machbase ログを併せて確認します。大量結果の一括取得、大きな結合・ソート、過剰な同時実行、大きなクライアント fetch・Append バッファを個別に再現します。

現在の設定値は `V$PROPERTY` で照会します。許容範囲と変更方法は[設定リファレンス](/ja/dbms-v2/reference/configuration/configuration/)で確認し、変更は 1 つずつ負荷テストを行ってから適用します。

## 書き込みロックと古い読み取り時点 {#write-conflict}

{{< dbms_since "v9.0.0" >}}

TRANSACTION の同じ行や一意キーを別の接続が変更中なら、その処理の終了まで待機することがあります。古い読み取り時点による競合は、待ち時間を延ばすだけでは解消しません。`ERR-02031` はオブジェクトの DDL 競合でも発生するため、どの文が失敗したか確認します。

- DDL なら[対象と依存オブジェクトの変更結果](/ja/dbms-v2/operations/admin/checklist-schema-alter/#handle-ddl-conflicts)を確認してから再試行します。
- DML なら [2 接続で再現するロックとスナップショット](/ja/dbms-v2/tables/transaction/locking-conflict-timeout/)で種類を特定します。新しい読み取り時点が必要な場合は、先行する処理全体のロールバックの影響を確認してから、読み取りからやり直します。

対処後は、待機中だった文が終了したか、入力と照会が再開したか、同じ業務キーに対する重複要求が残っていないかを確認します。
