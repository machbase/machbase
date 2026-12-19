---
type: dbms
title: TRANSACTION 잠금 대기와 재시도
weight: 100
toc: true
description: 두 연결로 행 충돌과 첫 읽기 시점을 확인하고 QUERY_TIMEOUT, DDL_LOCK_TIMEOUT과 8.7의 차이를 구분합니다.
nextstep: tables/transaction/operations-lifecycle
aliases:
  - /dbms/rdb-table-usage/locking-conflict-timeout/
  - /dbms-9.0/rdb-table-usage/locking-conflict-timeout/
---

{{< dbms_since "v9.0.0" >}}

<a id="transaction-locking-conflict-rdb"></a>
<a id="design-locking-conflict-rdb-busy-timeout-ddl-dml"></a>
<a id="두-연결을-준비합니다"></a>
<a id="같은-테이블의-서로-다른-행도-쓰기가-충돌합니다"></a>
<a id="wal의-오래된-읽기-스냅샷은-대기로-해결되지-않습니다"></a>
<a id="timeout은-보장된-대기-시간이-아닙니다"></a>
<a id="오류-문자열-하나로-재시도하지-마세요"></a>
<a id="실행-중인-작업을-찾아-원인을-좁힙니다"></a>

두 작업자가 동시에 재고를 변경합니다. A가 1번 부품을 수정한 뒤 확정하지 않은 동안
B가 **2번 부품**과 **같은 1번 부품**을 차례로 바꿔 보면 기다려야 하는 조건을 구별할 수 있습니다.

