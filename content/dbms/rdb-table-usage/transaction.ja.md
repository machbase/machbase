---
type: docs
title: '8.9 トランザクション'
weight: 90
toc: true
aliases:
  - /dbms-9.0/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

複数のSQLを実行中に途中の文が失敗すると、それまでの変更も消えたと考えがちです。
しかし、通常の制約エラーでは、失敗した文とトランザクション全体を区別して処理します。
この節では、同じテーブル内の変更でCOMMIT・ROLLBACKの境界を先に確認します。

<a id="design-transaction-rdb"></a>

<a id="begin부터-종료까지-같은-연결을-사용합니다"></a>

## トランザクション中の DDL {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **注意** 対象の DDL を実行する前に、それまでの変更がコミットされます。DDL が失敗してもコミット済みの行は ROLLBACK で取り消せません。

Standard Edition の新しい接続で未使用のテーブル名を使います。最初の INSERT 直後と CREATE 直後に別の接続から `doc90_tx` を確認します。最初の行は
CREATE 後に見えます。

```sql
CREATE TRANSACTION TABLE doc90_tx (id INTEGER PRIMARY KEY, v INTEGER);
BEGIN;
INSERT INTO doc90_tx VALUES (1, 10);
CREATE LOG TABLE doc90_event (id INTEGER);
INSERT INTO doc90_tx VALUES (2, 20);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
SELECT COUNT(*) FROM doc90_event;
```

最初の結果は `(1, 10)` のみで、新しいテーブルは0行です。DDL は確定し、同じ BEGIN 内で処理が続きます。最後の ROLLBACK は2回目の INSERT だけを取り消します。

### テーブルがすでに存在する場合

同じ接続で続けます。意図的に発生させる `ERR-02024` の後も残りの文を実行します。

```sql
BEGIN;
INSERT INTO doc90_tx VALUES (3, 30);
CREATE LOG TABLE doc90_event (id INTEGER);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
```

今回は1番と3番が残ります。再試行の前に別の接続でデータとスキーマを確認します。

```sql
DROP TABLE doc90_event;
DROP TABLE doc90_tx;
```

### コミット前の拒否と復旧

有効な
SAVEPOINT（2857）、開いたカーソル（2858）、APPEND（2859）で拒否されると先行コミットはありません。保存点を解放しリソースを閉じてから続行します。再開失敗（2860）では接続をプールから除外し新しい接続で確認します。

