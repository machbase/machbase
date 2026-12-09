---
type: docs
title: '8.9 트랜잭션'
weight: 90
toc: true
aliases:
  - /dbms-8.9/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

여러 SQL을 실행하다가 중간 문장이 실패하면 앞선 변경도 사라졌다고 생각하기 쉽습니다.
하지만 일반 제약 오류는 실패한 문장과 전체 트랜잭션을 구분해서 처리합니다.
이 절에서는 같은 테이블 안의 변경으로 COMMIT과 ROLLBACK 경계를 먼저 확인합니다.

<a id="design-transaction-rdb"></a>

<a id="begin부터-종료까지-같은-연결을-사용합니다"></a>

## 트랜잭션 실행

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

트랜잭션 안에서는 7과 23, ROLLBACK 뒤에는 10과 20이 조회됩니다.
애플리케이션은 두 UPDATE가 각각 기대한 1행을 처리했는지 확인해야 합니다.
조건 미일치로 0행이 갱신된 것은 SQL 오류가 아니므로 DB가 업무 실패를 자동 판단하지는
않습니다.

다음은 같은 변경을 확정하는 정상 실습입니다.

```sql
BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
COMMIT;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

확정 후 값은 7과 23입니다.
명시적 트랜잭션은 같은 연결에서 BEGIN으로 시작합니다.
명시적 트랜잭션이 없으면 TRANSACTION DML은 문장 단위로 처리됩니다.
드라이버의 자동 커밋과 트랜잭션 API는 별도로 확인하세요.

## 저장점으로 일부 변경 되돌리기 {#transaction-savepoints}

{{< dbms_since "v8.9.0" >}}

```bnf
savepoint_stmt ::= 'SAVEPOINT' name
rollback_to_stmt ::= 'ROLLBACK' 'TO' [ 'SAVEPOINT' ] name
release_stmt ::= 'RELEASE' [ 'SAVEPOINT' ] name
```

Standard Edition에서 같은 연결로 명시적 `BEGIN`을 실행한 뒤 `SAVEPOINT name`을 사용합니다.
`ROLLBACK TO [SAVEPOINT] name`은 이후 변경을 되돌리고 대상 저장점을 유지하며, 이후 저장점은 제거합니다.
`RELEASE [SAVEPOINT] name`은 대상과 이후 저장점을 제거합니다. 트랜잭션은 계속됩니다.
동명 저장점은 가장 최근 것이 우선하며 이를 해제하면 앞선 동명 저장점을 다시 참조할 수 있습니다.
`COMMIT` 또는 전체 `ROLLBACK`으로 종료하면 모든 저장점이 사라집니다.

저장점 제어문을 실행하기 전에 열린 커서와 APPEND를 닫으십시오. 사용자 저장점이 열린 동안에는 DDL이 변경 전에 거부됩니다.
`BEGIN`, `COMMIT`, 전체 `ROLLBACK`을 실행하기 전에도 TRANSACTION APPEND를 닫으십시오.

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

결과는 (1, 10) 한 행입니다.

<a id="문장-오류-뒤에도-앞선-변경은-남아-있을-수-있습니다"></a>

## 문장 오류와 롤백

아래는 오류 처리 학습용 흐름입니다. 중복 INSERT는 의도적으로 실패합니다.
SQL 실행 도구가 오류에서 중단되면 같은 연결에서 반드시 ROLLBACK까지 실행하세요.

```sql
BEGIN;
UPDATE ch8_tx SET qty = 100 WHERE item_id = 1;
```

```sql
-- 의도적으로 실패: item_id 중복
INSERT INTO ch8_tx VALUES (1, 999);
```

```sql
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

첫 조회는 100과 23, ROLLBACK 뒤는 7과 23입니다.
일반 제약 오류가 실패한 문장을 되돌려도 앞선 성공 문장은 트랜잭션 안에 남습니다.
업무 전체를 취소하려면 애플리케이션이 ROLLBACK을 선택해야 합니다.
모든 오류 뒤 계속 실행할 수 있는 것은 아닙니다. 복구 과정에서 롤백 전용 상태가 되었다면
ROLLBACK으로 종료해야 합니다.

<a id="truncate도-테이블-타입에-따라-다릅니다"></a>

## TRUNCATE와 롤백

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

결과는 0과 2입니다.
현재 TRANSACTION의 TRUNCATE는 전체 행 삭제로 명시적 트랜잭션에 포함됩니다.
LOG, TAG의 데이터 정리나 CREATE, ALTER, DROP 같은 스키마 변경과 혼동하지 마세요.
스키마 작업은 업무 트랜잭션 밖에서 수행하는 것이 운영 기준입니다.

<a id="다른-테이블-조회와-쓰기의-경계가-다릅니다"></a>

## 테이블 타입별 트랜잭션 범위

활성 TRANSACTION 트랜잭션에서도 LOG, TAG, LOOKUP, VOLATILE 조회와 혼합 조인은 허용됩니다.
반면 이 타입들의 쓰기를 같은 트랜잭션에 묶을 수는 없습니다.
허용된 조회라고 해서 해당 타입이 TRANSACTION과 동일한 스냅샷 및 롤백 보장을 얻는 것도
아닙니다. 원본 수집과 업무 상태 변경 사이의 일관성은 별도로 설계하세요.

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.
[잠금과 재시도](../locking-conflict-timeout/)에서 두 연결 실습을 확인합니다.

<a id="여러-테이블과-장애-시-커밋을-구분하세요"></a>

## 다중 테이블 커밋과 장애

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다. 커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하십시오.

<a id="열린-결과-집합을-닫고-종료합니다"></a>

## 커서와 트랜잭션 종료

열린 TRANSACTION 커서가 있으면 COMMIT과 ROLLBACK이 Resource busy로 실패할 수 있습니다.
SDK의 결과 집합 및 statement를 정리한 뒤 종료 문을 다시 실행하세요.
연결 종료 시 미커밋 변경은 롤백되지만, 연결을 잃기 전에 서버에서 이미 커밋했는지는
클라이언트가 별도로 확인해야 합니다.

```sql
DROP TABLE ch8_tx;
```

BEGIN 안에서 외부 API 호출이나 긴 계산을 기다리지 마세요.
트랜잭션을 짧게 유지하고, 실패할 때 “다시 실행할 것인가, 결과부터 확인할 것인가”를
구분해 두면 운영 중 판단이 훨씬 명확해집니다.
