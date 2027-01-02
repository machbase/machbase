---
type: dbms
title: 작업별 기준 문서 주소
weight: 20
toc: true
description: "질문에 맞는 문서를 찾아 HTML 주소와 Markdown 주소를 확인합니다."
nextstep: reference/ai-agent-reference/llms-txt
aliases:
  - /dbms-9.0/reference/ai-agent-reference/canonical-url-map/
---

{{< dbms_since >}}

문서를 공유할 때는 **HTML 주소**, 검색 앱에 본문을 가져올 때는 **Markdown 주소**를 사용합니다.
언어별 [문서 색인](/kr/dbms/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-인덱스)의 `url`과 `markdown_url`에서 두 주소를 확인할 수 있습니다.

예를 들어 [COPY 구문](/kr/dbms/sql/syntax/copy-syntax/)을 설명하는 답변을 만들 때 다음과 같이 사용합니다.

| 용도 | 주소 |
|---|---|
| 사용자가 문법과 예제를 읽는 링크 | `https://docs.machbase.com/kr/dbms/sql/syntax/copy-syntax/` |
| 검색 앱에서 읽을 본문 | `https://docs.machbase.com/kr/dbms/sql/syntax/copy-syntax.md` |

아래 표에서 주제를 선택하면 해당 문서가 열립니다.
이전 장 번호만 알고 있다면 [문서 전체 지도](/kr/dbms/reference/manual-map/)에서 현재 위치를 찾으세요.

## 시작과 개념

| 주제 | 질문 예 | 문서 경로 |
|---|---|---|
| [DBMS 매뉴얼](/kr/dbms/) | 서버 사용자 문서의 시작점은 어디인가요? | `/kr/dbms/` |
| [시작하기](/kr/dbms/getting-started/) | 연결을 바꾸지 않고 첫 조회를 해 볼 수 있나요? | `/kr/dbms/getting-started/` |
| [핵심 개념](/kr/dbms/concepts/) | 에디션과 노드 역할은 어떻게 다른가요? | `/kr/dbms/concepts/` |
| [설치와 업그레이드](/kr/dbms/operations/install/) | 기존 데이터를 옮길 때 무엇을 보관하나요? | `/kr/dbms/operations/install/` |
| [테이블 타입 선택](/kr/dbms/schema-design/) | 장비 이력과 기준값을 어디에 나눠 저장하나요? | `/kr/dbms/schema-design/` |

## 테이블과 분석

| 주제 | 질문 예 | 문서 경로 |
|---|---|---|
| [TAG](/kr/dbms/tables/tag/) | 측정값과 장비 속성을 구분하려면? | `/kr/dbms/tables/tag/` |
| [ROLLUP](/kr/dbms/tables/rollup/) | 과거 정정 뒤 집계를 다시 계산하려면? | `/kr/dbms/tables/rollup/` |
| [LOG](/kr/dbms/tables/log/) | 서버가 받은 시각을 확인하려면? | `/kr/dbms/tables/log/` |
| [TRANSACTION](/kr/dbms/tables/transaction/) | 두 행의 변경을 함께 취소하려면? | `/kr/dbms/tables/transaction/` |
| [LOOKUP](/kr/dbms/tables/lookup/) | 장비 코드별 기준값을 조회하려면? | `/kr/dbms/tables/lookup/` |
| [STAGE](/kr/dbms/stage/) | 공유 파일을 복사하거나 옮기려면? | `/kr/dbms/stage/` |
| [BACKUP](/kr/dbms/backup/) | 전체 복원과 마운트에 어떤 이미지가 필요한가? | `/kr/dbms/backup/` |
| [USER](/kr/dbms/stage/personal/) | 내 파일을 어디에 저장하나요? | `/kr/dbms/stage/personal/` |
| [Internal](/kr/dbms/stage/internal/) | 일반 계정으로 공유하려면? | `/kr/dbms/stage/internal/` |
| [DFQ](/kr/dbms/files/read/) | 파일을 적재하기 전에 내용을 읽으려면? | `/kr/dbms/files/read/` |
| [DFE](/kr/dbms/files/export/) | 조회 결과를 새 파일로 저장하려면? | `/kr/dbms/files/export/` |
| [COPY](/kr/dbms/sql/syntax/copy-syntax/) | 입력 열 선택과 이름 매핑을 구분하려면? | `/kr/dbms/sql/syntax/copy-syntax/` |
| [VOLATILE](/kr/dbms/tables/volatile/) | 재시작 후 다시 채울 수 있는 값은 어디에 두나요? | `/kr/dbms/tables/volatile/` |

<a id="개발운영레퍼런스"></a>

## 개발, 운영, 레퍼런스

| 주제 | 질문 예 | 문서 경로 |
|---|---|---|
| [SDK/API](/kr/dbms/connect/) | 드라이버에서 결과를 받는 방법은? | `/kr/dbms/connect/` |
| [성능](/kr/dbms/operations/tuning/) | 조건이 같은 두 실행을 어떻게 비교하나요? | `/kr/dbms/operations/tuning/` |
| [운영과 복구](/kr/dbms/operations/admin/) | 백업을 어느 서버에서 복원하나요? | `/kr/dbms/operations/admin/` |
| [보안](/kr/dbms/operations/security/) | 파일과 테이블에 어떤 권한이 필요한가요? | `/kr/dbms/operations/security/` |
| [문제 해결](/kr/dbms/troubleshooting/) | 오류를 읽고 무엇부터 확인하나요? | `/kr/dbms/troubleshooting/` |
| [SQL](/kr/dbms/sql/) | 허용되는 절과 인수는 무엇인가요? | `/kr/dbms/sql/` |
| [설정](/kr/dbms/reference/configuration/) | 설정값이 언제 반영되나요? | `/kr/dbms/reference/configuration/` |
| [시스템 카탈로그](/kr/dbms/reference/system-catalog/) | 현재 접속과 테이블 상태는 어디서 읽나요? | `/kr/dbms/reference/system-catalog/` |
| [지원 범위](/kr/dbms/reference/support-scope-constraints/) | 에디션별로 어떤 동작이 다른가요? | `/kr/dbms/reference/support-scope-constraints/` |
| [오류 코드](/kr/dbms/reference/error-codes/) | 오류 번호의 정확한 의미는 무엇인가요? | `/kr/dbms/reference/error-codes/` |

## 기계 판독 URL

다음 주소는 공개 사이트 `https://docs.machbase.com`을 기준으로 합니다.
언어별 공개 통합본에서 자료를 찾을 때 사용합니다.

| 출력 | 한국어 | 영어 | 일본어 |
|---|---|---|---|
| 주요 문서 목차 | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| 전체 본문 | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| 문서 단위 색인 | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

현재 언어의 [검색 자료](/kr/dbms/search.json)는 검색 후보를 고를 때 사용합니다.
본문을 인용할 때는 문서의 제목과 버전을 확인하세요. [한 페이지를 Markdown으로 읽는 방법](/kr/dbms/reference/ai-agent-reference/llms-txt/#사용-방법)도 참고하세요.
