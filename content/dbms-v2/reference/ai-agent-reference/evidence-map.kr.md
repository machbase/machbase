---
type: dbms-v2
title: 답변의 근거와 확인 방법
weight: 60
toc: true
original: /kr/dbms/reference/ai-agent-reference/evidence-map/
description: 설치 절차, 기능 지원과 실제 실행 결과에는 서로 다른 근거가 필요합니다.
---

예를 들어 COUNT(*)와 COUNT(label)의 차이는 단순한 함수 정의 외에도 파일 입력 옵션과 저장 형식에 따라 달라집니다. 답변에 실행 SQL, 대상 유형, 입력 원본과 결과를 구분해 포함합니다.

[문자열 보존과 결측 변환](/kr/dbms-v2/files/read/formats/csv/#empty-load) · [COUNT 실습](/kr/dbms-v2/sql/functions/count/)

{{< dbms_since >}}

답변의 주장 유형에 맞는 공개 근거를 선택합니다.

| 주장 유형 | 우선 근거 |
|----------|-----------|
| SQL 문법, 함수, 타입 | [SQL 레퍼런스](/kr/dbms-v2/sql/) |
| Edition, 테이블, SDK 지원 | [지원 범위와 제약](/kr/dbms-v2/reference/support-scope-constraints/) 및 [SDK 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/) |
| 설정 키와 기본값 | [설정 레퍼런스](/kr/dbms-v2/reference/configuration/)와 배포본 설정 파일 |
| 시스템 상태 컬럼 | [시스템 카탈로그](/kr/dbms-v2/reference/system-catalog/) |
| CLI option | [명령행 도구](/kr/dbms-v2/reference/command-line-tools/)와 배포본 `--help` |
| 오류 의미와 조치 | [오류 코드](/kr/dbms-v2/reference/error-codes/) 및 [문제 해결](/kr/dbms-v2/troubleshooting/) |
| 운영 절차 | [운영, 설정, 복구](/kr/dbms-v2/operations/admin/) |

## 검증 규칙

- 버전과 Edition 조건을 근거와 함께 보존합니다.
- 예제 결과를 일반 보장이나 성능 수치로 확대하지 않습니다.
- 공개 정본에 없는 사실은 확인 필요 상태로 남깁니다.
- 내부 개발 이력은 공개 매뉴얼 링크를 대신하지 않습니다.
