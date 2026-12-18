---
type: dbms-v2
title: AI 에이전트용 참조
weight: 100
toc: true
original: /kr/dbms/reference/ai-agent-reference/
description: 업무 용어를 실제 SQL·SDK·운영 절차로 연결하고 답을 검증하는 경로입니다.
---

사용자가 “빈 데이터가 사라졌다”고 할 때, 파일 읽기와 테이블 저장, 앱 표시 중 어느 단계인지 먼저 묻습니다. 바로 `NULL`로 바꾸면 길이 0인 값과 실제 결측의 차이를 잃을 수 있습니다.

[입력부터 확인](/kr/dbms-v2/ingestion/quality/) · [오류 단계 비교](/kr/dbms-v2/files/read/troubleshooting/#load-errors)

{{< dbms_since >}}

AI Agent Reference는 AI 에이전트와 RAG 시스템이 Machbase DBMS 통합 매뉴얼에서 정확한
정본을 찾도록 돕는 탐색 계층입니다. SQL 문법, SDK 지원 여부와 운영 절차를 이 절에서
다시 정의하지 않고 각 기능의 정본으로 연결합니다.

## 구성

| 페이지 | 목적 |
|--------|------|
| [Agent 사용 가이드](/kr/dbms-v2/reference/ai-agent-reference/guide-agent/) | 질문 분류, 검증 순서와 응답 원칙 |
| [작업별 기준 문서 주소](/kr/dbms-v2/reference/ai-agent-reference/canonical-url-map/) | 주제별 정규 문서 URL |
| [업무별 답변 경로](/kr/dbms-v2/reference/ai-agent-reference/task-map/) | 사용자 작업별 읽기와 검증 순서 |
| [버전·에디션·SDK 지원 판정](/kr/dbms-v2/reference/ai-agent-reference/support-matrix/) | Edition, 테이블, SDK 지원표 정본 찾기 |
| [기능별 제약 찾기](/kr/dbms-v2/reference/ai-agent-reference/constraints-index/) | 제약과 오류 조건 정본 찾기 |
| [답변의 근거와 확인 방법](/kr/dbms-v2/reference/ai-agent-reference/evidence-map/) | 주장 유형별 근거 선택 |
| [혼동하기 쉬운 용어](/kr/dbms-v2/reference/ai-agent-reference/terminology-disambiguation/) | 혼동하기 쉬운 용어 확인 |
| [실행할 SQL 작성과 검증](/kr/dbms-v2/reference/ai-agent-reference/sql-generation-rules/) | SQL 생성 전 검증 규칙 |
| [SDK와 실행 경로 선택](/kr/dbms-v2/reference/ai-agent-reference/sdk-api-selection-rules/) | SDK와 API 선택 순서 |
| [운영 변경 전 점검표](/kr/dbms-v2/reference/ai-agent-reference/operations-checklist/) | 안전한 운영 답변 생성 순서 |
| [오류별 진단 경로](/kr/dbms-v2/reference/ai-agent-reference/error-resolution-map/) | 오류 진단 정본 찾기 |
| [llms.txt](/kr/dbms-v2/reference/ai-agent-reference/llms-txt/) | 간략한 기계 판독 문서 맵 |
| [전체 본문과 RAG 인덱스](/kr/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/) | 전체 Markdown과 JSON 문서 인덱스 |

## 기계 판독 출력

- [llms.txt](/kr/llms.txt)
- [llms-full.txt](/kr/llms-full.txt)
- [llms-chunks.json](/kr/llms-chunks.json)

위 출력은 현재 한국어 DBMS 문서만 포함합니다. Machbase Neo와 보존용 DBMS 8.5 문서는
포함하지 않습니다.

## 사용 원칙

1. 서버 버전, Edition, 테이블 타입과 SDK를 먼저 확인합니다.
2. 기능 정본과 지원 범위를 함께 읽습니다.
3. 확인되지 않은 문법, 기본값, 제한과 오류 코드를 만들지 않습니다.
4. 운영 변경은 대상, 영향, 복구 방법과 완료 조건을 명시합니다.
5. 답변 링크는 공개 canonical URL을 사용합니다.
