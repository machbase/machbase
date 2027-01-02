---
type: dbms
title: SQL 문법 찾기
weight: 10
toc: true
description: 입력한 SQL의 실행 단위와 문법을 확인하고, 데이터 타입과 테이블별 제약을 대조합니다.
aliases:
  - /dbms/reference/sql/syntax/
  - /dbms-9.0/reference/sql/syntax/
---

{{< dbms_since >}}

**SQL 문법**은 한 문장을 구성하는 키워드와 인자를 어떤 순서로 쓸 수 있는지 정합니다. 구문도에서는 갈림길에서
가능한 경로를 고르고, 우회할 수 있는 부분은 필요할 때만 적습니다. 문장이 문법에 맞아도 테이블 유형이나 실행 계정의
권한에 따라 작업이 거부될 수 있습니다.

## 어떤 문장이 필요한가요?

| 작업 | 자주 쓰는 구문 |
|---|---|
| 개체 생성·변경 | [CREATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#rail-create-table) · [INDEX](/kr/dbms/sql/syntax/index-syntax/) · [VIEW](/kr/dbms/sql/syntax/view-syntax/) |
| 파일 위치 공유 | [STAGE](/kr/dbms/sql/syntax/stage-syntax/) · [READ](/kr/dbms/sql/syntax/read-syntax/) · [COPY](/kr/dbms/sql/syntax/copy-syntax/) |
| 입력·수정·삭제 | [DML](/kr/dbms/sql/syntax/dml-syntax/) · [VALIDATE](/kr/dbms/sql/syntax/validate/) · [COPY](/kr/dbms/sql/syntax/copy-syntax/) |
| 조회·집계 | [SELECT](/kr/dbms/sql/syntax/select-syntax/) · [WITH](/kr/dbms/sql/syntax/cte-syntax/) · [OVER](/kr/dbms/sql/syntax/window-function-over-syntax/) |
| 시계열 처리 | [JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/) · [SAMPLE BY](/kr/dbms/sql/syntax/sample-fill-syntax/) · [LATEST ON](/kr/dbms/sql/syntax/latest-on-syntax/) |
| 데이터베이스 관리 | [백업과 복원](/kr/dbms/sql/syntax/backup-restore-mount-syntax/) · [세션과 시스템 설정](/kr/dbms/sql/syntax/system-session-alter-syntax/) |

[문법 그림 찾아보기](/kr/dbms/sql/grammar/) · [데이터 타입](/kr/dbms/sql/types/) · [함수 사전](/kr/dbms/sql/functions/)

## SQL 요청 단위 {#one-statement}

{{< dbms_version_status "changed" "v9.0.0" >}}

직접 실행과 준비문 모두 요청 한 번에 한 문장씩 전송합니다. 두 번째 문장이 있으면 첫 문장도 실행하지 않고 `ERR-02850` (`42601`)을
반환합니다. 문자열과 주석 안의 세미콜론과 빈 구분자는 문장으로 세지 않습니다.

[문자열 리터럴](/kr/dbms/sql/syntax/string-literals/) · [INTERVAL](/kr/dbms/sql/syntax/interval/) · [버전별
변경](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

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
| [CREATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#create-table) | DDL | 로그/TAG/LOOKUP/VOLATILE/TRANSACTION 테이블 생성 |
| [STAGE](/kr/dbms/sql/syntax/stage-syntax/) | DDL · 권한 | 위치 공유, 파일과 디렉터리 관리 |
| [DROP TABLE](/kr/dbms/sql/syntax/ddl-syntax/#drop-table) | DDL | 테이블 삭제 |
| [ALTER TABLE](/kr/dbms/sql/syntax/ddl-syntax/#alter-table) | DDL | 테이블 스키마 변경 (컬럼 추가/삭제/수정/이름 변경) |
| [TRUNCATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#truncate-table) | DDL | 테이블 데이터 전체 삭제 |
| [CREATE INDEX](/kr/dbms/sql/syntax/index-syntax/#create-index) | DDL | 조건부 생성과 테이블 타입별 인덱스 지원 |
| [DROP INDEX](/kr/dbms/sql/syntax/index-syntax/#drop-index) | DDL | 인덱스 삭제 |
| [CREATE ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/#create-rollup) | DDL | TAG 테이블 롤업 정의 생성 |
| [DROP ROLLUP / ALTER ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/#drop-rollup) | DDL | 롤업 삭제 및 제어 |
| [CREATE RETENTION](/kr/dbms/sql/syntax/retention-syntax/#create-retention) | DDL | 데이터 보존 정책 생성 |
| [CREATE VIEW / DROP VIEW](/kr/dbms/sql/syntax/view-syntax/) | DDL | 저장 뷰 생성 및 삭제 |
| [CREATE TABLESPACE](/kr/dbms/sql/syntax/ddl-syntax/#create-tablespace) | DDL | 테이블스페이스 생성 |
| [INSERT INTO](/kr/dbms/sql/syntax/dml-syntax/#insert-into) | DML | 단건 및 다건 데이터 삽입 |
| [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select) | DML | 조회 결과를 다른 테이블에 삽입 |
| [UPDATE](/kr/dbms/sql/syntax/dml-syntax/#update) | DML | TRANSACTION/LOOKUP/VOLATILE 행 수정과 조건이 제한된 TAG 데이터 보정 |
| [DELETE](/kr/dbms/sql/syntax/dml-syntax/#delete) | DML | 테이블 데이터 삭제 |
| [LOAD DATA INFILE](/kr/dbms/sql/syntax/load-data-infile-syntax/) | DML | CSV 파일에서 직접 데이터 입력 |
| [SELECT](/kr/dbms/sql/syntax/select-syntax/) | SELECT | 데이터 조회 (JOIN, GROUP BY, ORDER BY, LIMIT 포함) |
| [SAVEPOINT / ROLLBACK TO / RELEASE](/kr/dbms/tables/transaction/transaction/#transaction-savepoints) | 트랜잭션 | Standard에서 저장점 생성, 부분 롤백, 해제 |
| [WITH / CTE](/kr/dbms/sql/syntax/cte-syntax/) | SELECT | Standard Edition의 일반 CTE와 재귀 CTE |
| [set operator](/kr/dbms/sql/syntax/set-operator-syntax/) | SELECT | `UNION`, `UNION ALL`, `INTERSECT`, `EXCEPT`로 결과 집합 결합 |
| [SELECT hint](/kr/dbms/sql/syntax/select-hint-syntax/) | SELECT | `/*+ ... */` 블록으로 지정하는 옵티마이저와 샘플링 힌트 |
| [Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/) | SQL 공통 | `:name` 형식의 값 파라미터 |
| [CAST](/kr/dbms/sql/functions/functions-full/#cast) | SQL 표현식 | 값을 지정한 데이터 타입으로 명시적으로 변환 |
| [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) | DML | 파일을 테이블로 적재 |
| [VALIDATE](/kr/dbms/sql/syntax/validate/) | DML | 적재 전 데이터 검사 |
| [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/) | DFE | COPY로 조회 결과 내보내기 |
| [SAVE DATA INTO](/kr/dbms/sql/syntax/save-data-into-syntax/) | SELECT | 조회 결과를 CSV 파일로 저장 |
| [BACKUP](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#backup) | 운영 | 데이터베이스 또는 테이블 백업 |
| [RESTORE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore) | 운영 | 논리 데이터베이스 복원과 `machadmin -r`을 사용하는 오프라인 복원 |
| [MOUNT / UMOUNT DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database) | 운영 | 백업 데이터베이스 마운트/언마운트 |
| [CREATE USER / DROP USER / ALTER USER](/kr/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user) | 사용자 | 사용자 생성, 삭제, 비밀번호 변경 |
| [GRANT / REVOKE](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke) | 사용자 | 권한 부여 및 회수 |
| [AUTH KEY 관리](/kr/dbms/sql/syntax/user-auth-syntax/#auth-key) | 사용자 | 공개키 기반 인증 키 등록/관리 |
| [ALTER SYSTEM](/kr/dbms/sql/syntax/system-session-alter-syntax/#alter-system) | 시스템 | 세션 제어, PVO Cache flush, 라이선스 설치 등 |
| [ALTER SESSION](/kr/dbms/sql/syntax/system-session-alter-syntax/#alter-session) | 세션 | 세션별 파라미터 설정 |
| [시계열 JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/) | 분석 | ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE |
| [LATEST ON](/kr/dbms/sql/syntax/latest-on-syntax/) | 분석 | 그룹별 최신 관측 |
| [SAMPLE BY / FILL](/kr/dbms/sql/syntax/sample-fill-syntax/) | 분석 | 시간 버킷 집계와 결측 처리 |
| [SUBSAMPLE](/kr/dbms/sql/syntax/subsample-syntax/) | 분석 | 원본 관측 선택 |
| [SOURCE / PROVENANCE](/kr/dbms/sql/syntax/source-provenance-syntax/) | 분석 | 원본 ID, clock, 결과 근거 |
| [PIVOT](/kr/dbms/sql/syntax/pivot-syntax/) | 분석 | 행을 열로 변환하는 피벗 쿼리 |
| [ROWS 프레임](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) | 분석 | 이동과 누적 집계, 프레임 경계의 전체 BNF |
| [WINDOW FUNCTION (OVER)](/kr/dbms/sql/syntax/window-function-over-syntax/) | 분석 | 윈도 함수와 OVER 절 |
| [SERIES BY](/kr/dbms/sql/syntax/series-syntax/) | 분석 | 연속 조건 만족 레코드 그룹화 |
| [SEARCH / ESEARCH / REGEXP](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/) | 검색 | 키워드 인덱스 기반 텍스트 검색 |
| [ROLLUP REBUILD](/kr/dbms/sql/syntax/rollup-rebuild-syntax/) | 운영 | 롤업 결과 재계산 |
| [DATABASE](/kr/dbms/sql/syntax/database-syntax/) | DDL/세션 | 논리 데이터베이스 생성, 선택, 삭제와 상태 확인 |
| [AUTO_INCREMENT](/kr/dbms/sql/syntax/auto-increment-syntax/) | DDL | 64비트 PRIMARY KEY 자동값 생성 |
| [EXEC procedure / SHOW ROLLUPGAP](/kr/dbms/sql/syntax/execute-procedure-syntax/) | 제어 | table flush, refresh와 ROLLUP 제어, 상태 확인 |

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

- [VECTOR 타입](/kr/dbms/sql/types/vector/)
- [벡터, 텍스트, Hybrid 검색](/kr/dbms/sql/syntax/search-syntax/)
- [재귀 CTE](/kr/dbms/sql/syntax/cte-syntax/#재귀-cte)

## 파일 공유와 관리 · STAGE {#stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[STAGE 명령과 구문도](/kr/dbms/sql/syntax/stage-syntax/) · [공유받은 파일 열기](/kr/dbms/stage/#shared) · [목록과 다중 파일](/kr/dbms/stage/listing/) · [ALTER STAGE … FILE / DIRECTORY](/kr/dbms/sql/syntax/stage-syntax/#file-actions)

## DFQ 파일 직접 조회

{{< dbms_since "v9.0.0" >}}

- [READ 및 SQL 입력과 READ_INFER](/kr/dbms/sql/syntax/read-syntax/)
- [포맷별 옵션과 실행 예제](/kr/dbms/files/read/formats/)

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

[COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/) · [DFE](/kr/dbms/files/export/)

## STREAM SQL

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 Standard Edition에서는 `STREAM_CREATE`로 INSERT … SELECT 작업을 등록하고 `STREAM_START`, `STREAM_STOP`, `STREAM_EXECUTE`, `STREAM_DROP`으로 제어했습니다. 애플리케이션으로 이전하기 전에 쿼리와 실행 주기를 기록하세요.

[STREAM SQL](/kr/dbms-8.5/advanced-features/create-delete/) · [8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)
