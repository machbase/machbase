---
type: dbms
title: AI 에이전트용 참조
weight: 100
toc: true
description: 업무 용어를 실제 SQL·SDK·운영 절차로 연결하고 답을 검증하는 경로입니다.
nextstep: reference/ai-agent-reference/guide-agent
aliases:
  - /dbms-9.0/reference/ai-agent-reference/
---

{{< dbms_since >}}

**AI 에이전트용 참조**는 자연어로 표현한 작업을 제품 매뉴얼의 정확한 문서와 연결하는 안내서입니다. 에이전트가 같은
단어를 여러 의미로 해석할 수 있으므로 제품과 버전, 실행 환경을 먼저 한정하고, 답변에 사용한 문서의 예제와 실제 결과를
대조합니다.

AI에게 Machbase 사용법을 물어볼 때는 **무엇을 실행했는지**와 **어떤 결과가 필요했는지**를 함께 알려 주세요.
예를 들어 “빈 데이터가 사라졌어요”라는 질문은 파일 읽기, 테이블 저장, 앱 표시 중 어느 단계에서 생긴 일인지에 따라 답이 달라집니다.

> Machbase 9.0 Standard에서 CSV 세 행을 새 TRANSACTION 테이블에 넣었습니다.
> LABEL은 두 행이 빈칸이고 나머지 한 행은 abc입니다.
> COUNT(*)와 COUNT(LABEL)이 모두 3입니다. 빈칸을 결측으로 읽으려면 무엇을 바꾸고, 적용 전에 어떻게 확인하나요?

이 사례에서는 길이 0인 문자열도 값이므로 `COUNT(LABEL)`이 3일 수 있습니다.
원본에서 빈칸이 무엇을 의미하는지 확인하고 [입력값과 결측 처리](/kr/dbms/ingestion/quality/),
[CSV 원문과 결과](/kr/dbms/files/read/formats/csv/#empty-load), [적재 오류 단계](/kr/dbms/files/read/troubleshooting/#load-errors)를 차례로 비교합니다.

## 구성

이 절은 질문에 맞는 매뉴얼을 찾고 답변의 근거를 대조하는 방법을 설명합니다.
SQL 문법, SDK 지원 조건, 운영 명령은 연결된 기능 문서에서 확인하세요.

| 궁금한 점 | 읽을 문서 |
|---|---|
| 질문에 어떤 정보를 더 적을까요? | [질문에서 검증된 답변까지](/kr/dbms/reference/ai-agent-reference/guide-agent/) |
| 다른 사람에게 어떤 문서 주소를 보낼까요? | [작업별 기준 문서 주소](/kr/dbms/reference/ai-agent-reference/canonical-url-map/) |
| 보고서 합계가 두 배로 나오면 어디부터 볼까요? | [업무별 답변 경로](/kr/dbms/reference/ai-agent-reference/task-map/) |
| 서버에서 되는 기능이 내 프로그램에서도 되나요? | [버전·에디션·SDK 지원 판정](/kr/dbms/reference/ai-agent-reference/support-matrix/) |
| 같은 문장이라도 테이블 종류에 따라 실패하나요? | [기능별 제약 찾기](/kr/dbms/reference/ai-agent-reference/constraints-index/) |
| 답변의 숫자와 결론을 어떻게 검산할까요? | [답변의 근거와 확인 방법](/kr/dbms/reference/ai-agent-reference/evidence-map/) |
| ‘샘플링’이 평균 계산인가요, 원본 점 선택인가요? | [혼동하기 쉬운 용어](/kr/dbms/reference/ai-agent-reference/terminology-disambiguation/) |
| AI가 만든 SQL을 실행하기 전에 무엇을 볼까요? | [실행할 SQL 작성과 검증](/kr/dbms/reference/ai-agent-reference/sql-generation-rules/) |
| 수집 프로그램에서 실패한 행을 어떻게 찾을까요? | [SDK와 실행 경로 선택](/kr/dbms/reference/ai-agent-reference/sdk-api-selection-rules/) |
| 백업한 자료가 실제로 복원됐나요? | [운영 변경 전 점검표](/kr/dbms/reference/ai-agent-reference/operations-checklist/) |
| 오류 번호가 같아도 원인이 다를 수 있나요? | [오류별 진단 경로](/kr/dbms/reference/ai-agent-reference/error-resolution-map/) |
| AI에게 한 문서만 전달하려면 어떻게 하나요? | [llms.txt와 개별 Markdown](/kr/dbms/reference/ai-agent-reference/llms-txt/) |
| 사내 검색 앱에는 어떤 자료를 넣어야 하나요? | [전체 본문과 문서 단위 색인](/kr/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/) |

## 기계 판독 출력

| 사용할 자료 | 범위와 용도 |
|---|---|
| 공개 통합본의 `llms.txt` | 현재 언어의 DBMS 문서 목차에서 필요한 주제 선택 |
| 공개 통합본의 `llms-full.txt` | 여러 문서의 본문을 한 파일로 받아 비교 |
| 공개 통합본의 `llms-chunks.json` | 문서별 제목·HTML 주소·Markdown 주소 확인 |
| [검색 자료](/kr/dbms/search.json) | 검색어와 관련된 문서의 제목, 경로와 요약 확인 |

[언어별 파일과 주소](/kr/dbms/reference/ai-agent-reference/llms-txt/#url)에서 필요한 언어를 고르세요.
통합 매뉴얼의 색인과 전체 본문에는 8.5 이후의 기능 이력이 포함됩니다.
Machbase Neo와 별도로 보존한 DBMS 8.5 매뉴얼은 각 제품의 메뉴에서 열 수 있습니다.

## 사용 원칙

1. 질문에 영향을 주는 서버 버전, 에디션, 테이블 종류, SDK를 적습니다.
2. 한두 행의 예시와 원하는 결과를 주고, 관련 문법과 지원 조건을 함께 요청합니다.
3. 예제에서 확인한 사실과 내 환경에서 더 확인할 부분을 구분합니다.
4. 운영을 변경하기 전에는 대상, 영향과 복구 방법, 완료를 판단할 결과를 먼저 확인합니다.
5. 외부에 공유할 때는 [공개 통합본의 해당 문서](/kr/dbms/reference/ai-agent-reference/canonical-url-map/)를 확인해 인용합니다.
