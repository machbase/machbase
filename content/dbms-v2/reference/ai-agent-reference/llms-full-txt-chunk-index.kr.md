---
type: dbms-v2
title: 전체 본문과 문서 단위 색인
weight: 130
toc: true
original: /kr/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/
description: 공개 통합본의 본문과 URL을 함께 수집할 때 사용하는 형식을 설명합니다.
nextstep: reference/ai-agent-reference/evidence-map
---

{{< dbms_since >}}

문서를 검색해 답변을 만드는 앱에서는 **검색에 쓸 본문**과 **사용자에게 보여 줄 출처**를 함께 보관합니다.
전체를 한 번에 가져오려면 `llms-full.txt`를, 특정 문서만 선택하려면
`llms-chunks.json`의 `markdown_url`을 사용하세요.

{{< v2-path "문서에서 답변으로" "언어와 버전 범위 확인" "문서 선택" "본문과 출처 저장" "답변 근거 대조" >}}

이 절의 언어별 파일은 공개 통합본을 대상으로 합니다.
[한국어 v2만 비교하는 경우](#review-search)는 따로 설명합니다.

## 전체 본문

| 언어 | 공개 통합본의 전체 Markdown |
|---|---|
| 영어 | [llms-full.txt](https://docs.machbase.com/llms-full.txt) |
| 한국어 | [llms-full.txt](https://docs.machbase.com/kr/llms-full.txt) |
| 일본어 | [llms-full.txt](https://docs.machbase.com/ja/llms-full.txt) |

하나의 파일에 공개 DBMS 문서가 탐색 순서대로 이어집니다. 문서마다 시작을 알리는
`<!-- document: /kr/dbms/.../ -->` 표시와 제목·언어·HTML 주소·종류가 있고,
그 뒤에 해당 문서의 Markdown 본문이 있습니다.

문서 경계를 찾을 때는 이 표시와 이어지는 메타데이터를 대조하세요.
가로줄 `---`이나 제목 표시 `#`은 본문에도 나오므로 그것만으로 자르면
하나의 절차에서 준비 단계와 확인 결과가 분리될 수 있습니다.

## JSON 인덱스

| 언어 | 공개 통합본의 문서 단위 색인 |
|---|---|
| 영어 | [llms-chunks.json](https://docs.machbase.com/llms-chunks.json) |
| 한국어 | [llms-chunks.json](https://docs.machbase.com/kr/llms-chunks.json) |
| 일본어 | [llms-chunks.json](https://docs.machbase.com/ja/llms-chunks.json) |

이 파일은 JSON 객체입니다. 형식 버전 1의 최상위 필드를 먼저 확인합니다.

| 필드 | 수집할 때 확인할 값 |
|---|---|
| `schema_version` | JSON 구조의 버전. 현재 `1` |
| `product` | `Machbase DBMS` |
| `manual_version` | 통합 매뉴얼이 다루는 제품 버전 범위. 개별 기능의 최초 지원 버전은 본문에서 확인 |
| `language` | `en`, `kr` 또는 `ja` |
| `document_count` | `documents` 배열의 실제 항목 수와 대조 |
| `documents` | 공개된 문서의 메타데이터 목록 |

각 문서는 다음 정보를 담습니다. JSON에 본문을 중복 저장하지 않습니다.

| 문서 필드 | 쓰는 곳 |
|---|---|
| `id` | 본문과 검색 결과를 같은 페이지에 연결 |
| `title`, `parent_url` | 비슷한 제목을 상위 주제로 구별 |
| `kind` | 섹션 `section`과 개별 문서 `page` 구분 |
| `url` | 사용자가 브라우저에서 여는 인용 주소 |
| `markdown_url` | 앱이 문서 한 건의 본문을 내려받는 주소 |
| `weight` | 매뉴얼의 탐색 순서. 검색 관련도 점수와 구분 |
| `last_modified` | 변경된 문서를 찾는 참고값. 빈 문자열인 경우도 허용 |

### COPY 문서 한 건 찾기

위의 한국어 공개 색인을 `llms-chunks.json`으로 저장합니다.
다음 Python 예제는 로컬 파일에서 COPY 문서를 골라 두 주소를 출력합니다.
네트워크나 데이터베이스 연결 없이 실행할 수 있습니다.

```python
import json
from pathlib import Path

index = json.loads(Path("llms-chunks.json").read_text(encoding="utf-8"))
if index["schema_version"] != 1 or index["language"] != "kr":
    raise ValueError("한국어 통합본의 색인 형식을 확인하세요.")
if len(index["documents"]) != index["document_count"]:
    raise ValueError("색인의 문서 수가 맞지 않습니다.")

key = "/kr/dbms/reference/sql/syntax/copy-syntax"
doc = next((d for d in index["documents"] if d["id"] == key), None)
if doc is None:
    raise LookupError("문서 ID와 상위 주제를 확인하세요.")
print(doc["markdown_url"])
print(doc["url"])
```

```text
https://docs.machbase.com/kr/dbms/reference/sql/syntax/copy-syntax.md
https://docs.machbase.com/kr/dbms/reference/sql/syntax/copy-syntax/
```

첫 주소에서 얻는 본문과 두 번째 주소를 한 레코드에 보관하면 답변에 해당 문서를 연결할 수 있습니다.

## Chunk 경계

`llms-chunks.json`에서 한 항목은 공개 페이지 한 개입니다.
함수 사전처럼 긴 페이지를 검색용으로 더 나눈다면 페이지 `id`는 그대로 두고
각 조각에 절 제목과 조각 번호를 추가하세요. 예를 들어 `COPY`의 입력과 반출은 같은 페이지에 있어도
작업 대상이 다릅니다. 절을 나눌 때도 해당 옵션 표, 버전과 예외 조건을 함께 가져옵니다.

공개 색인과 전체 본문에는 사이트를 생성한 시각을 넣지 않습니다.
Neo, 별도 보존용 DBMS 8.5, 초안과 이전 주소의 별칭도 수집 대상에서 제외됩니다.

## 한국어 v2에서 검색 결과 확인 {#review-search}

[v2 검색 자료](/kr/dbms-v2/search.json)는 한국어 v2의 탐색용 **배열**입니다.
위 Python 예제가 읽는 `documents` 객체와 형식이 다릅니다.

| 필요한 값 | v2에서 찾을 위치 |
|---|---|
| 결과 제목·주제 | 각 항목의 `title`, `path` |
| 후보로 삼은 이유 | `summary`와 `text`에서 질문과 일치하는 부분 |
| 원문과 실제 SQL | `url`의 v2 HTML과 그 페이지의 **Markdown 보기** |

v2의 그림·구문도·실습에서는 표와 코드뿐 아니라 선택한 조건에 따라 화면이 달라질 수 있습니다.
[문서 지도](/kr/dbms-v2/reference/manual-map/)로 해당 주제를 찾은 뒤 웹 화면의 입력 조건도 함께 확인하세요.
공개 답변에 연결할 주소는 [통합본의 색인](#json-인덱스)에서 따로 찾고 해당 내용이 실제로 있는지 대조합니다.
