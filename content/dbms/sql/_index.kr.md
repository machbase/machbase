---
type: dbms
title: SQL 레퍼런스
weight: 120
toc: true
description: 문법이 필요하면 키워드로, 계산 방법이 필요하면 함수로 찾습니다. 사용 중인 테이블의 지원 범위도 함께 확인하세요.
aliases:
  - /neo/sql/
  - /dbms/reference/sql/
  - /dbms-9.0/reference/sql/
---

**SQL**(Structured Query Language)은 데이터베이스에 저장할 구조를 정의하고, 데이터를 입력하거나
조회하며, 사용자의 접근 권한을 관리하는 언어입니다. 예를 들어 센서의 시간당 평균을 구하려면 대상 테이블과 시간 범위,
집계 방법을 SQL로 지정합니다. 서버는 그 결과를 얻기 위한 실행 계획을 세웁니다.

| 목적 | 분류 | 대표 명령 |
|---|---|---|
| 테이블과 인덱스 정의 | 데이터 정의(DDL) | `CREATE`, `ALTER`, `DROP` |
| 행 입력·변경·삭제 | 데이터 조작(DML) | `INSERT`, `UPDATE`, `DELETE` |
| 행 선택과 집계 | 조회 | `SELECT` |
| 접근 허용과 회수 | 권한 제어(DCL) | `GRANT`, `REVOKE` |
| 변경 확정과 취소 | 트랜잭션 제어(TCL) | `COMMIT`, `ROLLBACK` |

테이블 유형에 따라 수정할 수 있는 행과 트랜잭션 적용 범위가 다릅니다. 시간 간격별 통계에는 `SAMPLE BY`,
센서별 최신 관측에는 `LATEST ON`을 사용합니다.

{{< dbms_since >}} 기본 SQL과 버전별 확장 문법을 함께 다룹니다. 문장을 실행하기 전에 해당 절에 표시된 지원 버전을 확인하세요.

Neo 웹 화면에서 SQL을 실행하고 조회 결과를 차트나 CSV로 확인하려면 [Neo SQL 에디터](/kr/neo/getting-started/sql-editor/)를 참고하세요.

독립 DBMS에서는 [machsql 연결](/kr/dbms/getting-started/quick-start/#connect) 후
[펌프 진동 SQL](/kr/dbms/getting-started/pump/)로 원본과 집계를 비교할 수 있습니다.
Neo의 [TQL 처리](/kr/neo/processing/)와 [JSH 모듈](/kr/neo/jsh/modules/)은 플랫폼 활용 가이드에서 설명합니다.

분봉에는 ROW_NUMBER, 정차 시간에는 LEAD, 계량기 초기화 탐지에는 LAG를 사용합니다. 분야별 쿼리를 먼저 읽고 필요한 구문을 찾아보세요.

{{< sector-links "analyze" >}}

## 바로 찾기

{{< dbms-cards >}}
sql/grammar|SQL 문법 다이어그램|생략 가능한 절, 선택지, 쉼표로 반복하는 항목을 선으로 따라가기
sql/syntax|SQL 구문|테이블 생성부터 조회, 변경, 백업까지
sql/functions|함수 사전|함수명이나 계산 목적 검색, 입력값·결과 비교
sql/types|데이터 타입|값 범위, 정밀도, NULL 의미, 테이블별 사용 가능 여부
reference/error-codes|오류 번호|오류 메시지와 확인 순서
reference/sqlstate|SQLSTATE|드라이버에서 받은 5자리 상태 코드 대조
{{< /dbms-cards >}}

## 작업별로 선택

| 해야 할 일 | 시작할 구문 | 함께 확인할 내용 |
|---|---|---|
| 새 테이블 설계 | [CREATE TABLE](/kr/dbms/sql/syntax/ddl-syntax/#rail-create-table) | [테이블 선택](/kr/dbms/tables/) · [데이터 타입](/kr/dbms/sql/types/) |
| 위치를 이름으로 공유 | [STAGE](/kr/dbms/sql/syntax/stage-syntax/) | [공유 권한](/kr/dbms/stage/privileges/) |
| 파일 검사와 적재 | [VALIDATE](/kr/dbms/sql/syntax/validate/) · [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) | [거부된 행](/kr/dbms/files/read/troubleshooting/#load-errors) |
| 센서 간격 맞추기 | [시계열 JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/) | [일곱 방식 비교](/kr/dbms/query/joins/) |
| 계층 탐색 | [WITH RECURSIVE](/kr/dbms/sql/syntax/cte-syntax/) | [건물별 사용량](/kr/dbms/cookbook/building/) |
| 분석 결과 저장 | [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-to) | [파일 형식](/kr/dbms/files/export/formats/) |
| 이름·시간 구간 검색 | [SELECT](/kr/dbms/sql/syntax/select-syntax/) | [힌트](/kr/dbms/sql/syntax/select-hint-syntax/) · [상대 시간](/kr/dbms/sql/relative-time/) · [ROWID](/kr/dbms/sql/rowid/) |
| 읽기 권한 부여 | [GRANT](/kr/dbms/sql/syntax/user-auth-syntax/) | [접근 제어](/kr/dbms/operations/security/) |
| 변경 확정과 취소 | [트랜잭션](/kr/dbms/tables/transaction/transaction/) | [DDL 실행 시 선행 커밋](/kr/dbms/tables/transaction/transaction/#ddl90) |

## SQL을 실행하기 전에

PUT·GET은 [machsql 내장 명령](/kr/dbms/reference/command-line-tools/machsql/#put)입니다. 앱에서는 전용 API를 호출합니다. [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)

- **요청 단위** {{< dbms_version_status "changed" "v9.0.0" >}} SDK의 한 실행 요청에 SQL 한 문장을 보냅니다. 스크립트는 도구가 문장 단위로 읽게 하세요.
- **결합** 결과 집합을 이어 붙일 때는 [UNION ALL](/kr/dbms/sql/syntax/set-operator-syntax/)을 사용합니다. 재귀 정의 내부에서는 `UNION`도 사용합니다.
- **연속 수집** [Append](/kr/dbms/connect/data-input-load-export/)는 SDK 입력 API입니다. 개별 행 입력은 [INSERT](/kr/dbms/sql/syntax/dml-syntax/)에서 확인하세요.
- **텍스트 검색** LOG의 [SEARCH·ESEARCH·REGEXP](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/)와 TRANSACTION의 [벡터·키워드 검색](/kr/dbms/sql/syntax/search-syntax/)은 대상과 인덱스가 다릅니다.
- **TAG** BASETIME과 METADATA, [SERIES BY](/kr/dbms/sql/syntax/series-syntax/), [ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/)을 먼저 확인합니다.
