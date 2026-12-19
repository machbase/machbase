---
type: dbms
title: ROWID와 업무 식별자
weight: 60
toc: true
description: 내부 행 식별자를 어디까지 사용할 수 있는지 테이블에 선언한 기본 키와 비교합니다.
aliases:
  - /dbms/reference/sql/rowid/
  - /dbms/application-integration/rowid-generated-id/
  - /dbms/development-tools-integration/rowid-generated-id/
  - /dbms-9.0/reference/sql/rowid/
  - /dbms-9.0/application-integration/rowid-generated-id/
  - /dbms-9.0/development-tools-integration/rowid-generated-id/
---

여러 장비에서 동일 시각의 측정값이 들어올 수 있습니다. [동률을 선택할 키](/kr/dbms/troubleshooting/tie-conflict/)나 다른 서버에서도 유지해야 하는 업무 식별자는 원본 장비 번호와 순번으로 따로 관리하세요.

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0부터 지원되는 기능

`ROWID`는 테이블 안의 한 행을 다시 찾기 위한 64비트 식별자입니다. 이 페이지는 SQL에서의
의미, 테이블별 조회 조건, INSERT 실행 결과와 유효 기간을 정의합니다. SDK별 접근 API와
코드는 [SDK 기능 지원 범위](/kr/dbms/connect/sdk-support-scope/)와 각 언어
페이지를 참고하십시오.

이 기능은 Standard Edition에서 지원합니다. 서버와 SDK를 ROWID를 지원하는 버전으로 함께
업데이트해야 합니다. Cluster Edition에서는 사용할 수 없습니다.

## ROWID와 업무 키 구분

ROWID는 현재 테이블의 저장 행 위치를 가리키는 식별자이며, 주문 번호나 장비 ID 같은 영구
업무 키가 아닙니다.

- 일반 컬럼이 아니므로 `SELECT *`에는 포함되지 않습니다. 필요한 경우 명시적으로 조회합니다.
- 다른 테이블의 ROWID와 비교하거나 다른 테이블 조회에 사용하지 않습니다.
- ROWID 값을 분해하거나 산술 연산에 사용하지 않습니다.
- 숫자의 크기가 전체 테이블의 입력 순서를 의미하지는 않습니다.
- 신규 테이블에는 `ROWID`라는 실제 컬럼을 정의할 수 없습니다.
- 이전 버전에서 실제 `ROWID` 컬럼을 만든 테이블은 그 컬럼을 우선합니다. ROWID 의사 컬럼을
  사용하려면 기존 컬럼의 이름을 변경합니다.

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE name = 'TAG-01';
```

예시의 `sensor_tag`는 태그 이름, 시각, 측정값이 있는 TAG 테이블입니다.
위 조회로 받은 번호로 **같은 테이블의 한 행**을 다시 찾을 수 있습니다.
아래 SQL에서 `?`는 [준비문](/kr/dbms/connect/jdbc/prepared-types/)으로 받은 번호를 바인딩할 자리입니다.
빈 DB에서 실행하려면 [업무 키와 함께 확인하는 예제](#rowid-lab)부터 시작하세요.

## 테이블별 지원 범위

| 테이블 | ROWID의 의미 | 조회 조건 | 단일 INSERT 결과 |
|--------|--------------|-----------|------------------|
| LOG | 저장된 로그 행의 식별자 | `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY` | 생성된 ROWID 반환 |
| TAG | 저장된 원본 TAG 행의 식별자 | 최상위 `AND`에 포함된 단일 `ROWID = 값` | 생성된 ROWID 반환 |
| TRANSACTION | 단일 `LONG`/`INT64` PRIMARY KEY 값 | 기존 PK가 지원하는 조건 | PK 값을 ROWID로 반환 |
| LOOKUP | 단일 `LONG`/`INT64` PRIMARY KEY 값 | 기존 PK가 지원하는 조건 | PK 값을 ROWID로 반환 |
| VOLATILE | 단일 `LONG`/`INT64` PRIMARY KEY 값 | 기존 PK가 지원하는 조건 | PK 값을 ROWID로 반환 |

TRANSACTION, LOOKUP, VOLATILE 테이블에서는 `AUTO_INCREMENT` 사용 여부와 관계없이 값이
`0` 이상인 단일 `LONG`/`INT64` PRIMARY KEY를 ROWID로 사용합니다. 애플리케이션이 PK 값을
지정한 경우에는 그 값이 반환되고, `AUTO_INCREMENT` PK를 생략하거나 NULL로 지정한 경우에는
서버가 생성한 값이 반환됩니다. 음수 PK는 ROWID로 사용할 수 없습니다.

LOG와 TAG ROWID는 `0..UINT64_MAX-1`, 세 PRIMARY KEY 기반 테이블은
`0..INT64_MAX` 범위입니다. `0`은 유효한 값이며 `UINT64_MAX`는 ROWID로 사용할 수
없습니다.

### LOG 조회

LOG ROWID는 범위 조회와 정렬에 사용할 수 있습니다. `_ARRIVAL_TIME`은 여러 행에서 같을 수
있으므로 특정 행을 다시 찾는 용도로는 ROWID를 사용합니다.

```sql
SELECT ROWID, message
  FROM app_log
 WHERE ROWID >= ?
   AND ROWID < ?
 ORDER BY ROWID;
