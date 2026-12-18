---
type: dbms-v2
title: 검색 근거를 활용한 Ollama 답변 생성
weight: 70
toc: true
original: /kr/dbms/ai-search-graphrag/ollama/
description: DBMS에서 확인한 후보만 모델에 전달하고 답변에 포함된 문서와 경로를 대조합니다.
---

{{< dbms_since "v9.0.0" >}}

## 언어 모델 연결 전 확인

1. [SQL만으로 검색](/kr/dbms-v2/ai-search/graph-search/)한 결과에서 문서 ID와 버전을 확인합니다.
2. 모델 호출은 애플리케이션에서 수행합니다. 호출 위치와 전송 범위를 선택하세요.
3. 모델의 답이 근거 문서와 일치하지 않으면 원문을 함께 보여 주고 답변을 보류합니다.

## 실습 환경

로컬 Ollama와 DBMS를 연결해 근거를 인용하는 답변을 생성합니다. 앞 절의 모델 없는 SQL
실습과는 별도로 실행합니다.

## 예제 설치

[GraphRAG 예제 패키지 다운로드](/assets/dbms-9.0/graph-rag-example.zip)

[첫 검색](/kr/dbms-v2/ai-search/getting-started/)의 접속 환경변수와 DBMS 9.0 Python SDK를 준비합니다. Ollama를 설치한 뒤 다음 명령을 실행합니다.

```bash
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

Ollama 서비스는 `http://127.0.0.1:11434`에서 실행되어 있어야 합니다.

예제는 다음 구성으로 동작합니다.

| 구성 | 기본값/역할 |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| 임베딩 | bge-m3:latest, 1024차원, L2 정규화 |
| 생성 LLM | qwen3.5:9b, 문맥 32,768 |
| 데이터 | 제공된 한·영 TAG 매뉴얼 26개와 원문 대조 관계 명세 |
| DB 객체 | `GRRAG_`로 시작하는 전용 5개 테이블. 앞 절의 `M89_G_` 실습과 별도 |
| 기본 캐시 | graph-rag-cache |

기본 `prepare`는 원문 SHA와 정확한 인용에 대조해 둔 `semantic_assertions.json`을
사용합니다. 즉 이 명세는 사람이 검증한 자료입니다.

따라서 새 문서를 넣는다고 온톨로지가 자동으로 완성되지는 않습니다. 문서를 바꿨다면 명세도
다시 검토해야 합니다.

`rebuild-ontology --propose`가 만드는 LLM 제안은 DRAFT와 REVIEW 상태로만 남고 자동
게시되지 않습니다. 게시하기 전에 원문과 관계가 맞는지 사람이 확인합니다.

예제 디렉터리에서 다음을 실행합니다. 이 프로그램은 자신의 `GRRAG_` 객체만 사용하므로,
앞 절의 `M89_G_` 실습을 정리했는지와 무관하게 동작합니다. 이미 있는 `GRRAG_` 이름 공간이나
다른 snapshot을 자동으로 덮어쓰지도 않습니다.

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
# 검토가 끝나지 않으면 종료 코드 2와 NOT_REVIEWED가 표시됩니다.
# 아래 init/load는 비어 있는 GRRAG_ 이름 공간에서 실행합니다.
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

`verify`가 `NOT_REVIEWED`를 반환하면 캐시 디렉터리의
`semantic-review-template.csv`, `edge-review-template.csv`, `alias-review-template.csv`를
각각 `semantic-review.csv`, `edge-review.csv`, `alias-review.csv`로 복사합니다.
검토 HTML과 원문을 대조하고 각 검토 항목의 `verdict`에 `PASS` 또는 `FAIL`,
`reviewer`에 검토자, `notes`에 판정 근거를 기록한 뒤 `verify`를 다시 실행합니다.
검토를 통과한 자료만 적재합니다.

질문마다 다음 단계를 실행합니다.

1. LLM 질문 해석과 개념 후보 추출
2. 질문 임베딩
3. 정확 이름/별칭과 개념 Hybrid 검색
4. 관계 탐색과 문서 후보 Hybrid 검색
5. 승인 명제와 현재 원문 조회
6. 관련 명제 선별, 필요하면 SQL 예제 주변 문맥 추가 조회
7. LLM이 명제, 조건, 원문을 근거로 자연어 답변 작성
8. 답변 상태와 인용 검사, 필요하면 1회 보정

각 단계의 시작과 완료, 소요 시간과 누적 시간, 전체 시간을 표시합니다. 오래 걸리는 단계는
5초마다 진행 시간을 보여 줍니다. 같은 값을 `/trace`와 저장한 세션의 timing에서도 볼 수
있습니다.

위 8단계 중 DB 검색은 일부입니다. DB 검색 시간을 전체 RAG 응답 시간으로 보고하지
않습니다.

| 채팅 명령 | 기능 |
|---|---|
| /sources, /source S1 | 답변 근거 목록과 선택 원문 |
| /graph, /concept ID | 연결 경로와 DB의 개념, 관계, 출처 |
| /trace, /status | 질의 분석, SQL, 바인딩, 시간 및 적재 상태 |
| /mode direct, graph, hybrid | 직접 검색/그래프 후보 검색/빈 그래프 결과의 직접 검색 보완 |
| /policy context, taxonomy | 문맥 관계만/분류 관계도 확장 |
| /clear, /quit | 대화 초기화/종료 |

답변 상태는 두 가지입니다. 근거를 인용해 자연어 답변을 만들면 CITED, 근거가 부족하면
INSUFFICIENT입니다.

이 프로그램은 인용 ID와 원문 SQL 문장이 실제로 존재하는지, 관측된 범위와 어긋나지 않는지를
검사합니다. 이는 답변의 의미가 전부 옳다는 인증이 아닙니다.

`/policy taxonomy`로 분류 관계까지 확장하면 공통 CLASS를 경유해 후보가 크게 넓어질 수
있으므로 목적에 맞게 사용합니다. 기본값인 `/policy context`는 클래스를 공유한다는 이유만으로
모든 노드를 확장하지 않습니다.

## 검색 계획과 성능 비교

적재를 완료한 동일 데이터에 대해 검색 모드별 경로를 확인합니다.

```bash
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph
machbase-graph-rag explain '펌프 진동 점검 절차는?' --mode graph --full
machbase-graph-rag benchmark '펌프 진동 점검 절차는?' --output graph-rag-cache/benchmark
```

`explain --full`은 실제 검색을 실행합니다. benchmark는 direct, graph, hybrid 각각의
첫 실행과 반복 실행, p50, p95와 실행 계획을 저장합니다. 모드별 후보 범위가 다르므로
시간뿐 아니라 반환 근거와 경로도 비교합니다.

DB 검색 시간은 질문 해석, 임베딩, LLM 답변 생성까지의 전체 시간이 아닙니다.
전체 응답 지연은 `/trace`의 단계별 시간과 함께 확인합니다.