[9.0 への移行](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

ROLLBACK TO SAVEPOINT 後も保存点が残ります。全保存点を解放して DDL
を実行すると先行変更が即時確定します。破棄するには先に全体をロールバックします。準備だけではカーソルは開きません。JDBC ResultSet は最後まで読むか閉じ、APPEND は Flush 後も
Close します。

### 失敗した段階に応じた再試行 {#ddl-outcome}

同じ接続で `DETAILED_ERRORS` を有効にし、失敗した呼び出しの診断を確認します。重複作成エラーの末尾には次の情報が付く場合があります。

```text
[IMPLICIT_COMMIT=completed DDL_COMPLETED=false TRANSACTION_RESUMED=true]
```

先行変更は確定し、DDL 自体は失敗し、トランザクションは再開しました。項目がない場合はコミットの有無を推測しないでください。

| 失敗の段階 | 先行 DML と対処 |
|---|---|
| 文数・構文の検査 | 未コミット。修正またはロールバック |
| SAVEPOINT, cursor, APPEND | 未コミット。解放後に再試行 |
| 先行 COMMIT 失敗 | DDL は未開始。コミット結果を確認 |
| 実行段階での重複・対象なし・権限不足 | 確定済み。DDL のみ再試行 |
| ロック待ち時間切れ・取り消し | 先行コミットは維持。行とオブジェクトを確認 |
| 応答前の切断 | 再接続して両方を確認 |

DDL 後は新しいストレージトランザクションで処理します。BEGIN 時刻が同じでもロックや読み取りスナップショットは変わります。NOW()
が同じでも同一コミットとは限りません。FETCH、カーソルの終了、準備文の解放だけでは先行コミットは起きません。

### SAVEPOINT, DELETE, TRUNCATE {#ddl-lab}

Standard Edition で未使用の名前を使い、同じ接続で1文ずつ実行します。想定したエラー後も続けます。別の接続では CREATE 実行まで1番の行は見えません。

**A**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**B** — 0行

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**A**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**B** — 1番と空のテーブルが見えます。2番はまだ A でのみ見えます。

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

**A**

```sql
ROLLBACK;
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

1番の行と空のテーブルが残ります。重複エラー2024は3番の確定後、構文エラー2010は4番の確定前に発生します。

```sql
ALTER SESSION SET DETAILED_ERRORS = ON;
BEGIN;
INSERT INTO MB90_D49 VALUES (3, 30);
CREATE TABLE MB90_N49 (id INTEGER);
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (4, 40);
CREATE TABLE MB90_INVALID49 (id INTEGER, ;
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

タイムゾーン変更はコミットしません。保存点があると TRUNCATE は2857で拒否されます。どちらもロールバック後に1番と3番だけが残ります。

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (5, 50);
ALTER SESSION SET TIMEZONE = 'UTC';
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (6, 60);
SAVEPOINT s1;
TRUNCATE TABLE MB90_D49;
ROLLBACK TO SAVEPOINT s1;
RELEASE SAVEPOINT s1;
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

DELETE 直後は0行、ロールバック後は2行です。`IF NOT EXISTS` で作成を省略しても9番は確定します。TRUNCATE 後は最後の INSERT だけが取り消され、0行になります。

```sql
BEGIN;
DELETE FROM MB90_D49;
SELECT COUNT(*) FROM MB90_D49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
BEGIN;
INSERT INTO MB90_D49 VALUES (9, 90);
CREATE TABLE IF NOT EXISTS MB90_N49 (id INTEGER);
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (7, 70);
TRUNCATE TABLE MB90_D49;
INSERT INTO MB90_D49 VALUES (8, 80);
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
ALTER SESSION SET DETAILED_ERRORS = OFF;
DROP TABLE MB90_N49;
DROP TABLE MB90_D49;
```

### DDL 前後の基準時刻

```sql
BEGIN;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
CREATE TABLE MB90_clock49 (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_clock49(id) VALUES (1);
SELECT created_at = NOW() AS same_start,
       NOW() = TRANSACTION_TIMESTAMP() AS same_tx
FROM MB90_clock49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_clock49;
DROP TABLE MB90_clock49;
```

両方の比較は真です。DDL 後も元の BEGIN 時刻を使います。ROLLBACK は入力だけを取り消し空のテーブルが残ります。明示的なブロックは COMMIT または ROLLBACK
で終了します。

### 書き込み範囲と復旧順序

Standard の明示的なトランザクションでは LOG 入力は2387、TAG、LOOKUP、VOLATILE
の書き込みは2388になる場合があります。スキーマ変更の許可と行変更のトランザクション対応は別です。

取り消しや切断後は機密値を除きエラー番号と診断を保存します。別の接続でキーから行を検索し、テーブル、列、索引、権限を確認します。Cluster では別 Broker でも確認しますがノードごとの
COMMIT は不要です。未反映の手順から再開します。

## トランザクションの実行

```sql
CREATE TRANSACTION TABLE ch8_tx (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_tx VALUES (1, 10);
INSERT INTO ch8_tx VALUES (2, 20);

BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;

SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

トランザクション内では7・23、ROLLBACK後は10・20が返されます。
アプリケーションは、2つのUPDATEがそれぞれ想定した1行を処理したことを確認する必要があります。
条件不一致で更新が0行になるのはSQLエラーではないため、データベースが業務失敗を自動判定することはありません。

次は同じ変更を確定する通常の実習です。

```sql
BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
COMMIT;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

確定後の値は7・23です。
明示的なトランザクションは同じ接続でBEGINを実行して開始します。
明示的なトランザクションがなければ、TRANSACTIONのDMLは文単位で処理されます。
ドライバーの自動コミット・トランザクションAPIは別途確認してください。

## 保存点まで部分ロールバックする {#transaction-savepoints}

{{< dbms_since "v9.0.0" >}}

```bnf
savepoint_stmt ::= 'SAVEPOINT' name
rollback_to_stmt ::= 'ROLLBACK' 'TO' [ 'SAVEPOINT' ] name
release_stmt ::= 'RELEASE' [ 'SAVEPOINT' ] name
```

Standard Editionでは、同じ接続で明示的に `BEGIN` を実行してから `SAVEPOINT name` を使います。
`ROLLBACK TO [SAVEPOINT] name` は後続の変更を取り消し、対象の保存点を残して後続の保存点を削除します。
`RELEASE [SAVEPOINT] name` は対象と後続の保存点を解放します。トランザクションは続きます。
同名の場合は最も新しい保存点を使います。それを解放すると以前の同名の保存点を参照できます。
`COMMIT` または全体の `ROLLBACK` ですべての保存点が消えます。

保存点コマンドの前にカーソルとAPPENDを閉じてください。ユーザー保存点が有効な間はDDLが変更前に拒否されます。
`BEGIN`、`COMMIT`、全体の `ROLLBACK` の前にもTRANSACTION APPENDを閉じてください。

```sql
CREATE TRANSACTION TABLE tx_savepoint_lab (id INTEGER PRIMARY KEY, qty INTEGER);
BEGIN;
INSERT INTO tx_savepoint_lab VALUES (1, 10);
SAVEPOINT before_trial;
UPDATE tx_savepoint_lab SET qty = 99 WHERE id = 1;
INSERT INTO tx_savepoint_lab VALUES (2, 20);
ROLLBACK TO SAVEPOINT before_trial;
RELEASE SAVEPOINT before_trial;
COMMIT;
SELECT id, qty FROM tx_savepoint_lab ORDER BY id;
DROP TABLE tx_savepoint_lab;
```

結果は (1, 10) の1行です。

<a id="문장-오류-뒤에도-앞선-변경은-남아-있을-수-있습니다"></a>

## 文のエラーとロールバック

次はエラー処理を学ぶための流れです。重複INSERTは意図的に失敗します。
SQL実行ツールがエラーで停止した場合は、必ず同じ接続でROLLBACKまで実行してください。

```sql
BEGIN;
UPDATE ch8_tx SET qty = 100 WHERE item_id = 1;
```

```sql
-- 意図的に失敗: item_idの重複
INSERT INTO ch8_tx VALUES (1, 999);
```

```sql
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

最初の検索結果は100・23、ROLLBACK後は7・23です。
通常の制約エラーで失敗した文が取り消されても、先に成功した文はトランザクション内に残ります。
業務全体を取り消すには、アプリケーションがROLLBACKを選ぶ必要があります。
すべてのエラー後に続行できるわけではありません。復旧処理でロールバック専用状態になった場合は、ROLLBACKで終了する必要があります。

<a id="truncate도-테이블-타입에-따라-다릅니다"></a>

## TRUNCATEとロールバック

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0 では両方とも0行です。TRUNCATE は ROLLBACK で取り消せません。取り消す場合は TRANSACTION テーブルで DELETE を使い、その後 DDL を実行しないでください。

**8.7** — 結果は0と2です。
TRANSACTIONのTRUNCATEは全行削除として、明示的トランザクションに含まれます。
LOG・TAGのデータ削除や、CREATE・ALTER・DROPなどのスキーマ変更と混同しないでください。
スキーマ操作は業務トランザクションの外で行うことが運用基準です。

[9.0 への移行](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="다른-테이블-조회와-쓰기의-경계가-다릅니다"></a>

## テーブルタイプ別のトランザクション範囲

アクティブなTRANSACTIONトランザクション内でも、LOG・TAG・LOOKUP・VOLATILEの検索と混合結合は許可されます。
一方、これらのタイプへの書き込みを同じトランザクションにまとめることはできません。
検索が許可されても、そのタイプがTRANSACTIONと同じスナップショット・ロールバック保証を得るわけではありません。
元データの収集と業務状態の変更の間の整合性は、別途設計してください。

明示的な `BEGIN` では、最初のデータアクセスで `REPEATABLE READ` のスナップショットが確定します。同じトランザクション内のTRANSACTIONテーブルは読み取り時点を共有し、自身の変更も参照できます。部分ロールバック後も読み取り時点は変わりません。
[ロックと再試行](../locking-conflict-timeout/)の2接続実習も参照してください。

<a id="여러-테이블과-장애-시-커밋을-구분하세요"></a>

## 複数テーブルのコミットと障害

同じ接続で複数のTRANSACTIONテーブルを変更すると、1つのトランザクションとしてコミットまたはロールバックします。コミット応答を受け取れなかった場合は、新しい接続で業務キーから結果を確認してから再試行してください。

<a id="열린-결과-집합을-닫고-종료합니다"></a>

## カーソルとトランザクション終了

開いているTRANSACTIONカーソルがある場合、COMMIT・ROLLBACKがResource busyで失敗することがあります。
SDKの結果セット・ステートメントを終了してから、終了文を再実行してください。
接続終了時に未コミット変更はロールバックされますが、接続を失う前にサーバーですでにコミットされたかどうかは、クライアントが別途確認する必要があります。

```sql
DROP TABLE ch8_tx;
```

BEGIN内で外部API呼び出しや長い計算を待たないでください。
トランザクションを短く保ち、失敗時に再実行するのか、先に結果を確認するのかを区別すると、運用中の判断が明確になります。
