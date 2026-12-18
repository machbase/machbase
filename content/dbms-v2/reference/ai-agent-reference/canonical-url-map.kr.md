---
type: dbms-v2
title: 작업별 기준 문서 주소
weight: 20
toc: true
original: /kr/dbms/reference/ai-agent-reference/canonical-url-map/
description: 개편 전 통합본과 한국어 리뷰본의 경로를 섞지 않도록 문서 이름과 기준 주소를 대조합니다.
nextstep: reference/ai-agent-reference/llms-txt
---

{{< dbms_since >}}

v2에서 읽은 설명을 다른 사람에게 보내려면 아래에서 **같은 주제의 공개 통합본**을 찾습니다.
표의 첫 열은 지금 볼 수 있는 한국어 v2 페이지로 연결됩니다. 마지막 열은 공개본의 주소 경로입니다.
게시하거나 인용할 링크는 해당 언어의 [문서 색인](/kr/dbms-v2/reference/ai-agent-reference/llms-full-txt-chunk-index/#json-인덱스)에서
`url`로 확인하세요.

예를 들어 COPY를 설명하는 두 경로는 다음과 같습니다.

| 용도 | 주소 |
|---|---|
| v2에서 비교하며 읽기 | [COPY 구문](/kr/dbms-v2/sql/syntax/copy-syntax/) |
| 공개 통합본에서 인용 | `https://docs.machbase.com/kr/dbms/reference/sql/syntax/copy-syntax/` |

v2 경로에서 `-v2`만 빼면 `reference`가 빠져 기존 문서를 찾지 못합니다.
페이지 상단에 **원문 비교**가 있으면 연결된 원문에서 적용 버전과 내용을 직접 대조하세요.
새로 작성된 실습에는 단독 원문이 없을 수 있습니다. 이때는
[주제별 문서 지도](/kr/dbms-v2/reference/manual-map/)에서 관련 기능을 찾아
공개 문서가 실제로 설명하는 내용만 그 문서의 근거로 제시합니다.

## 시작과 개념

| v2에서 읽기 | 질문 예 | 공개 통합본 경로 |
|---|---|---|
| [DBMS 매뉴얼](/kr/dbms-v2/) | 서버 사용자 문서의 시작점은 어디인가요? | `/kr/dbms/` |
| [시작하기](/kr/dbms-v2/getting-started/) | 연결을 바꾸지 않고 첫 조회를 해 볼 수 있나요? | `/kr/dbms/getting-started/` |
| [핵심 개념](/kr/dbms-v2/concepts/) | 에디션과 노드 역할은 어떻게 다른가요? | `/kr/dbms/core-concepts/` |
| [설치와 업그레이드](/kr/dbms-v2/operations/install/) | 기존 데이터를 옮길 때 무엇을 보관하나요? | `/kr/dbms/installation-deployment-upgrade/` |
| [테이블 타입 선택](/kr/dbms-v2/schema-design/) | 장비 이력과 기준값을 어디에 나눠 저장하나요? | `/kr/dbms/data-modeling-table-design/` |

## 테이블과 분석

| v2에서 읽기 | 질문 예 | 공개 통합본 경로 |
|---|---|---|
| [TAG](/kr/dbms-v2/tables/tag/) | 측정값과 장비 속성을 구분하려면? | `/kr/dbms/tag-table-usage/` |
| [ROLLUP](/kr/dbms-v2/tables/rollup/) | 과거 정정 뒤 집계를 다시 계산하려면? | `/kr/dbms/tag-rollup-usage/` |
| [LOG](/kr/dbms-v2/tables/log/) | 서버가 받은 시각을 확인하려면? | `/kr/dbms/log-table-usage/` |
| [TRANSACTION](/kr/dbms-v2/tables/transaction/) | 두 행의 변경을 함께 취소하려면? | `/kr/dbms/rdb-table-usage/` |
| [LOOKUP](/kr/dbms-v2/tables/lookup/) | 장비 코드별 기준값을 조회하려면? | `/kr/dbms/lookup-table-usage/` |
| [DFQ](/kr/dbms-v2/files/read/) | 파일을 적재하기 전에 내용을 읽으려면? | `/kr/dbms/dfq/` |
| [DFE](/kr/dbms-v2/files/export/) | 조회 결과를 새 파일로 저장하려면? | `/kr/dbms/dfe/` |
| [COPY](/kr/dbms-v2/sql/syntax/copy-syntax/) | 입력 열 선택과 이름 매핑을 구분하려면? | `/kr/dbms/reference/sql/syntax/copy-syntax/` |
| [VOLATILE](/kr/dbms-v2/tables/volatile/) | 재시작 후 다시 채울 수 있는 값은 어디에 두나요? | `/kr/dbms/volatile-table-usage/` |

<a id="개발운영레퍼런스"></a>

## 개발, 운영, 레퍼런스

| v2에서 읽기 | 질문 예 | 공개 통합본 경로 |
|---|---|---|
| [SDK/API](/kr/dbms-v2/connect/) | 드라이버에서 결과를 받는 방법은? | `/kr/dbms/development-tools-integration/` |
| [성능](/kr/dbms-v2/operations/tuning/) | 조건이 같은 두 실행을 어떻게 비교하나요? | `/kr/dbms/performance-tuning/` |
| [운영과 복구](/kr/dbms-v2/operations/admin/) | 백업을 어느 서버에서 복원하나요? | `/kr/dbms/operations-configuration-recovery/` |
| [보안](/kr/dbms-v2/operations/security/) | 파일과 테이블에 어떤 권한이 필요한가요? | `/kr/dbms/security-access-control/` |
| [문제 해결](/kr/dbms-v2/troubleshooting/) | 오류를 읽고 무엇부터 확인하나요? | `/kr/dbms/troubleshooting/` |
| [SQL](/kr/dbms-v2/sql/) | 허용되는 절과 인수는 무엇인가요? | `/kr/dbms/reference/sql/` |
| [설정](/kr/dbms-v2/reference/configuration/) | 설정값이 언제 반영되나요? | `/kr/dbms/reference/configuration/` |
| [시스템 카탈로그](/kr/dbms-v2/reference/system-catalog/) | 현재 접속과 테이블 상태는 어디서 읽나요? | `/kr/dbms/reference/system-catalog/` |
| [지원 범위](/kr/dbms-v2/reference/support-scope-constraints/) | 에디션별로 어떤 동작이 다른가요? | `/kr/dbms/reference/support-scope-constraints/` |
| [오류 코드](/kr/dbms-v2/reference/error-codes/) | 오류 번호의 정확한 의미는 무엇인가요? | `/kr/dbms/reference/error-codes/` |

## 기계 판독 URL

다음 주소는 공개 사이트 `https://docs.machbase.com`을 기준으로 합니다.
언어별 공개 통합본에서 자료를 찾을 때 사용합니다.

| 출력 | 한국어 | 영어 | 일본어 |
|---|---|---|---|
| 주요 문서 목차 | `/kr/llms.txt` | `/llms.txt` | `/ja/llms.txt` |
| 전체 본문 | `/kr/llms-full.txt` | `/llms-full.txt` | `/ja/llms-full.txt` |
| 문서 단위 색인 | `/kr/llms-chunks.json` | `/llms-chunks.json` | `/ja/llms-chunks.json` |

현재 한국어 v2를 검색할 때는 [v2 검색 자료](/kr/dbms-v2/search.json)를 사용합니다.
이 배열의 `url`은 v2 문서를 여는 경로입니다. 공개 통합본에서 인용할 URL과 별도로 관리하세요.
[문서의 Markdown을 여는 방법](/kr/dbms-v2/reference/ai-agent-reference/llms-txt/#사용-방법)도 함께 확인하세요.
