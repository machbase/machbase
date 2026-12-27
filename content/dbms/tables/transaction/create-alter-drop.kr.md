---
type: dbms
title: TRANSACTION 키·컬럼 추가와 삭제
weight: 30
toc: true
description: 기존 행이 있는 테이블에서 키 제약과 새 기본값을 확인하고 컬럼 및 인덱스의 변경 순서를 정합니다.
nextstep: tables/transaction/data-input-mutation
aliases:
  - /dbms/rdb-table-usage/create-alter-drop/
  - /dbms-9.0/rdb-table-usage/create-alter-drop/
---

{{< dbms_since "v8.7.0" >}}

운영 중인 업무 테이블에 새 키를 추가할 때는 기존 값의 NULL과 중복부터 확인하세요.
이 실습에서는 한 행을 먼저 입력한 뒤 [키 추가](#create-rdb-primary-key-index), [컬럼 기본값 적용](#alter-rdb-table),
[인덱스와 컬럼 정리](#인덱스와-의존-객체를-먼저-정리합니다) 순으로 변경합니다.

{{< callout type="warning" >}}
9.0에서 스키마 변경을 시도하면 앞선 변경이 먼저 커밋될 수 있습니다.
업무 트랜잭션을 정리한 별도 연결에서 실행하고 [DDL 오류별 처리](/kr/dbms/tables/transaction/transaction/#ddl-outcome)를 확인하세요.
{{< /callout >}}

<a id="create-rdb-table"></a>

<a id="테이블을-만들고-한-행을-준비합니다"></a>

## 테이블 생성

이 실습은 같은 주문 항목 한 행을 끝까지 추적합니다. 중간 단계에서 `ALTER TABLE`이 실패하면
다음 변경이나 삭제를 중단하고 테이블·컬럼 이름을 확인하세요.

| 단계 | 필요한 이름과 상태 |
|---|---|
| 최초 등록 | `ch8_ddl`에 ID 1, 코드 `P-01`, 수량 10 |
| 열 추가 | `label`, `status`, `limits`가 모두 추가된 후에만 세 열 조회 |
| 열 이름 변경 | `code`가 `product_code`로 바뀐 뒤 새 이름으로 조회 |
| 테이블 이름 변경 | `ch8_product`에서 ID 1이 확인된 뒤에만 전체 삭제 예제로 이동 |

`tx_existing_key_lab`은 중간에 복합 키만 확인하는 별도 실습입니다.

```sql
CREATE TRANSACTION TABLE ch8_ddl (
    id   LONG,
    code VARCHAR(32),
    qty  INTEGER
);
INSERT INTO ch8_ddl VALUES (1, 'P-01', 10);
```

<a id="create-rdb-primary-key-index"></a>

<a id="기존-데이터에-키와-인덱스를-추가합니다"></a>

## 키와 인덱스 생성

```sql
CREATE PRIMARY KEY INDEX ch8_ddl_pk ON ch8_ddl(id);
CREATE UNIQUE INDEX ch8_ddl_code ON ch8_ddl(code);
CREATE INDEX ch8_ddl_qty ON ch8_ddl(qty);
```

machsql에서는 다음 명령으로 인덱스의 이름과 대상 컬럼을 확인합니다. SDK에서는 이 명령을 건너뛰세요.

```text
SHOW INDEX ch8_ddl_code;
```

id는 단일 PRIMARY KEY, code는 별도 업무 키입니다.
기존 데이터에 중복이나 PRIMARY KEY의 NULL이 있으면 생성이 실패할 수 있습니다.
복합 고유성은 CREATE UNIQUE INDEX로 만들며, CREATE TABLE 내부의 UNIQUE 제약 문법은
지원하지 않습니다.

<a id="create-rdb-auto-increment"></a>

자동 번호가 필요한 경우에는 생성 시 `LONG PRIMARY KEY AUTO_INCREMENT`를 지정합니다.
이 절의 id는 직접 입력한 값이며 자동 번호 컬럼이 아닙니다.
두 생성 방식을 같은 객체에 중복 실행하지 마세요.
[AUTO_INCREMENT](/kr/dbms/sql/syntax/auto-increment-syntax/)에 별도 실습이 있습니다.

<a id="alter-rdb-table"></a>

<a id="새-컬럼이-기존-행에-어떻게-보이는지-확인합니다"></a>

### 기존 테이블에 복합 기본 키 추가

아직 기본 키가 없는 테이블에 추가합니다. 기존 데이터에 NULL이나 중복 키 조합이 있으면 인덱스 생성은 실패합니다. 아래 조회는 (1, 2)를 반환합니다.

```sql
CREATE TRANSACTION TABLE tx_existing_key_lab (a INTEGER, b INTEGER);
INSERT INTO tx_existing_key_lab VALUES (1, 2);
CREATE PRIMARY KEY INDEX tx_existing_key_pk ON tx_existing_key_lab (b, a);
SELECT a, b FROM tx_existing_key_lab ORDER BY b, a;
DROP TABLE tx_existing_key_lab;
```

## 컬럼 추가와 기본값

```sql
ALTER TABLE ch8_ddl ADD COLUMN (label VARCHAR(64));
ALTER TABLE ch8_ddl ADD COLUMN (status VARCHAR(16) DEFAULT 'NEW');
ALTER TABLE ch8_ddl ADD COLUMN (limits DECIMAL(12)[2] DEFAULT [10, 20]);

SELECT id, label, status, limits FROM ch8_ddl ORDER BY id;
```

1번 행에서 label은 NULL, status는 NEW, limits는 [10, 20]입니다.
DEFAULT가 없는 ARRAY 컬럼을 추가하면 기존 행은 배열 전체가 NULL입니다.

`ADD COLUMN`의 `DEFAULT`와 `CREATE TABLE`의 `DEFAULT`는 허용 범위가 다릅니다.
위처럼 `ADD COLUMN`에는 타입에 맞는 값을 지정할 수 있지만, `CREATE TABLE`의 컬럼 정의에서는
`DATETIME` 컬럼의 `DEFAULT SYSDATE`만 사용할 수 있습니다. 다른 타입이나 다른 값을 지정하면
각각 `ERR-02346`, `ERR-02347`로 거부됩니다. 생성 시점에 기본값이 필요하면 컬럼을 먼저
만들고 `ADD COLUMN`으로 추가하거나, 입력 구문에서 값을 지정하십시오.
배열 안의 일부 요소가 NULL인 경우와 구분하세요.

컬럼 정의는 괄호로 묶습니다. 이 문법은 다른 DBMS의 ALTER TABLE 형식과 혼동하기 쉽습니다.
TRANSACTION은 MODIFY COLUMN으로 길이와 타입을 변경하는 기능을 지원하지 않습니다.
필요하면 새 스키마로 이관하는 절차를 별도로 준비하세요.

<a id="인덱스와-의존-객체를-먼저-정리합니다"></a>

## 컬럼 변경과 의존 객체

```sql
DROP INDEX ch8_ddl_qty;
ALTER TABLE ch8_ddl DROP COLUMN (qty);
ALTER TABLE ch8_ddl DROP COLUMN (label);
ALTER TABLE ch8_ddl DROP COLUMN (limits);
ALTER TABLE ch8_ddl RENAME COLUMN code TO product_code;

SELECT id, product_code, status FROM ch8_ddl;
```

machsql에서는 다음 명령으로 인덱스의 이름과 대상 컬럼을 확인합니다. SDK에서는 이 명령을 건너뛰세요.

```text
SHOW INDEX ch8_ddl_code;
```

기존 1번 행의 P-01 및 NEW 값과 업무 키 인덱스가 유지됩니다.
PRIMARY KEY, UNIQUE, 일반, JSON path 인덱스가 참조하는 컬럼은 해당 인덱스부터 확인해야
합니다. 마지막 사용자 컬럼은 삭제할 수 없습니다.

VIEW가 테이블이나 컬럼을 참조하면 관련 이름 변경과 삭제가 거부될 수 있습니다.
VIEW뿐 아니라 애플리케이션 SQL과 prepared statement도 변경 영향을 받습니다.
DDL 이후에는 기존 prepared statement를 무조건 재사용하지 말고 다시 준비할 필요를
확인하세요.

```sql
ALTER TABLE ch8_ddl RENAME TO ch8_product;
SELECT id, product_code, status FROM ch8_product;
```

이전 이름인 `ch8_ddl`이 새 테이블 `ch8_product`로 바뀌었습니다.
기존 1번 행의 `P-01`과 `NEW`가 그대로인지 확인하세요.
`ERR-02056`은 컬럼 추가나 이름 변경이 빠졌을 때, `ERR-02025`는 테이블 이름 변경이
완료되지 않았을 때 나타날 수 있습니다. 해당 단계의 성공 여부부터 확인하세요.

<a id="drop-rdb-table"></a>

<a id="전체-삭제와-정의-삭제를-구분합니다"></a>

## 전체 삭제와 테이블 삭제

{{< callout type="warning" >}}
다음 명령은 이 실습의 `ch8_product` 전체를 비우고 테이블까지 제거합니다. 9.0에서는
`TRUNCATE` 직후 삭제가 확정되므로 `ROLLBACK`으로 행을 되살릴 수 없습니다.
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_product;
SELECT COUNT(*) AS during_delete FROM ch8_product;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_product;
DROP TABLE ch8_product;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0에서는 두 조회 모두 0입니다. TRUNCATE로 확정된 삭제는 ROLLBACK으로 취소되지 않습니다. 취소해야 하는 경우 TRANSACTION 테이블에서 DELETE를 사용하고 그 뒤에 DDL을 실행하지 마세요.

**8.7** — 건수는 각각 0과 1입니다. TRANSACTION의 TRUNCATE는 전체 행 삭제로 처리되어
명시적 트랜잭션 안에서 롤백할 수 있습니다. 다른 타입은 각 테이블의 삭제 규칙을 확인하세요.
[TAG 데이터 삭제](/kr/dbms/tables/tag/operations-lifecycle/)에는 범위를 정한 `DELETE`를 사용합니다. 마지막 DROP은 데이터, 정의, 관련 인덱스를 삭제합니다.

[이전 안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="rdb-ddl-operation-notes"></a>

<a id="ddl은-업무-트랜잭션-밖에서-수행하세요"></a>

## DDL 운영 주의사항

스키마 변경을 BEGIN 안에 넣어 나중에 ROLLBACK할 수 있다고 가정하지 마세요.
같은 테이블의 활성 트랜잭션이나 열린 커서는 DDL을 차단할 수 있으므로 먼저 결과 집합과
업무 트랜잭션을 정리합니다.

ADD 및 DROP COLUMN은 카탈로그와 별도 저장 파일을 함께 변경합니다.
작업 중 서버가 중단되었다면 재시작 복구가 끝나기 전에 같은 DDL을 반복하지 마세요.
복구 후 DESC, 대표 SELECT와 INSERT, 인덱스와 VIEW를 확인하고 서버 로그도 점검합니다.
내부 저장 파일을 직접 옮기거나 수정하거나 삭제하는 방식으로 복구하려 하지 마세요.

예상과 다른 스키마가 보이면 변경 전 DDL, 실행 순서, 첫 오류를 함께 살펴보세요.
마지막 오류만 보는 것보다 원인을 찾기 쉽습니다.

## 이름을 다시 사용할 수 없을 때 {#name-busy}

`SHOW TABLES`에 이름이 없는데 `ERR-02390`으로 생성이 거부되면 [이전 CREATE·DROP의 정리 상태](/kr/dbms/reference/error-codes/#cleanup-name)를 확인하세요.
