---
type: dbms
title: 시스템 레퍼런스
weight: 160
toc: true
description: 운영 중 마주친 이름과 숫자를 기준으로 설정값, 카탈로그, 명령줄 옵션과 오류 대응을 확인합니다.
aliases:
  - /dbms-9.0/reference/
---

**시스템 레퍼런스**에는 서버가 어떤 설정으로 실행되는지, 어떤 객체를 관리하는지, 지금 어떤 작업을 처리하는지 확인하는
방법이 정리돼 있습니다. 같은 이름의 설정이라도 파일에 지정한 값과 실행 중인 서버에 적용된 값이 다를 수 있습니다.

예를 들어 연결 수가 늘었을 때는 `V$SESSION`으로 실제 연결을 확인하고 `V$PROPERTY`에서 적용된 한도를
찾습니다. 테이블이나 인덱스 정의는 `M$` 카탈로그에서, 서버의 기동 상태는 `machadmin`으로 확인합니다. 명령이
실패했다면 오류 번호로 원인과 조치 방법을 찾습니다.

{{< dbms-path "접속 한도를 확인하는 순서" "현재 연결 · V$SESSION" "적용값 · V$PROPERTY" "설정 파일 대조" "변경 반영 여부 확인" >}}

{{< dbms_since >}} 설정·명령·카탈로그는 8.5부터의 이력을 포함합니다. 항목마다 최초 지원 버전과 지원 종료 표시를 확인하세요.

{{< dbms-cards >}}
reference/configuration|설정 키 찾기|기본값과 범위, 변경 후 재기동 여부
reference/system-catalog|V$와 M$SYS|읽으려는 상태와 컬럼, 뷰별 조회 범위
reference/command-line-tools|명령줄 도구|서버 제어, 파일 입력, SQL 실행과 Cluster 관리
reference/error-codes|오류 번호|원인별 진단과 버전별 메시지
reference/sqlstate|SQLSTATE|SDK가 반환한 오류 상태 대조
reference/support-scope-constraints|에디션과 버전|테이블 지원표, 동작 변경과 이전 방법
{{< /dbms-cards >}}

## 이름만 알고 있다면

| 단서 | 확인할 항목 |
|---|---|
| `PORT_NO` 같은 설정 키 | [설정 사전](/kr/dbms/reference/configuration/configuration/) → [동적 변경](/kr/dbms/operations/admin/alter-system/) |
| `V$INSERT_ERRORS`와 같은 뷰 | [가상 테이블 상세](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| `M$SYS_COLUMNS`와 같은 스키마 정보 | [메타 테이블](/kr/dbms/reference/system-catalog/meta/) |
| `machadmin` | [옵션과 실행 위치](/kr/dbms/reference/command-line-tools/machadmin/) |
| `ERR-`로 시작하는 숫자 | [증상별 해결](/kr/dbms/troubleshooting/faq/) → [전체 오류 사전](/kr/dbms/reference/error-codes/) |
| `SELECT`, `COPY` 등 SQL 키워드 | [문법 그림](/kr/dbms/sql/grammar/)과 [SQL 구문 색인](/kr/dbms/sql/syntax/) |
| 함수명 | [함수 이름과 용도](/kr/dbms/sql/functions/) → [입력 데이터](/kr/dbms/sql/functions/sample-data/) |
| SDK 메서드 | [언어별 연동](/kr/dbms/connect/) |

<a id="sqlstate"></a>

{{< dbms_since "v9.0.0" >}} SQLSTATE가 같아도 서버 오류 번호가 다를 수 있습니다.
예를 들어 `21000`은 단일 행 서브쿼리와 시계열 동률 양쪽에 쓰입니다.
[오류 위치와 세부 코드](/kr/dbms/reference/error-codes/#sqlstate)를 함께 확인합니다.

## 자동화와 문서 탐색

[AI 에이전트 참조](/kr/dbms/reference/ai-agent-reference/)에는 기계 판독 파일과 버전 판단 기준이 있습니다.
[문서 전체 지도](/kr/dbms/reference/manual-map/)에서 주제별 목차를 펼쳐 볼 수 있습니다.
