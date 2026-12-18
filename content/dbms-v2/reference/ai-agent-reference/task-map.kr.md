---
type: dbms-v2
title: 업무별 답변 경로
weight: 30
toc: true
original: /kr/dbms/reference/ai-agent-reference/task-map/
description: 사용자가 원하는 최종 결과로부터 필요한 테이블과 조회 방식을 선택합니다.
---

“여러 설비의 센서를 합산”이라는 요청에는 공유 계량기 한 대를 한 번만 셀지, 설비별로 반복 표시할지 확인이 필요합니다. 합계와 상세 보고서의 집계 단위를 나눠 설명하세요.

[공유 센서의 IN과 JOIN 비교](/kr/dbms-v2/cookbook/building/)

{{< dbms_since >}}

사용자 작업별로 확인할 정본과 완료 조건을 연결합니다.

| 작업 | 확인 순서 | 완료 확인 |
|------|-----------|-----------|
| 처음 설치 | [설치](/kr/dbms-v2/operations/install/) → [시작하기](/kr/dbms-v2/getting-started/) | 서버 상태, 연결, 샘플 조회 |
| 테이블 선택 | [선택 기준](/kr/dbms-v2/schema-design/) → 해당 테이블 장 | Edition, DML, 축, 보존 요구 충족 |
| 대량 입력 | [연동 공통 개념](/kr/dbms-v2/connect/concepts-common/) → SDK 페이지 | 성공/실패 건수와 flush 확인 |
| SQL 작성 | [SQL 레퍼런스](/kr/dbms-v2/sql/) → [지원 범위](/kr/dbms-v2/reference/support-scope-constraints/) | 실제 schema와 결과 확인 |
| SDK 선택 | [연동 방식 선택](/kr/dbms-v2/connect/selection-integration-method/) → [SDK 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/) | 서버 및 SDK 버전과 API 일치 |
| 성능 진단 | [성능 접근법](/kr/dbms-v2/operations/tuning/performance-approach/) → 증상별 튜닝 | 기준값과 변경 후 측정 비교 |
| 장애 진단 | [문제 해결](/kr/dbms-v2/troubleshooting/) → [오류 코드](/kr/dbms-v2/reference/error-codes/) | 원인, 조치, 재발 방지 기록 |
| 백업과 복구 | [백업과 복구](/kr/dbms-v2/operations/admin/backup-restore-mount/) | 복원 또는 MOUNT 조회 검증 |
| COPY로 조회 결과 내보내기 | [DFE](/kr/dbms-v2/files/export/) → [COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/) | 저장 행 수와 재조회 결과 확인 |

작업에 쓰기, 삭제, 재시작이 포함되면 대상과 영향 범위를 확정한 뒤 실행 절차를 선택합니다.

## 9.0 문장과 결과 타입 확인

{{< dbms_since "v9.0.0" >}}

- [타입 추론](/kr/dbms-v2/connect/concepts-common/#param90) — 실행할 때마다 결과 설명 확인
- [DDL 오류](/kr/dbms-v2/tables/transaction/transaction/#ddl-outcome) — 재시도 전에 실제 커밋 확인
- [SQLSTATE](/kr/dbms-v2/reference/sqlstate/) — 오류 번호 및 세부 분류 확인