| 발생한 상황 | 대응 |
|---|---|
| 같은 행 또는 고유 키를 다른 연결이 변경 중 | [두 연결 실습](#lock-two-users)으로 대기 조건과 제한 시간 확인 |
| 다른 연결에서 확정한 값이 여전히 보이지 않음 | [읽기 시점](#lock-snapshot)을 새로 시작해야 하는지 확인 |
| DDL 대기 중 오류 | [선행 커밋 결과](/kr/dbms/tables/transaction/transaction/#ddl-outcome)부터 확인 |
| 8.7에서 서로 다른 행도 충돌했음 | [이전 버전의 실습과 변경 사항](#lock-87) 확인 |

같은 행이나 고유 키의 쓰기 잠금은 상대 트랜잭션이 끝날 때까지 대기할 수 있습니다. 서로 겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도 `QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 별도 `DDL_LOCK_TIMEOUT`(초)을 사용합니다.

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.

<a id="lock-two-users"></a>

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

| 순서 | 연결 A | 연결 B | 관찰할 결과 |
|---|---|---|---|
| 1 | 1번 수량을 11로 변경, 미확정 | 대기 | 1번 행을 A가 수정 중 |
| 2 | 열린 상태 유지 | 2번 수량을 22로 변경 | 겹치지 않아 완료 |
| 3 | 열린 상태 유지 | 1번 수량을 12로 변경 | A가 먼저 끝나지 않으면 시간 초과 |
| 4 | 롤백 | 1번 수량을 다시 12로 변경 | 1번은 12, 2번은 22 |

<a id="lock-snapshot"></a>

## 스냅샷과 재시도

오래된 스냅샷에서 다른 연결이 나중에 커밋한 키에 upsert하면 `2031 (Resource busy)`이 발생할 수 있습니다. 실패한 문장은 취소되지만 이전 변경과 사용자 저장점은 남습니다. 새 읽기 시점이 필요하면 전체 `ROLLBACK` 후 새 `BEGIN`에서 읽기부터 다시 수행합니다. 교착으로 중단된 트랜잭션도 `ROLLBACK`으로 종료합니다.

같은 두 연결에서 다음 순서로 **읽기 시점**을 확인하세요.

1. A에서 `BEGIN` 후 ID 1을 조회합니다. 첫 조회의 수량은 12입니다.
2. B에서 ID 1을 30으로 갱신하고 커밋합니다.
3. A에서 ID 1을 다시 읽으면 같은 트랜잭션의 첫 조회와 동일한 12가 보입니다.
4. A에서 `ROLLBACK` 후 새 `BEGIN`으로 다시 조회하면 30입니다.

두 연결의 트랜잭션을 닫고 `DROP TABLE tx_lock_lab`을 실행합니다.
다음 조회는 연결별 제한 시간을 보여 줍니다. 어느 사용자가 특정 행을 잠갔는지는 이 결과만으로 알 수 없습니다.

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```

<a id="lock-87"></a>

## 8.7의 잠금 동작

{{< dbms_since "v8.7.0" >}}

{{< dbms_version_status "unsupported" "v9.0.0" >}} 아래 예제는 8.7 저장 엔진 기준입니다. 9.0에서는 TRANSACTION 저널 설정, `ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS`, 해당 V$SESSION 컬럼을 지원하지 않습니다. 9.0에서는 위의 두 연결 실습을 사용하세요.
[버전별 변경 사항](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)도 확인하세요.

서로 다른 행을 바꾸는데도 Resource busy가 발생하면 행 잠금만 떠올려서는 원인을 찾기
어렵습니다. TRANSACTION의 쓰기 충돌은 같은 테이블의 다른 행 사이에서도 발생할 수
있습니다. 기다리면 풀리는 충돌과 트랜잭션을 새로 시작해야 하는 충돌을 구분해 보겠습니다.

### 실습 환경

이 실습은 기본 WAL 설정인 검증용 Standard 환경을 기준으로 합니다.
A·B는 같은 계정·데이터베이스에 접속한 서로 다른 연결입니다.
각 코드 블록을 표시된 순서대로 실행하고, SELECT 결과는 끝까지 읽어 커서를 닫으세요.
스냅샷 실습을 위해 운영 서버의 저널 모드를 바꾸지는 마세요.

A에서 준비합니다.

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'TRANSACTION_JOURNAL_MODE';

CREATE TRANSACTION TABLE ch8_lock (id INTEGER PRIMARY KEY, val INTEGER);
INSERT INTO ch8_lock VALUES (1, 10);
INSERT INTO ch8_lock VALUES (2, 20);
```

TRANSACTION_JOURNAL_MODE=4가 WAL입니다.
다른 값이면 아래 WAL 스냅샷 실습의 결과를 그대로 기대하지 말고 환경부터 확인하세요.

### 동시 쓰기 충돌

A에서 트랜잭션을 열고 종료하지 않은 채 기다립니다.

```sql
BEGIN;
UPDATE ch8_lock SET val = 11 WHERE id = 1;
```

이어서 B에서 조회합니다. 실습용 B 연결만 대기 시간을 0으로 바꿉니다.

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT id, val FROM ch8_lock ORDER BY id;
```

B는 아직 커밋되지 않은 A의 11이 아니라 기존 값 10·20을 봅니다.
다음 B의 UPDATE는 의도적으로 Resource busy 오류가 나는 단계입니다.

```sql
-- B: A와 다른 행이지만 같은 테이블 쓰기이므로 실패가 예상됩니다.
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
```

A에서 COMMIT한 다음 B의 UPDATE를 다시 실행합니다.

```sql
-- A
COMMIT;
```

```sql
-- B
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
SELECT id, val FROM ch8_lock ORDER BY id;
```

이제 값은 11·21입니다.
같은 테이블의 쓰기 충돌을 일반적인 행 단위 잠금으로 해석하면 안 된다는 것을 보여 줍니다.

### WAL 스냅샷 충돌

이전 단계가 모두 끝난 뒤 A에서 읽기 트랜잭션을 엽니다.

```sql
-- A
BEGIN;
SELECT val FROM ch8_lock WHERE id = 1;
```

A가 11을 읽은 뒤 B에서 값을 변경합니다. B는 명시적 트랜잭션이 없는 상태입니다.

```sql
-- B
UPDATE ch8_lock SET val = val + 10 WHERE id = 1;
```

이어서 A에서 쓰기로 전환하면 스냅샷 충돌이 예상됩니다.

```sql
-- A: 의도적으로 실패하는 단계
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
```

다른 연결이 이미 커밋했으므로 A의 오래된 읽기 스냅샷을 그대로 쓰기로 전환할 수 없습니다.
현재 이 충돌은 busy timeout을 늘리거나 -1로 설정해도 기다려서 해결되지 않습니다.
같은 UPDATE만 반복하지 말고 A의 트랜잭션을 종료한 뒤 새 상태에서 다시 판단합니다.

```sql
-- A
ROLLBACK;
BEGIN;
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
COMMIT;
SELECT id, val FROM ch8_lock ORDER BY id;
```

최종 값은 22·21입니다.
업무에서 읽은 값으로 다음 변경을 계산했다면 새로운 트랜잭션에서 읽기와 판단부터
다시 해야 합니다.

### busy timeout

새 세션은 서버의 TRANSACTION_BUSY_TIMEOUT_MS를 상속합니다. 8.7 계열의 기본값은 8.7.0~8.7.2에서 30,000ms였으며 8.7.3부터 0ms로 바뀌었습니다.
9.0에서는 이 설정을 사용할 수 없습니다. [9.0에서 두 연결로 확인](#lock-two-users)하세요.
현재 세션은 ALTER SESSION으로 바꿀 수 있습니다.

| 값 | 일시적인 잠금 충돌 처리 |
|---|---|
| -1 | 취소·연결 종료 또는 잠금 해제까지 대기 |
| 0 | 대기 없이 busy 반환 |
| 양수 | 해당 밀리초 범위 내 대기 후 처리 또는 busy 반환 |

스냅샷 전환 충돌처럼 재시도로 풀리지 않는 경우는 이 정책의 예외입니다.
-1을 모든 충돌에 대한 무한 재시도라고 해석하지 마세요.
DDL_LOCK_TIMEOUT은 별도의 DDL 잠금 대기 설정이며 이를 바꾼다고 스냅샷 충돌이
해결되지는 않습니다.

### 오류와 재시도

메시지에 TRANSACTION이 있다는 이유만으로 재시도하면 타입·제약·권한 오류까지 반복하게
됩니다. 드라이버의 오류 코드와 전체 진단, 작업 종류를 함께 보고 재시도 가능한 잠금
충돌인지 구분하세요.

명시적 트랜잭션에서 재시도하려면 열린 결과 집합을 닫고 ROLLBACK한 뒤,
제한된 횟수·전체 요청 시간 안에서 새 트랜잭션으로 재실행합니다.
연결 유실이나 COMMIT 응답 유실은 별도 경우입니다. 이미 처리되었는지 업무 키로 확인하지
않고 카운터 증가나 주문 처리를 다시 실행하면 중복 반영될 수 있습니다.

### 충돌 진단

```sql
SELECT id, user_name, user_ip, transaction_busy_timeout_ms
  FROM V$SESSION WHERE closed = 0 ORDER BY id;

SELECT id, sess_id, state, query FROM V$STMT
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%';
```

이 조회가 잠금 소유자를 직접 매핑해 주는 것은 아닙니다.
V$MUTEX도 서버 내부 뮤텍스 통계이지 업무 행 잠금 목록은 아닙니다.
접속 정보와 애플리케이션의 BEGIN·종료 기록을 함께 확인하세요.
세션 강제 종료는 미커밋 업무를 취소할 수 있으므로 첫 조치로 사용하지 마세요.

두 연결에 열린 트랜잭션이 없는지 확인한 뒤 A에서 정리합니다.

```sql
DROP TABLE ch8_lock;
```

실습용 연결 A·B를 종료하면 B에 지정한 세션별 timeout도 더 이상 영향을 주지 않습니다.
운영에서는 외부 API 호출·긴 계산을 BEGIN 밖으로 옮기는 것만으로도 대기 원인을 줄일 수
있습니다.

## DDL과 선행 커밋

{{< dbms_version_status "changed" "v9.0.0" >}}

DDL 잠금 시간 초과 전에 DML이 이미 커밋됐을 수 있습니다. 잠금이 풀려도 INSERT를 반복하기 전에 다른 연결에서 키를 조회하세요.

[커밋 결과 확인하기](/kr/dbms/tables/transaction/transaction/#ddl90)
