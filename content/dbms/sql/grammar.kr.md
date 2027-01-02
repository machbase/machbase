---
type: dbms
toc: true
title: SQL 문법 다이어그램 읽기
weight: 5
description: 화살표를 따라 필요한 절을 고른 뒤 실행 가능한 예제와 대조하세요. 그림은 대표 경로이고 옵션 간 제약은 본문에 따릅니다.
---

## 한 문장 따라가기

예를 들어 파일을 넣기 전에 저장 가능 여부만 검사하려면 `VALIDATE`를 먼저 거칩니다.
실제 적재를 하려면 그 단어를 건너뛰고 `COPY`부터 시작합니다.

{{< sql_syntax name="copy-from-file" >}}

1. 시작점에서 오른쪽으로 갑니다. 끝에서 다음 줄로 이어지는 선은 같은 문장의 연속입니다.
2. 둥근 녹색 상자는 SQL에 직접 적는 단어와 기호입니다. 각진 상자는 테이블 이름, 값, 다른 절을 넣는 자리입니다. 파란 상자는 관련 문서로 연결됩니다.
3. 갈림길에서는 한 경로를 고릅니다. 아무 상자도 지나지 않는 우회로가 있으면 생략할 수 있습니다.
4. 뒤로 가는 선은 쉼표 뒤에 같은 종류의 항목을 더 붙일 수 있다는 뜻입니다.
5. **텍스트 문법 보기**에서 원래 순서를 글자로 확인합니다. 대괄호는 생략, 중괄호는 반복, 세로줄은 대안입니다.
   따옴표로 표시한 문법 기호는 실제 토큰입니다. SQL 문자열에는 작은따옴표를 사용합니다.

