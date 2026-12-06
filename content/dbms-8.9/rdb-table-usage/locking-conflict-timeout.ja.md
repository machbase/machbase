---
type: docs
title: '8.10 ロックと競合の再試行'
weight: 100
toc: true
---

<a id="transaction-locking-conflict-rdb"></a>
<a id="design-locking-conflict-rdb-busy-timeout-ddl-dml"></a>
<a id="두-연결을-준비합니다"></a>
<a id="같은-테이블의-서로-다른-행도-쓰기가-충돌합니다"></a>
<a id="wal의-오래된-읽기-스냅샷은-대기로-해결되지-않습니다"></a>
<a id="timeout은-보장된-대기-시간이-아닙니다"></a>
<a id="오류-문자열-하나로-재시도하지-마세요"></a>
<a id="실행-중인-작업을-찾아-원인을-좁힙니다"></a>

同じ行や一意キーへの書き込みでは、相手のトランザクションが終了するまで待機する場合があります。行もキーも重ならない書き込みは並行できます。ロック待機中のDMLにも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。オブジェクトのDDLロックには別の `DDL_LOCK_TIMEOUT`（秒）を使います。

明示的な `BEGIN` では、最初のデータアクセスで `REPEATABLE READ` のスナップショットが確定します。同じトランザクション内のTRANSACTIONテーブルは読み取り時点を共有し、自身の変更も参照できます。部分ロールバック後も読み取り時点は変わりません。

## 2つの接続で待機を確認する

専用のStandard実習DBに同じアカウントでAとBを接続します。Aで準備します。

```sql
CREATE TRANSACTION TABLE tx_lock_lab (id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO tx_lock_lab VALUES (1, 10);
INSERT INTO tx_lock_lab VALUES (2, 20);
BEGIN;
UPDATE tx_lock_lab SET qty = 11 WHERE id = 1;
```

Aを開いたままBで実行します。ID 2の更新は完了します。Aがロックを保持したままなら、ID 1の更新は約2秒後にタイムアウトします。

```sql
ALTER SESSION SET QUERY_TIMEOUT = 2;
UPDATE tx_lock_lab SET qty = 22 WHERE id = 2;
UPDATE tx_lock_lab SET qty = 12 WHERE id = 1;
```

Aで `ROLLBACK` し、BでID 1の更新を再実行します。最終値はID 1が12、ID 2が22です。Bのタイムアウトを元の値に戻します。後片付けは次の実習後に行います。

## スナップショットと再試行

スナップショットの確定後に別接続がコミットしたキーへのupsertは、`2031 (Resource busy)` となる場合があります。失敗した文は取り消され、先行する変更と保存点は残ります。新しい読み取り時点が必要なら全体を `ROLLBACK` し、新しい `BEGIN` で読み取りからやり直します。デッドロックで中断したトランザクションも `ROLLBACK` で終了します。

読み取り時点の確認は、Aで `BEGIN` してID 1を読み、BでID 1を30に更新してコミットします。Aは引き続き12を読みます。Aで `ROLLBACK` し、新たな `BEGIN` で読むと30になります。終了後は `DROP TABLE tx_lock_lab` で後片付けします。

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```
