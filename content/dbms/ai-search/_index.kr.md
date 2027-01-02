---
type: dbms
title: AI 및 벡터 검색
weight: 100
toc: true
description: 문서의 단어를 찾을지, 뜻이 비슷한 문단을 찾을지, 연결된 부품의 문서까지 탐색할지 선택합니다.
nextstep: ai-search/getting-started
aliases:
  - /dbms/ai-search-graphrag/
  - /dbms-9.0/ai-search-graphrag/
---

{{< dbms_since "v9.0.0" >}}

**전문 검색**(Full-Text Search)은 문서 본문에 들어 있는 단어를 찾습니다. **벡터 검색**(Vector
Search)은 질문과 문서의 내용을 숫자의 배열인 벡터로 나타내고, 서로 가까운 벡터를 가진 문서를 찾습니다. 텍스트를
이런 벡터로 바꾸는 과정을 **임베딩**(Embedding)이라고 합니다.

펌프 P-101의 진동 경보가 발생했습니다. 작업자는 장비 번호가 있는 정비 기록과
부품 설명서의 관련 문단을 함께 찾으려 합니다. Machbase 9.0 Standard는
TRANSACTION 테이블에 저장한 본문·벡터·관계를 SQL로 검색합니다.
앱에서 검색한 문단을 원문 위치와 함께 보여 주거나, 허용된 문단을 언어 모델에 전달해 답변을 만들 수 있습니다.

‘P-101 펌프가 심하게 떨린다’라는 질문에서 `P-101`은 키워드로 찾고, ‘떨린다’와 ‘진동 증가’처럼 표현이 다른
증상은 벡터로 비교할 수 있습니다. **하이브리드 검색**은 두 검색 결과를 결합해 순위를 정합니다.

**검색 증강 생성**(RAG)에서는 응용 프로그램이 검색한 문단을 근거로 언어 모델에 답변을 요청합니다.
**GraphRAG**는 설비와 부품 사이의 연결 같은 관계도 따라가며 근거를 찾습니다.

{{< dbms-figure "rag" >}}

장애 분석에서는 [직전 부하와 오류](/kr/dbms/cookbook/it/)를 SQL로 좁힌 뒤 해당 오류 메시지로 운영 문서를 찾을 수 있습니다.
[로봇 관절](/kr/dbms/cookbook/robotics/)처럼 수치로 된 시계열은 단계별 차이를 먼저 계산하고, 관련 절차서의 문장을 검색할 때 벡터를 사용하세요.

## 어떤 질문을 처리하고 싶나요?

{{< dbms-lab "retrieval" "질문에 맞는 검색 경로" >}}

- **설비 코드가 명확한 질문**은 [키워드와 인덱스](/kr/dbms/ai-search/search-indexes/)로 시작하세요.
- **표현이 다른 유사 사례**는 [벡터 거리](/kr/dbms/cookbook/manual-search/)로 정렬합니다.
- **부품 이름과 증상 설명이 섞인 질문**은 [Hybrid 검색](/kr/dbms/cookbook/hybrid-search/)으로 두 신호를 결합합니다.
- **장비와 연결된 부품 정보가 필요한 질문**은 [그래프 탐색](/kr/dbms/cookbook/graph/)으로 후보를 좁힙니다.

## 모델 없이 시작할 때

[고정된 숫자 벡터](/kr/dbms/ai-search/getting-started/)로 검색 결과를 확인합니다.
예제는 실제 언어 이해 능력을 평가하기 위한 자료가 아닙니다. 실제 현장 문서에는
[문서 분할과 임베딩](/kr/dbms/ai-search/document-rag/) 절차가 필요합니다.

## 필요한 실습만 선택하기 {#choose-lab}

파일명의 `89_`와 테이블명의 `M89_`는 실습용 이름입니다.
아래 예제는 **Machbase 9.0**을 사용합니다. 전체를 차례로 설치할 필요는 없습니다.