예를 들어 `BY NAME`을 선택했다면 명시적인 대상 열 목록은 생략하세요.
[열 순서와 이름 매핑](/kr/dbms/sql/syntax/validate/#mapping)에서 같은 파일을 서로 다른 방식으로 검사할 수 있습니다.

## 구문별로 이동

### 조회

[SELECT](/kr/dbms/sql/syntax/select-syntax/#rail-select) · [CASE](/kr/dbms/sql/syntax/select-syntax/#rail-case) · [EXPLAIN](/kr/dbms/operations/tuning/performance-query-tuning/#rail-explain) · [LIMIT](/kr/dbms/sql/syntax/select-syntax/#rail-limit) · [OFFSET / FETCH](/kr/dbms/sql/syntax/select-syntax/#rail-offset) · [WITH / WITH RECURSIVE](/kr/dbms/sql/syntax/cte-syntax/#rail-with) · [CTE 정의](/kr/dbms/sql/syntax/cte-syntax/#rail-cte) · [UNION ALL](/kr/dbms/sql/syntax/set-operator-syntax/#rail-union-all) · [PIVOT](/kr/dbms/sql/syntax/pivot-syntax/#rail-pivot) · [SERIES BY](/kr/dbms/sql/syntax/series-syntax/#rail-series)

### 테이블과 인덱스

[CREATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#rail-create-table) · [ALTER TABLE · ADD COLUMN](/kr/dbms/sql/syntax/ddl-syntax/#rail-alter-add) · [ALTER TABLE · DROP COLUMN](/kr/dbms/sql/syntax/ddl-syntax/#rail-alter-drop) · [ALTER TABLE · RENAME](/kr/dbms/sql/syntax/ddl-syntax/#rail-rename) · [DROP TABLE](/kr/dbms/sql/syntax/ddl-syntax/#rail-drop-table) · [TRUNCATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#rail-truncate) · [CREATE VIEW](/kr/dbms/sql/syntax/view-syntax/#rail-view) · [CREATE INDEX](/kr/dbms/sql/syntax/index-syntax/#rail-create-index) · [DROP INDEX](/kr/dbms/sql/syntax/index-syntax/#rail-drop-index)

### 입력과 변경

[INSERT INTO … VALUES](/kr/dbms/sql/syntax/dml-syntax/#rail-insert) · [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#rail-insert-select) · [UPDATE](/kr/dbms/sql/syntax/dml-syntax/#rail-update) · [DELETE](/kr/dbms/sql/syntax/dml-syntax/#rail-delete) · [READ](/kr/dbms/sql/syntax/read-syntax/#rail-read) · [LOAD DATA INFILE](/kr/dbms/sql/syntax/load-data-infile-syntax/#rail-load) · [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#rail-copy-from-file) · [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/#rail-copy-to-file) · [VALIDATE COPY](/kr/dbms/sql/syntax/validate/#rail-validate-copy) · [VALIDATE INSERT](/kr/dbms/sql/syntax/validate/#rail-validate-select)

### 시간축과 조인

[TIMESTAMP · 시간축](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-timestamp) · [ASOF JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-asof) · [LT JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-lt) · [NEAREST JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-nearest) · [WINDOW JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-window) · [HORIZON JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-horizon) · [SPLICE JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-splice) · [INTERPOLATE JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-interpolate) · [TIE · 동률 처리](/kr/dbms/sql/syntax/time-series-join-syntax/#rail-tie) · [LATEST ON](/kr/dbms/sql/syntax/latest-on-syntax/#rail-latest)

### 분석과 검색

[SAMPLE BY](/kr/dbms/sql/syntax/sample-fill-syntax/#rail-sample) · [SUBSAMPLE](/kr/dbms/sql/syntax/subsample-syntax/#rail-subsample) · [OVER](/kr/dbms/sql/syntax/window-function-over-syntax/#rail-over) · [ROWS BETWEEN](/kr/dbms/sql/syntax/window-function-over-syntax/#rail-rows) · [WITH SOURCE](/kr/dbms/sql/syntax/source-provenance-syntax/#rail-source) · [WITH PROVENANCE](/kr/dbms/sql/syntax/source-provenance-syntax/#rail-provenance) · [검색 함수](/kr/dbms/sql/syntax/search-syntax/#rail-search) · [INDEX](/kr/dbms/sql/syntax/select-hint-syntax/#rail-hint-index) · [SAMPLING](/kr/dbms/sql/syntax/select-hint-syntax/#rail-hint-sampling)

### 관리와 권한

**STAGE** · [CREATE](/kr/dbms/sql/syntax/stage-syntax/#rail-create-stage) · [SHOW](/kr/dbms/sql/syntax/stage-syntax/#rail-show-stages) · [DESC](/kr/dbms/sql/syntax/stage-syntax/#rail-desc-stage) · [SELECT](/kr/dbms/sql/syntax/stage-syntax/#directory-select) · [GRANT](/kr/dbms/sql/syntax/stage-syntax/#rail-grant-stage) · [REVOKE](/kr/dbms/sql/syntax/stage-syntax/#rail-revoke-stage) · [ALTER](/kr/dbms/sql/syntax/stage-syntax/#rail-alter-stage) · [DROP](/kr/dbms/sql/syntax/stage-syntax/#rail-drop-stage)

[트랜잭션 제어](/kr/dbms/tables/transaction/transaction/#rail-transaction) · [ALTER SESSION SET](/kr/dbms/sql/syntax/system-session-alter-syntax/#rail-session) · [ALTER SYSTEM SET](/kr/dbms/sql/syntax/system-session-alter-syntax/#rail-system) · [EXEC](/kr/dbms/sql/syntax/execute-procedure-syntax/#rail-execute) · [CREATE USER](/kr/dbms/sql/syntax/user-auth-syntax/#rail-create-user) · [GRANT](/kr/dbms/sql/syntax/user-auth-syntax/#rail-grant) · [REVOKE](/kr/dbms/sql/syntax/user-auth-syntax/#rail-revoke) · [CREATE DATABASE](/kr/dbms/sql/syntax/database-syntax/#rail-database) · [BACKUP DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup) · [BACKUP DATABASE AFTER](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-incremental) · [MOUNT DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-mount) · [UMOUNT DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-umount) · [RESTORE DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-restore) · [CREATE ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/#rail-rollup) · [CREATE ROLLUP · 사용자 정의](/kr/dbms/sql/syntax/rollup-syntax/#rail-custom-rollup) · [CREATE RETENTION](/kr/dbms/sql/syntax/retention-syntax/#rail-retention) · [TIMESTAMP WITHOUT TIME ZONE](/kr/dbms/sql/types/local-timestamp/#rail-local-time)

## 그림에 없는 조건

지원 버전, 에디션, 권한과 실제 열 타입을 확인하세요. 예를 들어 `WITH RECURSIVE`에서 초기항과 재귀항에 사용할 수 있는 테이블 유형은
[재귀 CTE](/kr/dbms/sql/syntax/cte-syntax/)에 설명되어 있습니다. `EXPLAIN FULL`은 문장을 실제로 실행하므로 단순 구문 확인에 사용하지 마세요.

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)
