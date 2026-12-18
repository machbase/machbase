---
type: dbms-v2
toc: true
title: 증상과 오류 번호로 찾기
weight: 1
description: 정상 동작과 장애를 구별할 첫 확인 방법을 제시합니다. 중요한 입력을 다시 실행하기 전에 현재 상태를 먼저 기록하세요.
---

## 접속과 조회

| 보이는 현상 | 첫 번째 확인 | 다음 단계 |
|---|---|---|
| 서버에 접속할 수 없음 | 기동 상태와 주소, 포트, 계정의 대상 DB | [연결과 인증](/kr/dbms-v2/troubleshooting/server-connection/) |
| SYS로도 SELECT 불가, 오류 3038 | trace에서 `DBS storage`와 `SELECT=blocked` 확인 | [Express 진단 및 재점검](/kr/dbms-v2/troubleshooting/express-3038/) |
| DBS 사용량이 80 GiB보다 작아 보임 | `V$STORAGE` 네 항목과 전체 논리 크기의 차이 | [용량 계산 기준](/kr/dbms-v2/operations/license/) |
| 행을 삭제했는데 디스크 사용량이 그대로임 | 행 수, 내부 재사용 공간, 파일 크기 구분 | [메모리와 디스크 예산](/kr/dbms-v2/architecture/resources/) |
| 명령을 묶어서 보내면 2850 | 한 실행 요청 안의 SQL 문장 수 | [한 요청 한 문장](/kr/dbms-v2/sql/syntax/#one-statement) |

## 입력·적재와 트랜잭션

| 보이는 현상 | 첫 번째 확인 | 다음 단계 |
|---|---|---|
| INSERT 직후 최근 행이 보이지 않음 | 서버 시각과 측정 시각, 바인드 범위, 트랜잭션 경계 | [조회 가시성](/kr/dbms-v2/architecture/visibility/) |
| CSV 5건을 읽었지만 적재가 2건뿐임 | 읽기 거부와 대상 거부를 따로 확인 | [적재 재처리](/kr/dbms-v2/ingestion/validate-load/) |
| 거부된 행을 파일에서 찾을 수 없음 | `SOURCE`와 `START_LINE` 확인 | [파일 오류 위치](/kr/dbms-v2/files/read/troubleshooting/#load-errors) |
| 같은 오류 뷰가 비어 있거나 이전 값이 나옴 | 같은 물리 연결인지, 검증이나 IGNORE를 실행했는지 확인 | [세션별 진단](/kr/dbms-v2/files/read/clients/#validate-client) |
| CSV 빈칸과 NULL 집계가 다름 | NULL 옵션, 대상 테이블 형식, 빈 문자열 리터럴 | [빈 값 비교](/kr/dbms-v2/ingestion/quality/) |
| ROLLBACK 후에도 행이 남음 | 앞서 DDL이 실행됐는지 확인 | [선행 커밋](/kr/dbms-v2/tables/transaction/transaction/#ddl90) |

## 분석 결과

| 보이는 현상 | 첫 번째 확인 | 다음 단계 |
|---|---|---|
| 시각이 9시간 차이 남 | UTC, 세션 시간대와 입력 오프셋 | [지역 시각 변환](/kr/dbms-v2/query/time-zones/) |
| ERR-02391 | 같은 키와 시각의 후보 수 | [동률 선택 기준](/kr/dbms-v2/troubleshooting/tie-conflict/) |
| ERR-02392 | 초기항과 재귀항에 포함한 실제 테이블 | [재귀 CTE 입력 제약](/kr/dbms-v2/reference/error-codes/#recursive-input) |
| 같은 건물의 전력량이 두 배로 계산됨 | 두 설비가 같은 계량기를 공유하는지 확인 | [IN과 JOIN의 차이](/kr/dbms-v2/cookbook/building/) |
| 쿼리의 메모리 한도 초과 | 필터, 정렬 또는 조인의 입력 행 수와 동시 실행 수 | [쿼리 진단](/kr/dbms-v2/troubleshooting/performance/) |
| 인덱스가 있는데 전체 범위를 읽음 | 실제 시간 및 키 조건, 실행 계획 | [인덱스 확인](/kr/dbms-v2/operations/tuning/index-tuning/) |
| ROLLUP 결과가 늦게 보임 | 집계 대상·갱신 주기·미처리 구간 | [ROLLUP 문제](/kr/dbms-v2/troubleshooting/rollup/) |

## 복구와 분산 운영

| 보이는 현상 | 첫 번째 확인 | 다음 단계 |
|---|---|---|
| 복원 후 기존 테이블을 찾지 못함 | 복원 종료 코드와 대상 홈, DB 이름 | [복원 결과 확인](/kr/dbms-v2/cookbook/check-restore/) |
| TAG 증분 백업에서 1654 | 직전 이미지가 시간 범위를 제한한 백업인지 확인 | [증분 체인](/kr/dbms-v2/operations/admin/backup-restore-mount/#backup-practice) |
| Cluster에서 일부 노드만 응답하지 않음 | 노드 종류와 연결·복제 상태 | [Cluster 대응](/kr/dbms-v2/troubleshooting/cluster/) |

목록에 없는 오류는 [오류 번호 검색](/kr/dbms-v2/reference/error-codes/)과 [기술지원에 전달할 정보](/kr/dbms-v2/troubleshooting/troubleshooting/)를 확인합니다.
