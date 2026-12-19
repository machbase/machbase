---
type: dbms
title: 검색 근거를 활용한 Ollama 답변 생성
weight: 70
nextstep: ai-search/application-integration
toc: true
description: DBMS에서 확인한 후보만 모델에 전달하고 답변에 포함된 문서와 경로를 대조합니다.
aliases:
  - /dbms/ai-search-graphrag/ollama/
  - /dbms-9.0/ai-search-graphrag/ollama/
---

{{< dbms_since "v9.0.0" >}}

## 언어 모델 연결 전 확인

1. [SQL만으로 검색](/kr/dbms/ai-search/graph-search/)한 결과에서 문서 ID와 버전을 읽는 법을 익힙니다. 이 예제는 별도의 자료를 사용합니다.
2. 모델 호출은 애플리케이션에서 수행합니다. 호출 위치와 전송 범위를 선택하세요.
3. 모델의 답이 근거 문서와 일치하지 않으면 원문을 함께 보여 주고 답변을 보류합니다.

## 실습 환경

이제 앱이 Ollama 서비스에 **임베딩 생성과 답변 생성**을 각각 요청합니다.
[CPU 임베딩 예제](/kr/dbms/ai-search/document-rag/)는 근거와 프롬프트까지만 출력했지만
이 예제는 검색한 문단을 전달해 실제 답변과 인용까지 확인합니다.

{{< dbms-path "근거 검토와 게시" "원문·명세 대조" "임베딩 준비" "사람의 검토" "실습 DB 적재" "답변과 인용 확인" >}}

**실습의 DBMS 버전은 9.0입니다.** 예제 패키지가 담은 원문은 8.7.0 범위의 한·영 TAG 매뉴얼입니다.
9.0 전용 기능이나 현장의 펌프 정비 절차를 입증할 자료가 아닙니다.
`M89_DOCS`, `M89_RAG`, `M89_G_` 실습을 미리 실행할 필요가 없습니다.

## 예제 설치

[GraphRAG 예제 패키지 다운로드](/assets/dbms/kr/9.0/graph-rag-example.zip)