```

`ROWID IN (...)`은 지원하지 않습니다.

### TAG 조회

TAG는 단일 ROWID 일치 조회만 지원합니다. 태그 이름, 시간, 값 조건을 `AND`로 함께 지정할
수 있으며 모든 조건을 만족해야 행을 반환합니다.

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE ROWID = ?
   AND name = 'TAG-01'
   AND time >= TO_DATE('2026-08-10 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

TAG에서 `ROWID = ?`는 사용할 수 있습니다. 아래 표에서 X로 표시한 범위 조건과 정렬 등은 지원하지 않습니다.

| 사용법 | 지원 여부 |
|--------|:---------:|
| `ROWID = ?` | O |
| `ROWID > ?`, `BETWEEN` 등 범위 조건 | X |
| `ROWID IN (...)` | X |
| `ROWID = ? OR ...` | X |
| `ORDER BY ROWID` | X |
| `DELETE ... WHERE ROWID = ?` | X |
| rollup, custom rollup, stat 결과와 결합 | X |

### TRANSACTION, LOOKUP, VOLATILE 비교

<a id="rowid-lab"></a>

아래 세 테이블은 모두 `AUTO_INCREMENT`를 사용합니다. 같은 이름의 객체가 없는 실습용 DB에서
직접 번호를 넣어 기본 키와 ROWID를 비교합니다.

```sql
CREATE TRANSACTION TABLE V2R_ORDERS (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100), customer VARCHAR(32)
);

CREATE LOOKUP TABLE V2R_LOOKUP_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE V2R_VOLATILE_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

```sql
INSERT INTO V2R_ORDERS VALUES (41, 'motor', 'LINE-A');
INSERT INTO V2R_LOOKUP_ORDERS VALUES (41, 'motor');
INSERT INTO V2R_VOLATILE_ORDERS VALUES (41, 'motor');

SELECT ROWID, id, item FROM V2R_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_LOOKUP_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_VOLATILE_ORDERS WHERE id = 41;
```

