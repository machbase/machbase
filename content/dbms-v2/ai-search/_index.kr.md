---
type: dbms-v2
title: AI 및 벡터 검색
weight: 100
toc: true
original: /kr/dbms/ai-search-graphrag/
description: 문서의 단어를 찾을지, 뜻이 비슷한 문단을 찾을지, 연결된 부품의 문서까지 탐색할지 선택합니다.
nextstep: ai-search/getting-started
---

{{< dbms_since "v9.0.0" >}} 9.0 Standard의 TRANSACTION 테이블을 사용합니다.

## 어떤 질문을 처리하고 싶나요?

{{< v2-lab "retrieval" "질문에 맞는 검색 경로" >}}

- **설비 코드가 명확한 질문**은 [키워드와 인덱스](/kr/dbms-v2/ai-search/search-indexes/)로 시작하세요.
- **표현이 다른 유사 사례**는 [벡터 거리](/kr/dbms-v2/cookbook/manual-search/)로 정렬합니다.
- **부품 이름과 증상 설명이 섞인 질문**은 [Hybrid 검색](/kr/dbms-v2/cookbook/hybrid-search/)으로 두 신호를 결합합니다.
- **장비와 연결된 부품 정보가 필요한 질문**은 [그래프 탐색](/kr/dbms-v2/cookbook/graph/)으로 후보를 좁힙니다.

{{< v2-figure "rag" >}}

## 모델 없이 시작할 때

[고정된 숫자 벡터](/kr/dbms-v2/ai-search/getting-started/)로 검색 결과를 확인합니다.
예제는 실제 언어 이해 능력을 평가하기 위한 자료가 아닙니다. 실제 현장 문서에는
[문서 분할과 임베딩](/kr/dbms-v2/ai-search/document-rag/) 절차가 필요합니다.

## 관계와 근거를 함께 제시할 때

{{< v2-path "그래프 검색 학습 순서" "[재귀 SQL](/kr/dbms-v2/ai-search/recursive-sql/)" "[관계 모델](/kr/dbms-v2/ai-search/knowledge-model/)" "[근거 검색](/kr/dbms-v2/ai-search/graph-search/)" "[답변 구성](/kr/dbms-v2/ai-search/ollama/)" >}}

실제 운영에서는 문서 상태와 사업장 권한을 검색 시점부터 적용합니다. 외부 모델을 호출하기 전에
사내 문서의 전송 가능 범위를 확인하고 반환한 답변의 인용 위치를 대조하세요.

## 구성

| 절 | 학습 내용 |
|---|---|
| [시작하기](/kr/dbms-v2/ai-search/getting-started/) | 검색 개요 및 지원 환경과 모델 없는 SQL 실습 |
| [검색 방식과 인덱스 선택](/kr/dbms-v2/ai-search/search-indexes/) | 검색 방식, 거리, 인덱스와 권한 필터 |
| [내 문서로 검색과 RAG 만들기](/kr/dbms-v2/ai-search/document-rag/) | 실제 임베딩, 문서 적재, 검색, RAG |
| [재귀 SQL로 관계 탐색하기](/kr/dbms-v2/ai-search/recursive-sql/) | 반복, 중복 제거, 순환, 깊이, 경로 |
| [개념, 관계, 근거 모델 만들기](/kr/dbms-v2/ai-search/knowledge-model/) | 5개 테이블과 별칭, 관계, 원문 근거 |
| [관계를 활용한 GraphRAG 검색](/kr/dbms-v2/ai-search/graph-search/) | 개념 검색, 관계 후보, Hybrid 검색과 결과 해석 |
| [Ollama로 근거 있는 답변 만들기](/kr/dbms-v2/ai-search/ollama/) | 예제 설치, 답변 생성, 인용과 경로 확인 |
| [애플리케이션 연동](/kr/dbms-v2/ai-search/application-integration/) | 언어별 VECTOR 바인딩과 재귀 Python 예제 |
| [운영과 성능 관리](/kr/dbms-v2/ai-search/operations/) | 트랜잭션, 실행 계획, 메모리, 백업과 복원 |
| [문제 해결과 실습 정리](/kr/dbms-v2/ai-search/troubleshooting/) | 오류 진단, 품질 평가, 실습 객체 정리 |
