---
type: dbms
title: TRANSACTION のロック待ちと再試行
weight: 100
toc: true
description: 2 つの接続で行の競合と最初の読み取り時点を確認し、QUERY_TIMEOUT、DDL_LOCK_TIMEOUT と 8.7 の動作の違いを確認します。
nextstep: tables/transaction/operations-lifecycle
aliases:
  - /dbms/rdb-table-usage/locking-conflict-timeout/
  - /dbms-9.0/rdb-table-usage/locking-conflict-timeout/
---

{{< dbms_since "v9.0.0" >}}

<a id="transaction-locking-conflict-rdb"></a>
<a id="design-locking-conflict-rdb-busy-timeout-ddl-dml"></a>
<a id="check-locks-with-two-connections-ref"></a>
<a id="check-locks-with-two-connections-ref-2"></a>
<a id="check-locks-with-two-connections-ref-3"></a>
<a id="check-locks-with-two-connections-ref-4"></a>
<a id="check-locks-with-two-connections-ref-5"></a>
<a id="check-locks-with-two-connections-ref-6"></a>

2 人の作業者が同時に在庫を変更します。A が部品 1 を変更した後、未確定のまま B が**部品 2**、続いて**同じ部品 1**を変更して、待ちが発生する条件を確認します。

| 発生した状況 | 対処 |
|---|---|
| ほかの接続が同じ行または一意キーを変更中 | [2 接続の実習](#lock-two-users)で待機条件とタイムアウトを確認 |
| ほかの接続で確定した値がまだ見えない | [読み取り時点](#lock-snapshot)を新しくする必要があるか確認 |
| DDL 待機中のエラー | [先行コミットの結果](/ja/dbms/tables/transaction/transaction/#ddl-outcome)から確認 |
| 8.7 では異なる行でも競合した | [旧バージョンの実習と変更点](#lock-87)を確認 |

同じ行や一意キーへの書き込みでは、相手のトランザクションが終了するまで待機する場合があります。行もキーも重ならない書き込みは並行できます。ロック待機中の DML にも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。
オブジェクトの DDL ロックには別の `DDL_LOCK_TIMEOUT`（秒）を使います。

明示的な `BEGIN` では、最初のデータアクセスで `REPEATABLE READ` のスナップショットが確定します。同じトランザクション内の TRANSACTION テーブルは読み取り時点を共有し、自身の変更も参照できます。
部分ロールバック後も読み取り時点は変わりません。

<a id="lock-two-users"></a>

## 2 接続でロックを確認する {#check-locks-with-two-connections}

専用の Standard 実習 DB に同じアカウントで A と B を接続します。A で準備します。

```sql
CREATE TRANSACTION TABLE tx_lock_lab (id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO tx_lock_lab VALUES (1, 10);
INSERT INTO tx_lock_lab VALUES (2, 20);
BEGIN;
UPDATE tx_lock_lab SET qty = 11 WHERE id = 1;
```

A を開いたまま B で実行します。ID 2 の変更は完了します。ID 1 の変更は A がロックを解放しなければ約 2 秒後にタイムアウトします。

```sql
ALTER SESSION SET QUERY_TIMEOUT = 2;
UPDATE tx_lock_lab SET qty = 22 WHERE id = 2;
UPDATE tx_lock_lab SET qty = 12 WHERE id = 1;
```

A で `ROLLBACK` を実行し、B で ID 1 の UPDATE を再実行します。最終値は ID 1 が 12、ID 2 が 22 です。B のタイムアウトを元の値に戻してください。
テーブルを削除するのは次のスナップショット実習の後です。

| 順序 | 接続 A | 接続 B | 確認する結果 |
|---|---|---|---|
| 1 | 1 番の数量を 11 に変更、未確定 | 待機 | A が 1 番の行を変更中 |
| 2 | 開いたままにする | 2 番の数量を 22 に変更 | 競合がなく完了 |
| 3 | 開いたままにする | 1 番の数量を 12 に変更 | A が先に終了しなければタイムアウト |
| 4 | ロールバック | 1 番の数量を再度 12 に変更 | 1 番は 12、2 番は 22 |

<a id="lock-snapshot"></a>

## スナップショットと再試行 {#snapshots-and-retries}

スナップショットの確定後に別接続がコミットしたキーへの upsert は、`2031 (Resource busy)` となる場合があります。失敗した文は取り消され、先行する変更とセーブポイントは残ります。
新しい読み取り時点が必要なら全体を `ROLLBACK` し、新しい `BEGIN` で読み取りからやり直します。デッドロックで中断したトランザクションも `ROLLBACK` で終了します。

同じ 2 接続で次の順に**読み取り時点**を確認してください。

1. A で `BEGIN` の後に ID 1 を照会します。最初の数量は 12 です。
2. B で ID 1 を 30 に更新してコミットします。
3. A が同じトランザクション内で ID 1 を再度読むと、最初の照会と同じ 12 が表示されます。
4. A で `ROLLBACK` してから新しい `BEGIN` で再照会すると 30 です。

両接続でトランザクションを終了し、`DROP TABLE tx_lock_lab` を実行します。次のクエリは接続ごとのタイムアウトを示します。この結果だけでは、特定の行をロックしたユーザーを特定できません。

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```

<a id="lock-87"></a>

## 8.7 のロック動作 {#locking-behavior-in-8-7}

{{< dbms_since "v8.7.0" >}}

{{< dbms_version_status "unsupported" "v9.0.0" >}} 以下の例は 8.7 のストレージエンジン向けです。9.0 では TRANSACTION のジャーナル設定、`ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS`、対応する V$SESSION 列には対応していません。9.0 では上の 2 接続の実習を使ってください。
[バージョンごとの変更点](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)も確認してください。

8.7 のストレージエンジンでは、同じ TRANSACTION テーブルの異なる行を変更していても Resource busy が発生することがあります。
行ロックだけで判断せず、待てば解消する競合とトランザクションを開始し直す必要がある競合を区別します。

### 実習環境 {#practice-environment}

この 8.7 の実習は既定の WAL 設定を使う検証用の Standard Edition 環境を前提とします。A と B は同じアカウントとデータベースに接続した別々の接続です。
各コードブロックを示した順に実行し、SELECT の結果は最後まで読んでカーソルを閉じてください。実習のために運用サーバーのジャーナルモードを変更しないでください。

A で準備します。

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'TRANSACTION_JOURNAL_MODE';

CREATE TRANSACTION TABLE ch8_lock (id INTEGER PRIMARY KEY, val INTEGER);
INSERT INTO ch8_lock VALUES (1, 10);
INSERT INTO ch8_lock VALUES (2, 20);
```

TRANSACTION_JOURNAL_MODE=4 が WAL です。他の値の場合は、次の WAL スナップショット実習と同じ結果を期待せず、環境を先に確認してください。

### 同時書き込みの競合 {#concurrent-write-conflicts}

A でトランザクションを開始し、終了せずに待ちます。

```sql
BEGIN;
UPDATE ch8_lock SET val = 11 WHERE id = 1;
```

続いて B で検索します。実習用の B 接続だけ、待機時間を 0 に変更します。

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT id, val FROM ch8_lock ORDER BY id;
```

B には、A の未コミット値 11 ではなく、既存値 10・20 が見えます。次の B の UPDATE は、意図的に Resource busy エラーを発生させる段階です。

```sql
-- B は A と異なる行でも同じテーブルへの書き込みなので失敗する想定です。
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
```

A で COMMIT してから、B の UPDATE を再実行します。

```sql
-- A
COMMIT;
```

```sql
-- B
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
SELECT id, val FROM ch8_lock ORDER BY id;
```

値は 11・21 になります。これは、同じテーブルの書き込み競合を一般的な行単位ロックと解釈してはいけないことを示します。

### WAL スナップショット競合 {#wal-snapshot-conflicts}

前の手順がすべて完了したら、A で読み取りトランザクションを開始します。

```sql
-- A
BEGIN;
SELECT val FROM ch8_lock WHERE id = 1;
```

A が 11 を読み取った後、B で値を変更します。B には明示的なトランザクションがない状態です。

```sql
-- B
UPDATE ch8_lock SET val = val + 10 WHERE id = 1;
```

続いて A が書き込みに移行すると、スナップショット競合が想定されます。

```sql
-- A で意図的に失敗させる手順
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
```

ほかの接続がすでにコミットしているため、A の古い読み取りスナップショットからそのまま書き込みには移行できません。8.7 でこの競合は busy timeout を延長したり -1 に設定したりしても待機では解決しません。
同じ UPDATE だけを繰り返さず、A のトランザクションを終了して新しい状態で判断し直します。

```sql
-- A
ROLLBACK;
BEGIN;
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
COMMIT;
SELECT id, val FROM ch8_lock ORDER BY id;
```

最終値は 22・21 です。業務で読み取った値を使って次の変更を計算した場合は、新しいトランザクションで読み取りと判断からやり直す必要があります。

### busy timeout {#busy-timeout}

8.7 系では新しいセッションはサーバーの TRANSACTION_BUSY_TIMEOUT_MS を継承します。既定値は 8.7.0～8.7.2 では 30,000 ms、8.7.3 からは 0 ms です。
これらのバージョンでは ALTER SESSION で現在のセッションの設定を変更できます。9.0 ではこの設定は使えません。[9.0 で 2 接続を使って確認](#lock-two-users)してください。

| 値 | 一時的なロック競合の処理 |
|---|---|
| -1 | キャンセル・接続終了またはロック解放まで待機 |
| 0 | 待機せず busy を返す |
| 正数 | 指定ミリ秒の範囲内で待機し、処理するか busy を返す |

スナップショット移行競合のように、再試行で解消できない場合はこのポリシーの例外です。 -1 をすべての競合に対する無限再試行と解釈しないでください。DDL_LOCK_TIMEOUT は別の DDL ロック待機設定で、変更してもスナップショット競合は解決しません。

### エラーと再試行 {#errors-and-retries}

メッセージに TRANSACTION があることだけで再試行すると、型・制約・権限エラーまで繰り返してしまいます。ドライバーのエラーコード、診断全文、操作の種類を併せて確認し、再試行可能なロック競合かを区別してください。

明示的なトランザクションで再試行するには、開いている結果セットを閉じて ROLLBACK した後、回数と要求全体の時間に上限を設け、新しいトランザクションで再実行します。
接続消失や COMMIT 応答の消失は別のケースです。業務キーで処理済みかを確認せず、カウンター増加や注文処理を再実行すると、重複して反映される場合があります。

### 競合の診断 {#conflict-diagnosis}

```sql
SELECT id, user_name, user_ip, transaction_busy_timeout_ms
  FROM V$SESSION WHERE closed = 0 ORDER BY id;

SELECT id, sess_id, state, query FROM V$STMT
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%';
```

このクエリはロック所有者を直接対応付けるものではありません。V$MUTEX もサーバー内部のミューテックス統計であり、業務行のロック一覧ではありません。
接続情報とアプリケーションの BEGIN・終了記録を併せて確認してください。セッションの強制終了は未コミット業務を取り消す場合があるため、最初の対処にはしないでください。

両方の接続に開いたトランザクションがないことを確認してから、A でクリーンアップします。

```sql
DROP TABLE ch8_lock;
```

実習用接続 A・B を終了すると、B に指定したセッション単位の timeout も影響しなくなります。運用では、外部 API 呼び出しや長い計算を BEGIN の外へ移すだけでも、待機の原因を減らせます。

## DDL と先行コミット {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

DDL のロック待機がタイムアウトする前に DML がコミットされている場合があります。INSERT を繰り返す前に別の接続でキーを確認します。

[コミット結果の確認](/ja/dbms/tables/transaction/transaction/#ddl90)
