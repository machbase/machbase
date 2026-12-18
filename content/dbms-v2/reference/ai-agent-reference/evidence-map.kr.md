---
type: dbms-v2
title: 답변의 근거와 확인 방법
weight: 60
toc: true
original: /kr/dbms/reference/ai-agent-reference/evidence-map/
description: 설치 절차, 기능 지원과 실제 실행 결과에는 서로 다른 근거가 필요합니다.
nextstep: reference/ai-agent-reference/guide-agent
---

{{< dbms_since >}}

“CSV 세 행을 넣었는데 `COUNT(label)`이 1입니다. 두 행의 적재에 실패했나요?”

이 질문은 입력한 행 수와 값이 있는 행 수를 먼저 비교하면 답할 수 있습니다.
[COUNT의 규칙](/kr/dbms-v2/sql/functions/count/)에서 `COUNT(*)`는 모든 행을,
`COUNT(label)`은 LABEL이 SQL NULL이 아닌 행을 셉니다.
파일을 어떻게 읽었는지에 따라 같은 세 행의 결과가 달라집니다.

## 같은 파일로 답변 검산하기

{{< dbms_since "v9.0.0" >}}

[CSV 빈 필드 실습](/kr/dbms-v2/files/read/formats/csv/#empty-load)의 원본에는
쉼표 뒤가 빈 행, 따옴표로 감싼 빈칸, `abc`가 들어간 행이 하나씩 있습니다.
9.0 Standard에서 새로 만든 TRANSACTION 테이블에 저장하는 두 경우를 비교하세요.

| LABEL 처리 | `COUNT(*)` | `COUNT(label)` | 해석 |
|---|---:|---:|---|
| 빈 두 칸을 길이 0으로 보존 | 3 | 3 | 두 칸 모두 실제 값 |
| `null_values=""`와 `allow_quoted_nulls=true`로 결측값 변환 | 3 | 1 | 두 칸이 SQL NULL이며 행 자체는 유지 |

대상이 LOG라면 결과가 달라집니다. 위 원본을 같은 실습의 `VALIDATE INSERT`로 검사하면
두 행에 `EMPTY_UNSUPPORTED`가 발생합니다. 통과한 한 행도 **검사만** 했으므로 저장된 행 수는 0입니다.
[테이블 형식에 따른 저장 조건](/kr/dbms-v2/tables/transaction/table-structure-schema/#empty-values)을 함께 확인하세요.

이제 답변에 필요한 근거를 정할 수 있습니다. `COUNT(*)=3`이고 `COUNT(label)=1`이라는
결과는 LABEL이 NULL인 행이 두 개라는 뜻입니다. 그 원인이 입력 옵션인지는
실제 실행 SQL과 파일 원문을 본 뒤 판단합니다.

## 무엇을 근거로 답할까요?

| 주장 유형 | 우선 근거 | 내 환경에서 추가로 대조할 값 |
|---|---|---|
| SQL 문법, 함수, 타입 | [SQL 레퍼런스](/kr/dbms-v2/sql/) | 실제 열의 타입·입력값과 반환값 |
| 에디션, 테이블, SDK 지원 | [지원 범위와 제약](/kr/dbms-v2/reference/support-scope-constraints/) 및 [SDK 지원표](/kr/dbms-v2/connect/sdk-support-scope/) | 서버와 앱이 실제로 사용하는 버전 |
| 설정 키와 기본값 | [설정 레퍼런스](/kr/dbms-v2/reference/configuration/) | 배포본의 설정 파일과 현재 적용값 |
| 시스템 상태 컬럼 | [시스템 카탈로그](/kr/dbms-v2/reference/system-catalog/) | 조회 시각, 노드·세션과 해당 열의 단위 |
| 명령행 옵션 | [명령행 도구](/kr/dbms-v2/reference/command-line-tools/) | 실행한 프로그램의 경로와 `--help` |
| 오류 의미와 조치 | [오류 코드](/kr/dbms-v2/reference/error-codes/)와 [문제 해결](/kr/dbms-v2/troubleshooting/) | 오류 전문, 발생한 문장과 처리 단계 |
| 운영 절차 | [운영과 복구](/kr/dbms-v2/operations/admin/) | 작업 전후 상태와 복원 검증 결과 |

## 검증 규칙

- **문서가 설명하는 내용**에는 버전과 에디션, 성립 조건을 함께 적습니다.
- **실행 결과**에는 입력 원본, 대상 테이블, 실행한 SQL과 결과를 남깁니다. 작은 표본의 숫자를 일반적인 결과나 성능 보장으로 확대하지 않습니다.
- **확인할 부분**은 부족한 정보와 다음에 볼 값을 제시합니다. 예를 들어 오류 번호만 있으면 실제 오류 전문을 먼저 요청합니다.
- **외부 인용**에는 적용 조건이 확인되는 [공개 통합본의 주소](/kr/dbms-v2/reference/ai-agent-reference/canonical-url-map/)를 사용합니다.
