---
type: dbms-v2
title: 버전·에디션·SDK 지원 판정
weight: 40
toc: true
original: /kr/dbms/reference/ai-agent-reference/support-matrix/
description: 서버의 문법 지원과 프로그램에서 읽을 수 있는 결과 형태를 따로 확인합니다.
nextstep: reference/ai-agent-reference/constraints-index
---

{{< dbms_since >}}

“서버가 나노초까지 저장한다는데 왜 앱에는 일곱 자리만 보이나요?”라는 질문에서는
서버의 컬럼 타입, 드라이버가 반환하는 타입, 화면에 사용한 출력 형식을 차례로 확인합니다.
세 곳에서 같은 값이 어떻게 보이는지 비교해야 정밀도가 줄어드는 단계를 알 수 있습니다.

## 확인 순서

1. [서버와 에디션 확인](/kr/dbms-v2/operations/install/validation-checklist/#version)에서 실제 연결 대상을 확인합니다.
2. [에디션별 지원표](/kr/dbms-v2/reference/support-scope-constraints/edition/)에서 Standard와 Cluster 범위를 읽습니다.
3. [테이블 종류별 지원표](/kr/dbms-v2/reference/support-scope-constraints/table-types-type/)에서 대상의 SQL과 API 범위를 확인합니다.
4. [SDK 지원표](/kr/dbms-v2/connect/sdk-support-scope/)에서 필요한 호출과 설치 버전을 대조합니다.
   [서버와 드라이버 호환 범위](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/)도 함께 확인하세요.

표의 `O`, `△`, `X`를 읽을 때는 **어떤 작업을 어떤 조건으로 실행할 수 있는지**까지 확인합니다.

| 기능군 | 먼저 던질 질문 | 답변에 포함할 조건 |
|---|---|---|
| [TAG 데이터 UPDATE](/kr/dbms-v2/reference/support-scope-constraints/tag-data-update/) | 온도를 정정하나요, 측정 시각을 바꾸나요? | 에디션, 태그·시간 조건, 변경할 수 있는 열 |
| [ROLLUP](/kr/dbms-v2/reference/support-scope-constraints/rollup/) | 새 입력을 집계하나요, 이미 집계한 기간을 다시 계산하나요? | 집계 종류와 재구성 범위, 원본 보존 여부 |
| [TRANSACTION](/kr/dbms-v2/reference/support-scope-constraints/rdb/) | 두 행의 변경을 함께 취소해야 하나요? | Standard에서 사용하는 테이블 종류와 트랜잭션 경계 |
| [백업과 MOUNT](/kr/dbms-v2/reference/support-scope-constraints/backup-mount/) | 백업 내용을 조회하나요, 독립 서버로 복원하나요? | 백업 종류, 저장 형식, 허용 작업과 에디션 |
| [권한](/kr/dbms-v2/reference/support-scope-constraints/privileges/) | 테이블을 읽나요, 서버 파일도 열거나 쓰나요? | 데이터베이스 접속, 객체 권한과 파일·엔드포인트 권한 |

## 새 컬럼 타입

{{< dbms_since "v9.0.0" >}}

TAG, LOG, LOOKUP, VOLATILE, TRANSACTION의 일반 컬럼에는
`BOOLEAN`, `DATE`, `TIME`, `TIMESTAMP WITHOUT TIME ZONE`을 선언할 수 있습니다.
TAG의 `BASETIME`은 `DATETIME`을 유지합니다. TRANSACTION은 Standard에서 사용합니다.
[타입별 범위와 제약](/kr/dbms-v2/sql/types/)을 참고하세요.

### 나노초가 잘려 보이는 경우

.NET 앱에서 시간의 소수부 `123456789` 중 일곱 자리만 보이면 다음처럼 질문해 보세요.

> Machbase 9.0 Standard의 TIME 열입니다. 앱은 .NET 8에서 TimeOnly로 읽습니다.
> DB에 저장된 값을 확인하는 방법과 나노초를 모두 받는 API를 따로 알려 주세요.

[SDK별 정밀도](/kr/dbms-v2/connect/sdk-support-scope/#타입-호환성과-정밀도)에 따르면
`TimeOnly`와 `DateTime`은 소수 초 일곱 자리까지 표현합니다.
설치한 프로바이더가 지원한다면 같은 행의 `GetTimeNanoseconds` 또는 `GetString` 결과를 대조하세요.
시간대 없는 `TIMESTAMP WITHOUT TIME ZONE`은 시간대 변환 여부도 별도로 확인합니다.
정밀도 차이와 시간대 차이는 조치 방법이 다릅니다.
