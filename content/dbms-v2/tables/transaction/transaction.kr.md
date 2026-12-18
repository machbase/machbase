---
type: dbms-v2
title: TRANSACTION 트랜잭션
weight: 90
toc: true
original: /kr/dbms/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

여러 SQL을 실행하다가 중간 문장이 실패하면 앞선 변경도 사라졌다고 생각하기 쉽습니다.
하지만 일반 제약 오류는 실패한 문장과 전체 트랜잭션을 구분해서 처리합니다.
이 절에서는 같은 테이블 안의 변경으로 COMMIT과 ROLLBACK 경계를 먼저 확인합니다.

<a id="design-transaction-rdb"></a>

<a id="begin부터-종료까지-같은-연결을-사용합니다"></a>

## 트랜잭션 중 DDL 실행 {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **주의** 대상 DDL을 실행하기 전에 앞선 변경이 커밋됩니다. DDL이 실패해도 이미 커밋된 행은 ROLLBACK으로 취소할 수 없습니다.

Standard Edition의 새 연결에서 사용하지 않는 테이블 이름으로 실행합니다. 첫 INSERT 직후와 CREATE 직후에 다른 연결에서 `doc90_tx`를 조회해
보세요. 첫 행은 CREATE 이후부터 보입니다.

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

첫 조회에는 `(1, 10)`만 남고 새 테이블의 행 수는 0입니다. DDL은 확정되며 같은 BEGIN 안에서 다음 변경을 계속할 수 있습니다. 마지막 ROLLBACK은 두 번째
INSERT만 취소합니다.

### 테이블이 이미 존재하는 경우

이어서 같은 연결에서 실행합니다. 의도적으로 발생시키는 `ERR-02024` 뒤에도 나머지 문장을 실행하세요.

```sql
BEGIN;
INSERT INTO doc90_tx VALUES (3, 30);
CREATE LOG TABLE doc90_event (id INTEGER);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
```

이번에는 1번과 3번이 남습니다. 재시도 전에 다른 연결에서 데이터와 스키마를 모두 확인합니다.

```sql
DROP TABLE doc90_event;
DROP TABLE doc90_tx;
```

### 커밋 전 거절과 복구

활성 SAVEPOINT(2857), 열린 커서(2858), APPEND(2859)로 거절되면 선행 커밋이 없습니다. 저장점을 해제하고 커서와 APPEND를 닫은 뒤 계속할지
결정하세요. 트랜잭션 재개 실패(2860)는 해당 연결을 풀에서 제거하고 새 연결로 확인합니다.

[이전 안내](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)

ROLLBACK TO SAVEPOINT는 저장점을 남깁니다. 다른 저장점까지 모두 RELEASE한 후 DDL을 실행하면 앞선 변경이 즉시 커밋됩니다. 변경을 버리려면 먼저 전체
ROLLBACK을 실행하세요. 준비만 한 문장은 열린 커서가 아닙니다. JDBC ResultSet은 끝까지 읽거나 닫고 APPEND는 Flush 후에도 Close까지 호출합니다.

### 실패 단계에 따라 재시도하기 {#ddl-outcome}

한 연결에서 `DETAILED_ERRORS`를 켜고 오류가 발생한 호출의 진단 정보를 읽으세요. 예를 들어 중복 생성 오류 뒤에는 다음 정보가 붙을 수 있습니다.

```text
[IMPLICIT_COMMIT=completed DDL_COMPLETED=false TRANSACTION_RESUMED=true]
```

이 예에서 앞선 변경은 커밋됐고 DDL 자체는 실패했으며 트랜잭션은 재개됐습니다. 필드가 없으면 커밋 여부를 추측하지 마세요.

| 실패 단계 | 앞선 DML과 조치 |
|---|---|
| 문장 수·문법 검사 | 미커밋. SQL 수정 또는 롤백 |
| SAVEPOINT, cursor, APPEND | 미커밋. 자원 정리 후 다시 실행 |
| 선행 COMMIT 실패 | DDL은 시작하지 않음. 커밋 결과 확인 |
| 중복·객체 없음·권한 오류 | 실행 단계라면 커밋됨. DDL만 재시도 |
| 잠금 시간 초과·취소 | 선행 커밋은 유지됨. 행과 객체 확인 |
| 응답 전 연결 유실 | 새 연결에서 두 결과 확인 |

