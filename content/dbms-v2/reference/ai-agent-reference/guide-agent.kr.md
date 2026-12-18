---
type: dbms-v2
title: 질문에서 검증된 답변까지
weight: 10
toc: true
original: /kr/dbms/reference/ai-agent-reference/guide-agent/
description: 질문의 의도와 업무 영향을 분리해 답변의 순서를 결정합니다.
nextstep: reference/ai-agent-reference/task-map
---

{{< dbms_since >}}

“원본을 삭제해도 되나요?”라는 질문에 답하려면 보고서가 읽는 집계 범위와 장애 때 필요한
원본 범위를 먼저 알아야 합니다. 아래처럼 구체적인 상황을 알려 주면 AI가 확인할 항목을 좁힐 수 있습니다.

> 9.0 Standard에서 1초마다 수집한 TAG 원본으로 분 단위 ROLLUP을 만듭니다.
> 대시보드는 1년치 분 평균을 읽고, 고장 조사에는 최근 30일의 초 단위 측정값이 필요합니다.
> 30일보다 오래된 원본을 지우기 전에 확인할 항목과 확인이 끝났다고 판단할 기준을 알려 주세요.

[보존 정책과 원본](/kr/dbms-v2/operations/admin/policy-data-retention/)에서 실제 삭제 기준을 확인하고,
[ROLLUP 재구성](/kr/dbms-v2/tables/rollup/rollup-rebuild/)에 필요한 과거 자료와
[백업 복구 가능 여부](/kr/dbms-v2/cookbook/check-restore/)를 대조합니다.

## 질문 분류

한 질문에 여러 작업이 있을 수 있습니다. ‘이전 후 과거 데이터가 안 보인다’면 먼저
접속한 데이터베이스와 이관 범위를 확인하고, 조회가 느리다는 근거가 있을 때 성능 진단으로 넘어갑니다.

| 질문 유형 | 함께 보낼 정보 | 먼저 확인할 문서 |
|---|---|---|
| 설치와 업그레이드 | 현재·목표 버전, 운영체제, 기존 데이터를 보존할지 | [설치와 업그레이드](/kr/dbms-v2/operations/install/) |
| 테이블 선택과 설계 | 입력 예 두 행, 수정할 열과 보존 기간 | [스키마 설계](/kr/dbms-v2/schema-design/) |
| SQL 문법과 함수 | 실제 열 이름과 타입, 원하는 결과 한 행 | [SQL 레퍼런스](/kr/dbms-v2/sql/) |
| SDK와 연동 | 언어, 실행 환경, 실제로 읽힌 드라이버 버전 | [개발 및 연동](/kr/dbms-v2/connect/) |
| 지원 여부와 제약 | 에디션, 테이블 종류, 어느 명령에서 실패했는지 | [지원 범위와 제약](/kr/dbms-v2/reference/support-scope-constraints/) |
| 운영과 복구 | 마지막 정상 시점, 백업 범위와 허용 중단 시간 | [운영과 복구](/kr/dbms-v2/operations/admin/) |
| 오류와 성능 | 오류 전문, 실행 시각, 평소와 달라진 입력·조건 | [문제 해결](/kr/dbms-v2/troubleshooting/)과 [성능 튜닝](/kr/dbms-v2/operations/tuning/) |

## 응답 생성 순서

{{< v2-path "질문에서 검증으로" "작업과 대상" "용어와 지원 조건" "문법과 절차" "표본 결과 확인" >}}

1. 버전과 작업 대상을 정합니다. 같은 서버 안에도 이름이 같은 테이블이 있을 수 있습니다.
2. [용어 구분](/kr/dbms-v2/reference/ai-agent-reference/terminology-disambiguation/)에서 사용자의 표현과 실제 기능을 연결합니다.
3. [지원표](/kr/dbms-v2/reference/ai-agent-reference/support-matrix/)와 [제약 목록](/kr/dbms-v2/reference/ai-agent-reference/constraints-index/)에서 해당 조합을 확인합니다.
4. 기능별 문서에서 실제 SQL, API, 운영 절차의 형식을 확인하고 입력값과 예상 결과를 대조합니다.
5. 준비 단계, 실행할 문장, 확인 방법, 실습 객체 정리를 분리합니다. 아직 확인하지 못한 부분에는 필요한 정보나 조회 방법을 덧붙입니다.

위의 보존 질문에서는 다음 세 항목을 따로 확인할 수 있어야 합니다.

- **대시보드**가 필요한 과거 기간까지 집계를 읽을 수 있는지 표본 구간에서 비교합니다.
- **고장 조사**에 필요한 최근 30일의 실제 측정 시각과 원본 건수를 확인합니다.
- **과거 정정**으로 집계를 다시 만들 때 필요한 원본을 복원할 수 있는지 확인합니다.
  분 평균만으로 매초의 측정값을 되살릴 수 없습니다.

## 근거와 링크

공개 답변은 `docs.machbase.com`의 해당 기능 문서와 적용 버전을 같이 제시합니다.
문서나 예제의 결과가 다르면 우선 서버 버전, 에디션, 테이블 정의와 사용한 옵션이 같은지 비교하세요.
예전 동작을 설명하는 문장도 그 버전의 사용자에게는 필요한 정보입니다.

v2에서 검토한 내용을 공유할 때는 [공개 주소 대조표](/kr/dbms-v2/reference/ai-agent-reference/canonical-url-map/)로 원문을 찾습니다.
문서가 설명하는 범위를 넘어서는 동작은 실제 실행 환경에서 관찰한 결과로 구분하세요.

## 안전

진단용 SQL과 운영을 바꾸는 명령을 구분합니다. 읽기만 요청했다면 현황 확인과 판단 기준부터 제시합니다.
데이터 삭제, 서버 재시작, 세션 종료, 설정 변경이나 복원이 필요하면
[대상과 영향, 복구 방법](/kr/dbms-v2/reference/ai-agent-reference/operations-checklist/)을 확인하고
사용자가 요청한 범위에서 단계를 진행하세요. 질문에 넣을 접속 문자열과 오류 로그에서는 비밀번호와 개인키를 제외합니다.