[접속 환경 변수](/kr/dbms/ai-search/getting-started/#접속-준비)를 준비합니다.
Python 3.10 이상과 9.0용 [Python SDK wheel](/kr/dbms/connect/python/#설치)이 필요합니다.
아래 파일명이 다르면 실제 wheel의 절대 경로로 바꾸세요.

```bash
export M89_PYTHON_WHEEL="$MACHBASE_HOME/3rd-party/python3-module/machbaseapi-2.5-py3-none-any.whl"
unzip graph-rag-example.zip
cd graph-rag-example
python3 -m venv .venv
. .venv/bin/activate
python -m pip install "$M89_PYTHON_WHEEL"
python -m pip install .
```

Ollama는 별도로 설치하고 서비스가 앱을 실행하는 컴퓨터의 `http://127.0.0.1:11434`에서
동작하는지 확인합니다. 다음 명령은 모델을 내려받습니다. 다운로드가 허용된 환경과
모델 저장 공간을 먼저 준비하세요.

```bash
ollama pull bge-m3:latest
ollama pull qwen3.5:9b
```

예제는 다음 구성으로 동작합니다.

| 구성 | 기본값/역할 |
|---|---|
| Ollama | http://127.0.0.1:11434 |
| 임베딩 | bge-m3:latest, 1024차원, L2 정규화 |
| 생성 LLM | qwen3.5:9b, 문맥 32,768 |
| 데이터 | 제공된 한·영 TAG 매뉴얼 26개와 원문 대조 관계 명세 |
| DB 객체 | `GRRAG_`로 시작하는 전용 5개 테이블. 앞 절의 `M89_G_` 실습과 별도 |
| 기본 캐시 | graph-rag-cache |

기본 `prepare`는 제공된 `semantic_assertions.json`을 원문 파일의 해시와 인용문에 대조합니다.
파일과 인용이 맞는지 검사한 결과와 사람이 관계의 의미를 승인한 결과는 구분합니다.
제공된 명세는 준비 단계에서 **사람의 검토가 끝난 상태로 표시되지 않습니다**.

따라서 새 문서를 넣는다고 온톨로지가 자동으로 완성되지는 않습니다. 문서를 바꿨다면 명세도
다시 검토해야 합니다.

`rebuild-ontology --propose`가 만드는 LLM 제안은 DRAFT와 REVIEW 상태로만 남고 자동
게시되지 않습니다. 게시하기 전에 원문과 관계가 맞는지 사람이 확인합니다.

## 모델과 DB 연결 점검

예제 디렉터리에서 실행합니다. 이 프로그램은 `GRAPH_RAG_`로 시작하는 환경 변수를 읽습니다.
앞에서 설정한 `M89_` 접속 값을 아래에서 옮깁니다. 특히 대상 포트와 비밀번호가 필요합니다.

```bash
export GRAPH_RAG_CACHE="$PWD/graph-rag-cache"
export GRAPH_RAG_HOST="$M89_HOST" GRAPH_RAG_PORT="$M89_PORT" GRAPH_RAG_USER="$M89_USER"
export GRAPH_RAG_PASSWORD="$M89_PASSWORD"
machbase-graph-rag doctor
```

`doctor`는 모델 목록·임베딩 차원·생성 모델 응답과 DB 접속을 점검합니다.
임베딩 차원은 1024여야 합니다. `doctor --models-only`는 DB 확인을 생략하므로
`DB: NOT_RUN`이 표시되면 DB 연결까지 검증한 것으로 해석하지 마세요.

## 자료 준비와 검토

```bash
machbase-graph-rag prepare
machbase-graph-rag export-review --output graph-rag-cache/review
machbase-graph-rag verify
```

`prepare`는 원문과 관계, 임베딩을 묶은 자료를 캐시에 준비합니다.
`verify`는 검토 결과를 확인하고 `graph-rag-cache/verification.json`을 기록합니다.
`integrity` 또는 `semantic_quality`가 `PASS`가 아니면 종료 코드가 2입니다.
원문 대조와 사람의 검토가 끝나기 전에는 적재 단계로 넘어가지 마세요.

| 검토가 필요할 때 생성되는 파일 | 검토 결과를 저장할 이름 |
|---|---|
| `semantic-review-template.csv` | `semantic-review.csv` |
| `edge-review-template.csv` | `edge-review.csv` |
| `alias-review-template.csv` | `alias-review.csv` |

`NOT_REVIEWED`가 나오면 캐시 디렉터리의 템플릿을 위 이름으로 복사하세요.
기존 검토 파일이 있다면 덮어쓰지 않습니다. 내보낸 검토 HTML과 원문을 대조하고
각 항목의 `verdict`에 `PASS` 또는 `FAIL`, `reviewer`에 검토자, `notes`에 근거를 기록한 뒤
`machbase-graph-rag verify`를 다시 실행합니다. 검토 결과에서 DB 연동은 별도 단계입니다.

## 처음 적재할 때와 다시 시작할 때

새 실습 환경에서 `GRRAG_`로 시작하는 다섯 테이블이 모두 없을 때만 `init`을 실행하세요.
이미 만든 테이블이 있다면 `status`로 상태부터 확인하세요.

```bash
machbase-graph-rag init
machbase-graph-rag load
machbase-graph-rag status
```

| 확인한 상태 | 다음 행동 |
|---|---|
| 적재 완료, `ready`가 참이고 상태가 `LOADED` | `chat`을 시작합니다. 같은 자료를 다시 적재할 필요가 없습니다. |
| `LOADING`으로 중단됨 | 일부 행이 남을 수 있습니다. 캐시와 DB 상태를 대조하고 별도 실습 환경에 다시 준비합니다. |
| 다른 자료 또는 기존 객체와 충돌 | 기존 자료를 보존합니다. 캐시 디렉터리만 바꿔도 DB 테이블은 그대로이므로 접속 대상도 확인하세요. |

프로그램은 같은 자료와 행 수가 이미 적재되어 있으면 변경을 생략하며 다른 자료로 자동 덮어쓰지 않습니다.
질문과 인용 원문을 보호하도록 저장할 세션 경로의 접근 권한을 확인하세요.

## 질문과 인용 확인

```bash
machbase-graph-rag chat --save-session graph-rag-cache/session.jsonl
```

먼저 ‘TAG 테이블에서 BASETIME은 어떤 역할을 하나요?’처럼 제공 원문에 있는 질문을 입력하세요.
`/sources`와 `/source S1`에서 답변에 연결된 원문과 위치를 확인합니다.
‘P-101의 베어링을 언제 교체했나요?’처럼 제공 자료에 없는 사실은 추측해서 쓰지 말고
근거가 부족하다고 응답하는지 확인하세요.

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

`/mode hybrid`는 그래프 후보가 비었을 때 직접 검색으로 보완하는 **앱의 탐색 정책**입니다.
SQL `HYBRID_SEARCH`는 벡터와 텍스트 검색을 결합하는 **문단 순위 계산**입니다.
두 설정의 역할을 구분하세요. 직접 검색으로 돌아갈 때도 같은 사용자·문서 권한을 적용합니다.

답변 상태는 두 가지입니다. 근거를 인용해 자연어 답변을 만들면 CITED, 근거가 부족하면
INSUFFICIENT입니다.

이 프로그램은 인용 ID와 원문 SQL 문장이 실제로 존재하는지, 관측된 범위와 어긋나지 않는지를
검사합니다. 이는 답변의 의미가 전부 옳다는 인증이 아닙니다.

`/policy taxonomy`로 분류 관계까지 확장하면 공통 CLASS를 경유해 후보가 크게 넓어질 수
있으므로 목적에 맞게 사용합니다. 기본값인 `/policy context`는 클래스를 공유한다는 이유만으로
모든 노드를 확장하지 않습니다.

## 검색 계획과 성능 비교

적재를 완료한 동일한 자료로 검색 모드별 경로를 확인합니다.
아래 펌프 질문은 검색 경로를 비교하는 예시입니다. 제공된 TAG 매뉴얼만으로 실제 펌프의
정비 방법을 판단할 수 없습니다.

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