각 조회는 `41, 41, motor`를 출력합니다. `LONG` 기본 키가 41이라서 세 테이블의
ROWID가 모두 41입니다. 다른 테이블의 41번 행과 같은 주문이라는 의미는 없습니다.
[재시작 후 자동 번호의 차이](/kr/dbms/sql/syntax/auto-increment-syntax/#테이블별-차이)도 확인하세요.

| 항목 | TRANSACTION | LOOKUP | VOLATILE |
|------|-------------|--------|----------|
| 행과 다음 자동값의 재시작 후 유지 | O | O | X |
| 명시적 트랜잭션 | O | X | X |
| `INSERT ... SELECT`로 자동값 생성 | O | X | X |
| AUTO_INCREMENT 테이블 UPSERT | O (ROWID 반환 X) | X | X |
| 단일 `INSERT ... VALUES` 결과 ROWID | O | O | O |

LOOKUP의 `PROPERTY(SEQUENCE)`와 `NEXTVAL()`은 `AUTO_INCREMENT`와 별개의 기능입니다. 두
방식을 같은 컬럼에 함께 지정하지 않습니다.

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0에서는 대상 DDL 실행 전에 미커밋 변경을 확정합니다.

[커밋 결과 확인하기](/kr/dbms/tables/transaction/transaction/#ddl90)

다음은 TRANSACTION 테이블을 사용하는 **8.7 계열**의 제한입니다.
명시적 트랜잭션이 진행 중일 때는 TRANSACTION 테이블 DDL을 실행할 수 없습니다.
`CREATE TRANSACTION TABLE`이 `ERR-02362`로 실패하면 먼저 `COMMIT` 또는 `ROLLBACK`한 뒤
다시 실행합니다.

### JOIN, 집계와 View

주문 41에 품목 두 개를 연결합니다. JOIN 결과에는 전체 결과를 대표하는 ROWID가 없으므로
필요한 원본 테이블 별칭의 ROWID를 각각 조회합니다.

```sql
CREATE TRANSACTION TABLE V2R_ORDER_ITEMS (
    line_no LONG PRIMARY KEY, order_id LONG, item VARCHAR(100)
);
INSERT INTO V2R_ORDER_ITEMS VALUES (501, 41, 'motor');
INSERT INTO V2R_ORDER_ITEMS VALUES (502, 41, 'bearing');

SELECT a.ROWID AS order_rowid,
       b.ROWID AS item_rowid,
       a.customer, b.item
  FROM V2R_ORDERS a JOIN V2R_ORDER_ITEMS b ON a.id = b.order_id
 ORDER BY b.line_no;
```

| 조회 형태 | ROWID 처리 |
|-----------|------------|
| JOIN | 필요한 원본 테이블 별칭마다 `alias.ROWID` 지정 |
| 집계, `GROUP BY`, `DISTINCT`, 집합 연산 | 결과 행에 새 ROWID를 만들지 않음 |
| View, CTE, inline view | 내부 SELECT에서 ROWID를 명시적으로 선택한 경우에만 전달 |

두 품목에서 주문 쪽의 번호는 41로 반복되고, 품목 쪽의 번호만 달라집니다.

| order_rowid | item_rowid | customer | item |
|---:|---:|---|---|
| 41 | 501 | LINE-A | motor |
| 41 | 502 | LINE-A | bearing |

실습을 마치면 위에서 직접 만든 객체만 삭제합니다.

```sql
DROP TABLE V2R_ORDER_ITEMS;
DROP TABLE V2R_ORDERS;
DROP TABLE V2R_LOOKUP_ORDERS;
DROP TABLE V2R_VOLATILE_ORDERS;
```

## INSERT 결과로 ROWID를 받는 조건

`INSERT ... RETURNING ROWID` 문법은 사용하지 않습니다. 지원되는 SDK는 성공한 단일
`INSERT ... VALUES`의 실행 결과에 ROWID를 함께 제공합니다.

| 입력 방식 | generated ROWID | 설명 |
|-----------|:---------------:|------|
| 단일 direct `INSERT ... VALUES` | O | 행 한 개가 성공적으로 생성된 경우 |
| 단일 prepared INSERT | O | 실행할 때마다 현재 결과를 반환 |
| `INSERT ... SELECT` | X | 여러 행을 만들 수 있으므로 단일 값을 반환하지 않음 |
| execute-array, batch, `executemany()` | X | 마지막 내부 행을 대표값으로 노출하지 않음 |
| Append API, append batch | X | 고속 입력 경로에서는 반환하지 않음 |
| loader | X | 파일 입력 경로에서는 반환하지 않음 |
| UPSERT | X | INSERT 또는 UPDATE 중 하나를 단일 ROWID로 대표하지 않음 |
| 실패한 INSERT | X | 이전 실행의 ROWID도 지워짐 |

generated ROWID는 statement별 결과입니다. 연결 전체에서 최근 값을 조회하는 SQL 함수는
제공하지 않습니다.

## 조회 결과와 오류 구분

형식이 올바른 ROWID가 현재 테이블에 없으면 오류가 아니라 0행을 반환합니다. 삭제된 행,
추가 조건과 일치하지 않는 행도 같습니다. 반면 NULL, 음수 PK, `UINT64_MAX`, 숫자로 변환할
수 없는 값, TAG에서 지원하지 않는 범위, IN, OR, 정렬 조건은 오류입니다.

## 유효 기간과 재시도

ROWID를 장기간 보관하는 업무 키로 사용하지 않습니다.

| 상황 | 기존 ROWID |
|------|------------|
| 정상 재시작 | 보존된 행은 유지 |
| ROWID 보존을 지원하는 제품 backup/restore | 보존된 행은 유지 |
| 행 DELETE | 무효 |
| transaction ROLLBACK | 해당 INSERT의 ROWID 무효 |
| snapshot recovery로 폐기된 행 | 무효 |
| LOG TRUNCATE | 과거 값이 재사용될 수 있음 |
| 테이블 DROP 후 재생성 | 과거 값이 다른 행을 가리킬 수 있음 |
| export/import 또는 행 재삽입 | 보존되지 않음 |

INSERT는 성공했지만 네트워크 응답이 끊기면 애플리케이션이 ROWID를 받지 못할 수 있습니다.
이때 같은 INSERT를 자동 재시도하면 중복 행이 생길 수 있으므로 업무 키나 별도의 idempotency
정책으로 실제 반영 여부를 먼저 확인합니다.

## 관련 문서

- [SDK 기능 지원 범위](/kr/dbms/connect/sdk-support-scope/)
- [AUTO_INCREMENT](/kr/dbms/sql/syntax/auto-increment-syntax/)
- [LOG 데이터 입력](/kr/dbms/tables/log/data-input-mutation/)
- [TAG 데이터 입력](/kr/dbms/tables/tag/data-input-mutation/)
