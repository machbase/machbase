---
type: dbms-v2
title: llms.txt와 개별 Markdown
weight: 120
toc: true
original: /kr/dbms/reference/ai-agent-reference/llms-txt/
description: 공개 문서의 진입점과 한국어 리뷰본을 구분해 모델에 필요한 자료만 전달합니다.
nextstep: reference/ai-agent-reference/llms-full-txt-chunk-index
---

{{< dbms_since >}}

한 문서에 있는 함수나 오류 코드만 질문할 때는 해당 문서의 **Markdown 보기**에서
본문을 전달하면 됩니다. 주제에 맞는 문서를 아직 모르면 `llms.txt`로 시작하세요.
이 파일은 공개 DBMS 통합본의 주요 항목을 모은 UTF-8 텍스트 목차입니다.

| 하려는 일 | 사용할 자료 |
|---|---|
| 공개 매뉴얼에서 시작할 주제 찾기 | [언어별 llms.txt](#url) |
| 한 기능의 인수와 예외 조건 전달 | 문서 하나의 Markdown과 적용 버전 |
| 여러 문서를 검색 앱에 넣기 | [전체 본문과 문서 단위 색인](/kr/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/) |
| 현재 한국어 v2로 답변 확인하기 | 이 페이지의 검색 창과 [v2 전용 검색 자료](/kr/dbms-v2/search.json) |

## URL

다음 세 주소는 **공개 DBMS 통합본**의 목차입니다.

| 언어 | 공개본 파일 | 주소 |
|---|---|---|
| 영어 | [영어 목차](https://docs.machbase.com/llms.txt) | `https://docs.machbase.com/llms.txt` |
| 한국어 | [한국어 목차](https://docs.machbase.com/kr/llms.txt) | `https://docs.machbase.com/kr/llms.txt` |
| 일본어 | [일본어 목차](https://docs.machbase.com/ja/llms.txt) | `https://docs.machbase.com/ja/llms.txt` |

각 파일은 해당 언어의 공개 통합본을 가리킵니다. Machbase Neo, 별도 보존용 DBMS 8.5,
초안과 이전 주소의 별칭은 포함하지 않습니다. 통합본 안에서 제공하는 8.5 이후의 기능 이력은
해당 기능의 본문에서 읽을 수 있습니다.

한국어 v2 자료를 찾을 때는 `/kr/dbms-v2/`의 **전용 검색**을 사용합니다.
일반 사이트 검색과 위 세 목차에는 v2가 포함되지 않습니다.

## 내용

목차에는 제품과 매뉴얼이 다루는 버전 범위, 주요 주제의 대표 주소가 있습니다.
SQL 문법, SDK, 운영, 지원 범위, 오류 코드와 AI 에이전트용 참조를 찾아갈 수 있습니다.
문서 전체와 문서별 색인의 주소도 같은 파일 앞부분에서 확인하세요.
목차만으로 SQL의 옵션이나 특정 에디션의 지원 여부를 판단하기에는 정보가 부족합니다.

## 사용 방법

### 이 화면에서 한 문서만 공유하기

1. v2 검색 창에서 `COPY`를 입력하고 [COPY FROM FILE과 COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/)을 엽니다.
2. **Markdown 보기**를 선택합니다. [이 문서의 Markdown](/kr/dbms-v2/sql/syntax/copy-syntax.md)에는
   본문과 코드가 있습니다. 대화형 구문도나 결과를 보려면 HTML 화면도 함께 확인하세요.
3. 필요한 절과 표를 골라 에디션, 읽을 파일, 원하는 결과를 적습니다.

> Machbase 9.0 Standard에서 CSV 파일을 테이블에 넣으려 합니다.
> 원본 헤더와 대상 열 순서가 다릅니다. 이 문서에서 열 이름을 기준으로 입력하는 방법과
> 실제로 쓰기 전에 검사하는 방법을 구분해 주세요.

여기서 추가로 볼 문서는 [열 순서와 이름으로 매핑하기](/kr/dbms-v2/sql/syntax/validate/#mapping)입니다.
검사에 성공한 행 수와 실제로 저장된 행 수를 따로 확인할 수 있습니다.

### 공개 통합본의 문서를 앱에서 선택하기

1. `llms.txt`에서 필요한 언어와 주제를 확인합니다.
2. 같은 언어의 `llms-chunks.json`에서 문서의 제목과 상위 주소를 대조합니다.
3. `markdown_url`로 본문을 읽고, 사용자가 원문을 볼 링크에는 `url`을 사용합니다.

아래 예는 한국어 공개 통합본의 주소 구조입니다. 실제 프로그램에서는
문서별 `markdown_url`을 그대로 사용하면 두 형식을 모두 처리할 수 있습니다.

| 종류 | 공개 HTML 경로 | 공개 Markdown 경로 |
|---|---|---|
| 섹션 | `/kr/dbms/getting-started/` | `/kr/dbms/getting-started/index.md` |
| 개별 문서 | `/kr/dbms/getting-started/choose-next-doc/` | `/kr/dbms/getting-started/choose-next-doc.md` |

영어 개별 문서는 `/dbms/getting-started/choose-next-doc.md`처럼 언어 접두사가 없습니다.
v2 탐색 주소를 외부에 공유할 때는 [작업별 공개 주소](/kr/dbms-v2/reference/ai-agent-reference/canonical-url-map/)에서
대응하는 원문과 내용을 먼저 확인하세요.
