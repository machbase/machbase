---
type: docs
title: '20.1.1 SQL 문법 사전'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

SQL 문법 사전은 Machbase에서 지원하는 모든 SQL 구문의 BNF 표기와 최소 예시를 제공합니다.

## SQL 요청 단위 {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

직접 실행, 준비문, Embedded 모두 요청 한 번에 한 문장씩 전송합니다. 두 번째 문장이 있으면 첫 문장도 실행하지 않고 `ERR-02850` (`42601`)을
반환합니다. 문자열과 주석 안의 세미콜론과 빈 구분자는 문장으로 세지 않습니다.

[문자열 리터럴](./string-literals/) · [INTERVAL](./interval/) · [버전별
변경](../../support-scope-constraints/compatibility-version/#upgrade90)

### 세미콜론과 일괄 처리

8.x에서 마지막 문장만 실행되던 요청도 9.0에서는 전체가 거절됩니다. 두 INSERT를 한 번에 보내면 2850 오류가 나고 저장되는 행은 없습니다. 같은 연결에서 각 문장을
다시 보낼 수 있습니다.

아래는 각각 요청 하나입니다. 마지막 구분자는 생략할 수 있습니다. 인용 식별자와 주석에도 세미콜론이 들어가므로 문자 하나로 분리하지 마세요.

```sql
SELECT 1;; -- trailing
SELECT 'a;b' AS "x;y";
SELECT E'a\n;b' /* ; */;
```

여러 값에는 준비문과 배열 바인드를 사용합니다. 서로 다른 수정문은 JDBC의 addBatch()마다 한 문장씩 등록한 뒤 executeBatch()를 호출합니다.

## 지원 SQL 구문 목록

| 구문 | 분류 | 설명 |
|------|------|------|
| [CREATE TABLE](./ddl-syntax/#create-table) | DDL | 로그/TAG/LOOKUP/VOLATILE/TRANSACTION 테이블 생성 |
| [DROP TABLE](./ddl-syntax/#drop-table) | DDL | 테이블 삭제 |
| [ALTER TABLE](./ddl-syntax/#alter-table) | DDL | 테이블 스키마 변경 (컬럼 추가/삭제/수정/이름 변경) |
| [TRUNCATE TABLE](./ddl-syntax/#truncate-table) | DDL | 테이블 데이터 전체 삭제 |
| [CREATE INDEX](./index-syntax/#create-index) | DDL | 조건부 생성과 테이블 타입별 인덱스 지원 |
| [DROP INDEX](./index-syntax/#drop-index) | DDL | 인덱스 삭제 |
| [CREATE ROLLUP](./rollup-syntax/#create-rollup) | DDL | TAG 테이블 롤업 정의 생성 |
| [DROP ROLLUP / ALTER ROLLUP](./rollup-syntax/#drop-rollup) | DDL | 롤업 삭제 및 제어 |
| [CREATE RETENTION](./retention-syntax/#create-retention) | DDL | 데이터 보존 정책 생성 |
| [CREATE VIEW / DROP VIEW](./view-syntax/) | DDL | 저장 뷰 생성 및 삭제 |
| [CREATE TABLESPACE](./ddl-syntax/#create-tablespace) | DDL | 테이블스페이스 생성 |
| [INSERT INTO](./dml-syntax/#insert-into) | DML | 단건 및 다건 데이터 삽입 |
| [INSERT SELECT](./dml-syntax/#insert-select) | DML | 조회 결과를 다른 테이블에 삽입 |
| [UPDATE](./dml-syntax/#update) | DML | TRANSACTION/LOOKUP/VOLATILE 행 수정과 조건이 제한된 TAG 데이터 보정 |
| [DELETE](./dml-syntax/#delete) | DML | 테이블 데이터 삭제 |
| [LOAD DATA INFILE](./load-data-infile-syntax/) | DML | CSV 파일에서 직접 데이터 입력 |
| [SELECT](./select-syntax/) | SELECT | 데이터 조회 (JOIN, GROUP BY, ORDER BY, LIMIT 포함) |
| [SAVEPOINT / ROLLBACK TO / RELEASE](../../../rdb-table-usage/transaction/#transaction-savepoints) | 트랜잭션 | Standard에서 저장점 생성, 부분 롤백, 해제 |
| [WITH / CTE](./cte-syntax/) | SELECT | Standard Edition의 일반 CTE와 재귀 CTE |
| [set operator](./set-operator-syntax/) | SELECT | `UNION`, `UNION ALL`, `INTERSECT`, `EXCEPT`로 결과 집합 결합 |
| [SELECT hint](./select-hint-syntax/) | SELECT | `/*+ ... */` 블록으로 지정하는 옵티마이저와 샘플링 힌트 |
| [Named Bind Parameter](./named-bind-parameter-syntax/) | SQL 공통 | `:name` 형식의 값 파라미터 |
| [CAST](../functions/functions-full/#cast) | SQL 표현식 | 값을 지정한 데이터 타입으로 명시적으로 변환 |
| [COPY FROM FILE](./copy-syntax/#copy-from) | DML | 파일을 테이블로 적재 |
| [VALIDATE](./validate/) | DML | 적재 전 데이터 검사 |
| [COPY TO FILE](./copy-syntax/) | DFE | COPY로 조회 결과 내보내기 |
| [SAVE DATA INTO](./save-data-into-syntax/) | SELECT | 조회 결과를 CSV 파일로 저장 |
| [BACKUP](./backup-restore-mount-syntax/#backup) | 운영 | 데이터베이스 또는 테이블 백업 |
| [RESTORE](./backup-restore-mount-syntax/#restore) | 운영 | 논리 데이터베이스 복원과 `machadmin -r`을 사용하는 오프라인 복원 |
| [MOUNT / UMOUNT DATABASE](./backup-restore-mount-syntax/#mount-database) | 운영 | 백업 데이터베이스 마운트/언마운트 |
| [CREATE USER / DROP USER / ALTER USER](./user-auth-syntax/#create-drop-alter-user) | 사용자 | 사용자 생성, 삭제, 비밀번호 변경 |
| [GRANT / REVOKE](./user-auth-syntax/#grant-revoke) | 사용자 | 권한 부여 및 회수 |
| [AUTH KEY 관리](./user-auth-syntax/#auth-key) | 사용자 | 공개키 기반 인증 키 등록/관리 |
| [ALTER SYSTEM](./system-session-alter-syntax/#alter-system) | 시스템 | 세션 제어, PVO Cache flush, 라이선스 설치 등 |
| [ALTER SESSION](./system-session-alter-syntax/#alter-session) | 세션 | 세션별 파라미터 설정 |
| [시계열 JOIN](./time-series-join-syntax/) | 분석 | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](./latest-on-syntax/) | 분석 | 그룹별 최신 관측 |
| [SAMPLE BY / FILL](./sample-fill-syntax/) | 분석 | 시간 버킷 집계와 결측 처리 |
| [SUBSAMPLE](./subsample-syntax/) | 분석 | 원본 관측 선택 |
| [SOURCE / PROVENANCE](./source-provenance-syntax/) | 분석 | 원본 ID, clock, 결과 근거 |
| [PIVOT](./pivot-syntax/) | 분석 | 행을 열로 변환하는 피벗 쿼리 |
| [ROWS 프레임](./window-function-over-syntax/#rows-bnf) | 분석 | 이동과 누적 집계, 프레임 경계의 전체 BNF |
| [WINDOW FUNCTION (OVER)](./window-function-over-syntax/) | 분석 | 윈도우 함수와 OVER 절 |
| [SERIES BY](./series-syntax/) | 분석 | 연속 조건 만족 레코드 그룹화 |
| [SEARCH / ESEARCH / REGEXP](./search-esearch-regexp-syntax/) | 검색 | 키워드 인덱스 기반 텍스트 검색 |
| [ROLLUP REBUILD](./rollup-rebuild-syntax/) | 운영 | 롤업 결과 재계산 |
| [DATABASE](./database-syntax/) | DDL/세션 | 논리 데이터베이스 생성, 선택, 삭제와 상태 확인 |
| [AUTO_INCREMENT](./auto-increment-syntax/) | DDL | 64비트 PRIMARY KEY 자동값 생성 |
| [EXEC procedure / SHOW ROLLUPGAP](./execute-procedure-syntax/) | 제어 | table flush, refresh와 ROLLUP 제어, 상태 확인 |

## BNF 표기 규칙

이 사전에서 사용하는 BNF(Backus-Naur Form) 표기는 다음 규칙을 따릅니다.

| 표기 | 의미 |
|------|------|
| `'keyword'` | SQL 예약어 (대소문자 무관) |
| `name` | 사용자 정의 이름 |
| `( A \| B )` | A 또는 B 중 하나 |
| `[ ... ]` | 선택적 요소 (생략 가능) |
| `( ... )*` | 0회 이상 반복 |
| `( ... )+` | 1회 이상 반복 |
| `( ... )?` | 0회 또는 1회 |


## AI 벡터 검색

{{< dbms_since "v9.0.0" >}}

- [VECTOR 타입](/kr/dbms/reference/sql/types/vector/)
- [벡터, 텍스트, Hybrid 검색](/kr/dbms/reference/sql/syntax/search-syntax/)
- [재귀 CTE](/dbms/reference/sql/syntax/cte-syntax/#재귀-cte)

## DFQ 파일 직접 조회

{{< dbms_since "v9.0.0" >}}

- [READ 및 SQL 입력과 READ_INFER](./read-syntax/)
- [포맷별 옵션과 실행 예제](/kr/dbms/dfq/formats/)

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/kr/dbms/reference/sql/syntax/copy-syntax/) · [DFE](/kr/dbms/dfe/)

## STREAM SQL

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 Standard Edition에서는 `STREAM_CREATE`로 INSERT … SELECT 작업을 등록하고 `STREAM_START`, `STREAM_STOP`, `STREAM_EXECUTE`, `STREAM_DROP`으로 제어했습니다. 애플리케이션으로 이전하기 전에 쿼리와 실행 주기를 기록하세요.

[8.5 STREAM SQL](../../../../dbms-8.5/advanced-features/create-delete/) · [8.5에서 이전하기](../../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
