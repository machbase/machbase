---
type: docs
title: '8.10 잠금과 충돌 재시도'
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

같은 행이나 고유 키의 쓰기 잠금은 상대 트랜잭션이 끝날 때까지 대기할 수 있습니다. 서로 겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도 `QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 별도 `DDL_LOCK_TIMEOUT`(초)을 사용합니다.

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.

## 두 연결로 잠금 확인

전용 Standard 실습 DB에서 같은 계정과 데이터베이스로 A와 B를 엽니다. A에서 준비합니다.

```sql
CREATE TRANSACTION TABLE tx_lock_lab (id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO tx_lock_lab VALUES (1, 10);
INSERT INTO tx_lock_lab VALUES (2, 20);
BEGIN;
UPDATE tx_lock_lab SET qty = 11 WHERE id = 1;
```

A를 열어 둔 채 B에서 실행합니다. ID 2의 변경은 완료됩니다. ID 1의 변경은 A가 잠금을 해제하지 않으면 약 2초 뒤 시간 초과가 발생합니다.

```sql
ALTER SESSION SET QUERY_TIMEOUT = 2;
UPDATE tx_lock_lab SET qty = 22 WHERE id = 2;
UPDATE tx_lock_lab SET qty = 12 WHERE id = 1;
```

A에서 `ROLLBACK`하고, B에서 ID 1의 UPDATE를 다시 실행합니다. 최종 값은 ID 1이 12, ID 2가 22입니다. B의 시간 제한을 원래 값으로 복원합니다. 정리는 아래 스냅샷 실습 뒤에 수행합니다.

## 스냅샷과 재시도

오래된 스냅샷에서 다른 연결이 나중에 커밋한 키에 upsert하면 `2031 (Resource busy)`이 발생할 수 있습니다. 실패한 문장은 취소되지만 이전 변경과 사용자 저장점은 남습니다. 새 읽기 시점이 필요하면 전체 `ROLLBACK` 후 새 `BEGIN`에서 읽기부터 다시 수행합니다. 교착으로 중단된 트랜잭션도 `ROLLBACK`으로 종료합니다.

첫 읽기 시점을 확인하려면 A에서 `BEGIN` 후 ID 1을 조회합니다. B에서 ID 1을 30으로 갱신해 커밋합니다. A의 두 번째 조회는 여전히 12입니다. A에서 `ROLLBACK` 후 새 `BEGIN`에서 조회하면 30입니다. 실습 후 트랜잭션을 닫고 `DROP TABLE tx_lock_lab`을 실행합니다.

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```
