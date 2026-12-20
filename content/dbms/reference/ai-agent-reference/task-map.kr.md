---
type: dbms
title: 업무별 답변 경로
weight: 30
toc: true
description: 사용자가 원하는 최종 결과로부터 필요한 테이블과 조회 방식을 선택합니다.
nextstep: reference/ai-agent-reference/support-matrix
aliases:
  - /dbms-9.0/reference/ai-agent-reference/task-map/
---

{{< dbms_since >}}

“여러 설비의 센서값을 합산해 주세요”라고 할 때 같은 계량기를 공유하는 두 설비가 있다면
**건물 전체의 사용량**과 **설비별 사용량 보고서**를 구분해야 합니다.

[공유 계량기 예제](/kr/dbms/cookbook/building/)에서 설비 5와 7은
계량기 `M5`를 공유합니다. 해당 날짜에 이 계량기가 보낸 두 값은 2와 9입니다.

| 필요한 답 | 집계 단위와 확인할 결과 |
|---|---|
| 건물 4가 사용한 양은 얼마인가요? | 계량기를 한 번만 집계합니다. `IN`으로 대상 계량기 집합에 속하는 측정 2건을 읽으면 합계는 11입니다. |
| 설비별 보고서에도 값을 포함하나요? | 설비별 연결 관계를 유지하면 두 설비에 각각 11을 표시할 수 있습니다. 두 결과를 합치면 같은 원본을 두 번 세어 22가 됩니다. |
| 측정이 없는 계량기도 표시하나요? | 계량기 목록에서 시작하는 `LEFT JOIN`과 기간 조건의 위치를 확인합니다. 측정 건수에는 실제 측정 열을 사용합니다. |

## 작업별 확인 순서

아래 표에서 만들고 싶은 결과를 고르세요. 가운데 열의 첫 문서에서 방법을 찾은 뒤,
마지막 열의 질문에 답할 수 있는지 확인합니다.

| 작업 | 확인 순서 | 완료를 판단할 질문 |
|---|---|---|
| 처음 설치 | [설치](/kr/dbms/operations/install/) → [시작하기](/kr/dbms/getting-started/) | 계획한 주소·포트로 접속해 에디션과 표본 한 건을 읽었나요? |
| 테이블 선택 | [선택 기준](/kr/dbms/schema-design/) → [테이블별 동작](/kr/dbms/tables/) | 측정 시각, 수정할 값, 조회 기준과 보존 조건을 해당 에디션에서 충족하나요? |
| 대량 입력 | [연동 방식](/kr/dbms/connect/concepts-common/) → [입력과 반출](/kr/dbms/connect/data-input-load-export/) | 배치 종료 응답과 성공·실패 건수를 원본 및 실제 저장 행과 대조했나요? |
| SQL 작성 | [SQL 문법](/kr/dbms/sql/) → [지원 범위](/kr/dbms/reference/support-scope-constraints/) | 한 행의 의미와 표본 결과, 동률·NULL 처리가 요청과 맞나요? |
| SDK 선택 | [연동 방식 선택](/kr/dbms/connect/selection-integration-method/) → [SDK 지원 범위](/kr/dbms/connect/sdk-support-scope/) | 실제 사용하는 드라이버에서 필요한 바인딩·수신·진단 기능을 확인했나요? |
| 성능 진단 | [기준 측정](/kr/dbms/operations/tuning/performance-approach/) → [증상별 튜닝](/kr/dbms/operations/tuning/) | 동일한 입력·기간·결과 건수에서 변경 전후를 비교했나요? |
| 장애 진단 | [문제 해결](/kr/dbms/troubleshooting/) → [오류 코드](/kr/dbms/reference/error-codes/) | 원인, 조치, 정상화 여부와 재발 방지 방법을 기록했나요? |
| 백업과 복구 | [백업 범위와 마운트](/kr/dbms/operations/admin/backup-restore-mount/) → [복원 확인](/kr/dbms/cookbook/check-restore/) | 백업 이미지 조회와 별도 환경의 복원 검증 중 무엇까지 끝냈나요? |
| 이름으로 파일 공유 | [STAGE 실습](/kr/dbms/files/stage/quick-start/) → [실효 권한](/kr/dbms/reference/system-catalog/meta/#stages) | 소유자와 현재 DB를 확인하고 실제 계정으로 조회했나요? |
| COPY로 결과 내보내기 | [파일 반출](/kr/dbms/files/export/) → [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/) | 새 파일을 다시 열어 저장된 행 수와 대표 값을 원래 조회와 대조했나요? |

쓰기, 삭제 또는 재시작이 포함되면 대상과 영향 범위를 정한 뒤
[운영 점검표](/kr/dbms/reference/ai-agent-reference/operations-checklist/)를 확인합니다.

## 9.0 문장과 결과 타입 확인

{{< dbms_since "v9.0.0" >}}

- **같은 준비문인데 결과 타입이 달라졌습니다.** [실행 후 결과 설명](/kr/dbms/connect/concepts-common/#param90)을 읽어 새 타입과 바인딩을 대조합니다.
- **테이블 생성은 실패했는데 앞선 변경이 남았습니다.** [DDL의 처리 결과](/kr/dbms/tables/transaction/transaction/#ddl-outcome)와 실제 저장 행을 확인한 뒤 재시도합니다.
- **서로 다른 오류가 같은 SQLSTATE로 보입니다.** [SQLSTATE](/kr/dbms/reference/sqlstate/)와 제품 오류 번호를 함께 기록하세요.