| 목표 | 처음 한 번 준비할 대상 | 다시 실행할 부분 |
|---|---|---|
| 키워드·벡터·Hybrid 순위 비교 | [89_quickstart.sql](/kr/dbms/ai-search/getting-started/#run-first)로 `M89_DOCS` 6행 | [검색 SELECT](/kr/dbms/ai-search/getting-started/#repeat) |
| 경로와 근거 확인 | [89_graph_setup.sql](/kr/dbms/ai-search/knowledge-model/#setup)로 `M89_G_` 테이블 5개 | [재귀 조회](/kr/dbms/ai-search/recursive-sql/)와 [관계 검색](/kr/dbms/ai-search/graph-search/) |
| 실제 문서와 질문을 같은 모델로 비교 | [89_rag.py](/kr/dbms/ai-search/document-rag/)의 `load`로 `M89_RAG` 생성 | `ask`로 질문, `status`로 인덱스 확인 |
| 벡터 입력·조회 코드 확인 | [사용할 SDK](/kr/dbms/ai-search/application-integration/#sdk-vector)와 `M89_SDK` | 조회만 반복. 같은 ID의 입력을 반복하면 기본 키 충돌 |
| 답변 생성과 인용 검토 | [Ollama 예제](/kr/dbms/ai-search/ollama/)와 별도의 `GRRAG_` 테이블 5개 | `status`와 `chat` |

`M89_DOCS`, `M89_G_`, `M89_SDK`의 고정 숫자는 모델 다운로드 없이 사용할 수 있습니다.
`M89_RAG`는 Python 프로세스에서 CPU로 임베딩을 생성합니다.
`GRRAG_` 예제는 Ollama 서비스에 질문과 자료를 전달합니다. 두 예제의 모델 출력 차원이 같아도
같은 데이터나 같은 검색 공간이라고 가정하지 마세요.

실습이 끝났다면 [대상별 정리 순서](/kr/dbms/ai-search/troubleshooting/#cleanup)를 확인하세요.

## 관계와 근거를 함께 제시할 때

{{< dbms-path "그래프 SQL 실행 순서" "[데이터 준비](/kr/dbms/ai-search/knowledge-model/#setup)" "[재귀 조회](/kr/dbms/ai-search/recursive-sql/)" "[시작 노드 확인](/kr/dbms/ai-search/graph-search/#seed)" "[근거 검색](/kr/dbms/ai-search/graph-search/#evidence)" >}}

실제 운영에서는 문서 상태와 사업장 권한을 검색 시점부터 적용합니다. 외부 모델을 호출하기 전에
사내 문서의 전송 가능 범위를 확인하고 반환한 답변의 인용 위치를 대조하세요.

## 구성

| 절 | 학습 내용 |
|---|---|
| [시작하기](/kr/dbms/ai-search/getting-started/) | 검색 개요 및 지원 환경과 모델 없는 SQL 실습 |
| [검색 방식과 인덱스 선택](/kr/dbms/ai-search/search-indexes/) | 검색 방식, 거리, 인덱스와 권한 필터 |
| [내 문서로 검색과 RAG 만들기](/kr/dbms/ai-search/document-rag/) | 실제 임베딩, 문서 적재, 검색, RAG |
| [개념, 관계, 근거 모델 만들기](/kr/dbms/ai-search/knowledge-model/) | 5개 테이블과 별칭, 관계, 원문 근거 |
| [재귀 SQL로 관계 탐색하기](/kr/dbms/ai-search/recursive-sql/) | 반복, 중복 제거, 순환, 깊이, 경로 |
| [관계를 활용한 GraphRAG 검색](/kr/dbms/ai-search/graph-search/) | 개념 검색, 관계 후보, Hybrid 검색과 결과 해석 |
| [Ollama로 근거 있는 답변 만들기](/kr/dbms/ai-search/ollama/) | 예제 설치, 답변 생성, 인용과 경로 확인 |
| [애플리케이션 연동](/kr/dbms/ai-search/application-integration/) | 언어별 VECTOR 바인딩과 재귀 Python 예제 |
| [운영과 성능 관리](/kr/dbms/ai-search/operations/) | 트랜잭션, 실행 계획, 메모리, 백업과 복원 |
| [문제 해결과 실습 정리](/kr/dbms/ai-search/troubleshooting/) | 오류 진단, 품질 평가, 실습 객체 정리 |