DDL이 끝나면 새 저장소 트랜잭션에서 작업합니다. BEGIN의 기준 시각이 같아도 잠금과 읽기 스냅샷은 바뀔 수 있습니다. 두 행의 NOW()가 같다는 사실만으로 같은 커밋에
속한다고 판단하지 마세요. FETCH, 커서 닫기, 준비문 해제는 그 자체로 선행 커밋을 일으키지 않습니다.

### SAVEPOINT, DELETE, TRUNCATE {#ddl-lab}

아래는 Standard Edition의 독립 실습입니다. 새 이름으로 같은 연결에서 한 문장씩 실행하고 예상한 오류 뒤에도 계속합니다. 다른 연결에서는 CREATE 직전까지 1번
행이 보이지 않습니다.

**A**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**B** — 0행

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**A**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**B** — 1번 행과 빈 테이블이 보입니다. 2번 행은 아직 A에서만 보입니다.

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

첫 행과 빈 테이블이 남습니다. 다음 중복 오류 2024는 3번 행의 커밋 후에, 문법 오류 2010은 4번 행의 커밋 전에 발생합니다.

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

시간대 변경은 커밋하지 않습니다. 저장점이 열려 있으면 TRUNCATE는 2857로 거절됩니다. 두 경우 모두 롤백 후 1번과 3번만 남습니다.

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

DELETE 직후 0행, 롤백 후 2행입니다. `IF NOT EXISTS`로 새 객체를 만들지 않아도 9번이 확정됩니다. TRUNCATE 뒤에는 마지막 INSERT만 취소되므로
0행입니다.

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

### DDL 전후의 기준 시각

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

두 비교는 모두 참입니다. 후속 작업은 같은 BEGIN의 시작 시각을 사용합니다. 마지막 ROLLBACK은 입력만 취소하므로 테이블은 남고 행 수는 0입니다. 명시적 블록은
COMMIT 또는 ROLLBACK으로 종료하세요.

### 쓰기 범위와 복구 순서

Standard의 명시적 트랜잭션에서 LOG 입력은 2387, TAG·LOOKUP·VOLATILE 쓰기는 2388로 거절될 수 있습니다. 스키마 변경 허용과 행 변경의 트랜잭션
지원은 별개입니다.

취소나 연결 유실 후에는 민감한 값을 제외하고 오류 번호와 진단을 보관합니다. 다른 연결에서 업무 행을 키로 조회하고 테이블·컬럼·인덱스·권한을 확인합니다. Cluster에서는
다른 Broker에서도 확인하되 노드별로 COMMIT을 반복하지 마세요. 이미 반영된 단계를 제외하고 재개합니다.

## 트랜잭션 실행

{{< sql_syntax name="transaction" >}}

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

{{< dbms_since "v9.0.0" >}}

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

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0에서는 두 조회 모두 0입니다. TRUNCATE로 확정된 삭제는 ROLLBACK으로 취소되지 않습니다. 취소해야 하는 경우 TRANSACTION 테이블에서 DELETE를 사용하고 그 뒤에 DDL을 실행하지 마세요.

**8.7** — 결과는 0과 2입니다.
TRANSACTION의 TRUNCATE는 전체 행 삭제로 명시적 트랜잭션에 포함됩니다.
LOG, TAG의 데이터 정리나 CREATE, ALTER, DROP 같은 스키마 변경과 혼동하지 마세요.
스키마 작업은 업무 트랜잭션 밖에서 수행하는 것이 운영 기준입니다.

[이전 안내](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="다른-테이블-조회와-쓰기의-경계가-다릅니다"></a>

## 테이블 타입별 트랜잭션 범위

활성 TRANSACTION 트랜잭션에서도 LOG, TAG, LOOKUP, VOLATILE 조회와 혼합 조인은 허용됩니다.
반면 이 타입들의 쓰기를 같은 트랜잭션에 묶을 수는 없습니다.
허용된 조회라고 해서 해당 타입이 TRANSACTION과 동일한 스냅샷 및 롤백 보장을 얻는 것도
아닙니다. 원본 수집과 업무 상태 변경 사이의 일관성은 별도로 설계하세요.

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.
[잠금과 재시도](/kr/dbms-v2/tables/transaction/locking-conflict-timeout/)에서 두 연결 실습을 확인합니다.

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
