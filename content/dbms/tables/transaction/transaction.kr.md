---
type: dbms
title: COMMIT·ROLLBACK과 DDL의 적용 범위
weight: 90
toc: true
description: 수량 변경을 함께 취소하거나 확정하고 SAVEPOINT, 문장 오류, DDL 선행 커밋과 TRUNCATE 결과를 구분합니다.
nextstep: tables/transaction/locking-conflict-timeout
aliases:
  - /dbms/rdb-table-usage/transaction/
  - /dbms-9.0/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

부품 수량을 두 번 바꾸는 중 두 번째 문장이 실패했습니다. 먼저 처리한 변경까지 취소하려면
같은 연결에서 `ROLLBACK`을 실행해야 합니다. 이미 커밋된 변경은 취소되지 않으므로
실패한 문장과 실행 순서를 함께 확인하세요.

{{< dbms-path "두 수량을 함께 변경하는 절차" "BEGIN" "두 행 변경" "영향 행 수 확인" "COMMIT 또는 ROLLBACK" >}}

| 확인할 상황 | 실습 |
|---|---|
| 두 변경을 모두 취소하거나 확정 | 아래 `ch8_tx`에서 10과 20을 7과 23으로 변경 |
| 일부 변경만 취소 | [SAVEPOINT](#transaction-savepoints) 이후 시험 변경만 되돌리기 |
| 중복 키 오류 | [문장 실패와 전체 취소](#문장-오류-뒤에도-앞선-변경은-남아-있을-수-있습니다) 구분 |
| 전체 행 삭제 | [TRUNCATE의 버전별 차이](#truncate도-테이블-타입에-따라-다릅니다) 확인 |
| 9.0에서 DDL이 실패했는데 이전 행이 남음 | [실패 단계별 조치](#ddl-outcome)에서 선행 커밋 여부 확인 |

**Standard Edition**의 독립된 실습 환경을 사용하세요. 9.0에서 대상 DDL을 실행하면 그 앞의 변경이
먼저 확정됩니다. [DDL 실습](#ddl90)은 기본 수량 변경 예제를 마친 뒤 새 연결에서 진행하세요.

<a id="design-transaction-rdb"></a>

<a id="begin부터-종료까지-같은-연결을-사용합니다"></a>

## 트랜잭션 실행

{{< sql_syntax name="transaction" >}}

1번의 수량에서 3을 빼고 2번의 수량에 3을 더합니다. 먼저 전체를 취소한 다음 같은 변경을 다시 확정합니다.
실습 도중 연결을 바꾸거나 새 테이블을 만들지 마세요.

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

| 단계 | 1번 수량 | 2번 수량 | 확인할 내용 |
|---|---|---|---|
| 시작 | 10 | 20 | 두 행의 합은 30 |
| 두 번 변경 직후 | 7 | 23 | 같은 연결에서는 미확정 값 확인 가능 |
| `ROLLBACK` 뒤 | 10 | 20 | 두 변경을 함께 취소 |
| 다시 변경하고 `COMMIT` | 7 | 23 | 두 변경을 함께 확정 |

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

저장점 전에 넣은 행은 남고, 저장점 이후에 99로 바꾼 값과 추가한 2번 행만 취소됩니다.
`RELEASE SAVEPOINT`는 저장점을 해제합니다. 변경을 확정하는 단계는 마지막 `COMMIT`입니다.

<a id="문장-오류-뒤에도-앞선-변경은-남아-있을-수-있습니다"></a>

## 문장 오류와 롤백

첫 실습에서 만든 `ch8_tx`를 계속 사용합니다. 시작 수량이 7과 23인지 확인하세요.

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

### 조회 취소 후 트랜잭션 복구 {#cancel-recovery}

{{< dbms-path "취소 후 복구 순서" "원래 호출 종료 확인" "열린 결과 닫기" "필요한 롤백 실행" "새 커서로 재조회" >}}

취소 요청이 접수돼도 원래 실행이 끝날 때까지 연결을 유지하세요. `ERR-03027`은 실행 취소를 뜻합니다. 명시적 트랜잭션에서 읽기가 중단되면 연결이 열려 있어도 추가 정리가 필요할 수 있습니다.

| 진단 | 복구 |
|---|---|
| `ERR-02365` | 커서를 닫고 `ROLLBACK` 또는 취소 전에 만든 저장점으로 복구. 복구 전에는 일반 SQL과 COMMIT 거부 |
| `ERR-02366` | 트랜잭션 정리 실패 시 열린 결과를 닫고 전체 `ROLLBACK` 실행. 반복되면 연결 폐기 후 서버 로그 확인 |
| `ERR-02367` | 무효화된 커서의 FETCH를 중단하고 복구 후 SELECT 재실행 |

예를 들어 조회 전에 `SAVEPOINT BEFORE_ANALYSIS`를 만들었다면 `ERR-02365` 발생 후 같은 연결에서 `ROLLBACK TO SAVEPOINT BEFORE_ANALYSIS`를 실행합니다. 저장점 이전 변경을 확인한 뒤 커밋 여부를 결정하세요.

<a id="truncate도-테이블-타입에-따라-다릅니다"></a>

## TRUNCATE와 롤백

{{< callout type="warning" >}}
아래 코드는 `ch8_tx`의 **전체 행을 삭제**합니다. 9.0에서는 `ROLLBACK` 후에도 비어 있습니다.
취소가 필요하면 `DELETE`를 사용하고 트랜잭션이 끝나기 전에 대상 DDL을 실행하지 마세요.
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

| 서버 | `TRUNCATE` 직후 | `ROLLBACK` 후 | 이유 |
|---|---|---|---|
| 9.0 | 0행 | 0행 | TRANSACTION 테이블 전체 삭제가 확정됨 |
| 8.7 | 0행 | 2행 | 전체 행 삭제를 명시적 트랜잭션에 포함해 취소 가능 |

이 비교는 TRANSACTION 테이블에만 해당합니다. [LOG](/kr/dbms/tables/log/)와 [TAG](/kr/dbms/tables/tag/)의 삭제 범위는 각각 확인하세요.
아래 [DELETE와 TRUNCATE 비교](#ddl-lab)에서 취소 가능한 삭제를 확인할 수 있습니다.

[이전 안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

## 트랜잭션 중 DDL 실행 {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **주의** 대상 DDL을 실행하기 전에 앞선 변경이 커밋됩니다. DDL이 실패해도 이미 커밋된 행은 ROLLBACK으로 취소할 수 없습니다.

{{< dbms-figure "transaction" >}}

그림의 A는 아래 `doc90_tx`의 1번 행, B는 2번 행입니다. 두 행 사이에서 `doc90_event`를 만듭니다.
단계를 바꿔 확인하려면 [DDL 전후에 값이 보이는 시점](/kr/dbms/architecture/visibility/)을 참고하세요.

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

[이전 안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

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

이 실습에서는 `DETAILED_ERRORS`와 `TIMEZONE`을 변경합니다.
업무 요청을 처리하지 않는 실습용 연결을 사용하고, 실습 후에는 세션을 닫거나 원래 설정으로 돌아갑니다.

| 확인할 경우 | 롤백 후 남는 행 |
|---|---|
| 테이블 생성 성공 | 1번 유지, 이후 넣은 2번 취소 |
| 같은 이름으로 다시 생성 | 선행 커밋이 끝나 3번도 유지 |
| SQL 문법 오류 | 커밋 전 거부되어 4번 취소 |
| 시간대 변경 또는 저장점이 있는 상태의 `TRUNCATE` | 각각 5번과 6번 취소 |
| `DELETE` 뒤 롤백 | 1번과 3번 유지 |
| 기존 테이블을 대상으로 `CREATE TABLE IF NOT EXISTS` 실행 | 9번 확정 |
| `TRUNCATE` 뒤 8번을 입력하고 롤백 | 앞선 행은 삭제되고 8번도 취소되어 0행 |

**동일한 Standard DB에 독립된 연결 두 개를 여세요.** 앞의 실습을 마친 새 환경에서
`MB90_D49`와 `MB90_N49`라는 테이블이 없는지 확인합니다.

| 연결 | 할 일 | 주의할 점 |
|---|---|---|
| A | 테이블 생성, 행 입력과 취소 | 아래에서 A라고 표시한 단계는 같은 연결에서 계속합니다. |
| B | 다른 연결에 확정된 내용만 조회 | 명시적 `BEGIN` 없이 매번 조회를 마치고 결과 집합을 닫습니다. |

한 연결밖에 없으면 B의 두 조회 묶음을 건너뛰세요. A에서 B의 쿼리를 실행하면
아직 확정하지 않은 자기 변경까지 보여 예상 행 수가 다릅니다.

**A에서 1번 행 입력**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**B에서 첫 조회** · 1번 행이 아직 커밋되지 않아 결과는 0행입니다.

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**A에서 테이블을 생성한 뒤 2번 행 입력**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**B에서 두 번째 조회** · 1번 행과 새 빈 테이블이 보입니다. 2번 행은 아직 A에서만 보입니다.

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

**A에서 2번 행을 취소** · 여기부터는 A만 사용합니다.

```sql
ROLLBACK;
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

A에도 1번 행과 새 빈 테이블이 남습니다.

#### DDL 실패 시점에 따른 차이

아래 두 사례는 각자 **한 문장씩** 실행합니다. 오류가 나면 중단하는 실행기라면
같은 연결에서 바로 다음 `ROLLBACK`부터 계속하세요.

**테이블 이름 중복** · 3번 행을 입력한 후 이미 있는 `MB90_N49`를 다시 만듭니다.

```sql
ALTER SESSION SET DETAILED_ERRORS = ON;
BEGIN;
INSERT INTO MB90_D49 VALUES (3, 30);
CREATE TABLE MB90_N49 (id INTEGER);
```

`ERR-02024`가 예상됩니다. 문법 검사를 통과하고 선행 커밋까지 끝난 시점이므로
다음 `ROLLBACK`을 실행해도 1번과 3번이 남습니다.

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

**문법 오류** · 4번 행을 추가한 뒤 열 목록 끝에 쉼표를 남긴 생성문을 단독으로 실행합니다.

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (4, 40);
```

```sql
CREATE TABLE MB90_INVALID49 (id INTEGER, );
```

여기서는 `ERR-02010`이 예상됩니다. 아직 선행 커밋 전입니다.
아래 두 문장을 실행하면 4번은 취소되고 1번과 3번만 조회됩니다.

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

#### 세션 설정과 열린 저장점

시간대만 바꾸면 5번 행은 커밋되지 않습니다. 6번 행을 넣고 저장점을 만든 뒤 `TRUNCATE`를
실행하면 `ERR-02857`로 거절됩니다. 오류 후 같은 연결에서 저장점 정리와 전체 롤백을 마칩니다.
두 경우 모두 전체 롤백 뒤 1번과 3번만 남습니다.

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

#### 삭제·조건부 생성·전체 삭제 확인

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

<a id="다른-테이블-조회와-쓰기의-경계가-다릅니다"></a>

## 테이블 타입별 트랜잭션 범위

활성 TRANSACTION 트랜잭션에서도 LOG, TAG, LOOKUP, VOLATILE 조회와 혼합 조인은 허용됩니다.
반면 이 타입들의 쓰기를 같은 트랜잭션에 묶을 수는 없습니다.
허용된 조회라고 해서 해당 타입이 TRANSACTION과 동일한 스냅샷 및 롤백 보장을 얻는 것도
아닙니다. 원본 수집과 업무 상태 변경 사이의 일관성은 별도로 설계하세요.

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.
[잠금과 재시도](/kr/dbms/tables/transaction/locking-conflict-timeout/)에서 두 연결 실습을 확인합니다.

<a id="여러-테이블과-장애-시-커밋을-구분하세요"></a>

## 다중 테이블 커밋과 장애

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다. 커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하십시오.

<a id="열린-결과-집합을-닫고-종료합니다"></a>

## 커서와 트랜잭션 종료

열린 TRANSACTION 커서가 있으면 COMMIT과 ROLLBACK이 Resource busy로 실패할 수 있습니다.
SDK의 결과 집합 및 statement를 정리한 뒤 종료 문을 다시 실행하세요.
연결 종료 시 미커밋 변경은 롤백되지만, 연결을 잃기 전에 서버에서 이미 커밋했는지는
클라이언트가 별도로 확인해야 합니다.

첫 실습용 연결로 돌아가 열려 있는 트랜잭션이 없는지 확인하고 `ch8_tx`를 정리하세요.

```sql
DROP TABLE ch8_tx;
```

BEGIN 안에서 외부 API 호출이나 긴 계산을 기다리지 마세요.
트랜잭션을 짧게 유지하고, 실패할 때 “다시 실행할 것인가, 결과부터 확인할 것인가”를
구분해 두면 운영 중 판단이 훨씬 명확해집니다.
