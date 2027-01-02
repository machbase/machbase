---
type: dbms
title: 업무별 학습 경로
weight: 95
toc: true
description: 센서 수집, CSV 검사, 앱 개발, 장애 대응 등 지금 맡은 일에 맞는 문서부터 읽으세요.
aliases:
  - /dbms-9.0/getting-started/choose-next-doc/
---

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)

{{< dbms_since >}}

## 바로 실행할 실습

{{< dbms-cards >}}
getting-started/first-sensor|온도 센서부터 연결하기|태그 이름과 측정 시각으로 첫 데이터 저장
getting-started/first-file|CSV를 테이블 생성 전에 열어 보기|서버의 파일에서 열과 값을 SQL로 확인
ingestion/validate-load|파일에서 오류 행 찾기|검증 결과로 잘못된 값과 중복 키를 확인한 후 재처리
getting-started/first-query|최신 측정값과 변화량 구하기|같은 센서의 측정 이력끼리 비교
getting-started/first-python|Python으로 조회하기|프로그램에서 접속부터 결과 처리까지
cookbook|업무 사례 골라 따라 하기|설비 정지, 누락값, 사용량과 문서 검색 사례
{{< /dbms-cards >}}

## 설계 전에 답할 질문

온도 센서 2개를 설치하는 현장을 예로 들어 봅니다. 하나는 매초, 다른 하나는 10초마다
온도를 보냅니다. 두 가지 기록을 비교하는 방법은 어떤 질문에 답할지에 따라 달라집니다.

| 필요한 정보 | 먼저 정할 기준 | 이어서 볼 문서 |
|---|---|---|
| 지금 온도와 한 시간 전 온도 | 같은 대상의 이력을 쌓을지, 최신 상태만 남길지 | [테이블 선택](/kr/dbms/schema-design/), [TAG](/kr/dbms/tables/tag/), [VOLATILE](/kr/dbms/tables/volatile/) |
| 장비가 정지했을 때의 마지막 온도 | 발생 시각과 수신 시각 중 무엇으로 연결할지 | [LOG](/kr/dbms/tables/log/), [정지 직전 상태](/kr/dbms/cookbook/before-stop/) |
| 두 센서의 온도 차이 | 일치 시각이 없을 때 직전 값, 가까운 값, 보간값 중 어느 값을 허용할지 | [시계열 JOIN 선택](/kr/dbms/query/joins/) |
| 한 달치 기록을 차트 한 장에 표시 | 구간 통계를 계산할지, 원래 관측점 중 일부를 고를지 | [SAMPLE BY](/kr/dbms/query/sample/), [SUBSAMPLE](/kr/dbms/query/subsample/) |
| 늦게 도착한 값과 중복 입력 | 정정 가능 범위와 중복 판정 키 | [변경 정책](/kr/dbms/schema-design/alter-data-mutation-policy/), [입력 방법](/kr/dbms/ingestion/) |
| 설비별 월간 통계와 사고 재현 | 원본과 집계를 각각 얼마나 오래 보관할지 | [ROLLUP](/kr/dbms/tables/rollup/), [보존 정책](/kr/dbms/operations/admin/policy-data-retention/) |

## 다음 경로

| 할 일 | 첫 문서 | 함께 확인할 내용 |
|---|---|---|
| 저장·조회 원리 파악 | [핵심 개념](/kr/dbms/concepts/) | [저장소와 SQL 실행 구조](/kr/dbms/architecture/storage/) |
| 기준 정보와 작업 이력 관리 | [LOOKUP](/kr/dbms/tables/lookup/) | [TRANSACTION](/kr/dbms/tables/transaction/) |
| 서버 파일 조회 및 결과 반출 | [파일 직접 조회](/kr/dbms/files/read/) | [파일 저장](/kr/dbms/files/export/) |
| 애플리케이션에서 입력과 조회 | [연동 방식 선택](/kr/dbms/connect/selection-integration-method/) | [SDK 지원표](/kr/dbms/connect/sdk-support-scope/) |
| 쿼리 작성과 실행 중 오류 확인 | [SQL 레퍼런스](/kr/dbms/sql/) | [오류 번호 사전](/kr/dbms/reference/error-codes/) |
| 설비 문서 검색과 근거 기반 답변 | [AI 및 벡터 검색](/kr/dbms/ai-search/) | [설비 자료 검색](/kr/dbms/cookbook/manual-search/) |
| 운영·백업·권한 설정 | [운영과 배포](/kr/dbms/operations/) | [백업과 복구](/kr/dbms/operations/admin/backup-restore-mount/), [계정과 권한](/kr/dbms/operations/security/) |
| 입력·조회 지연과 장애 진단 | [문제 해결](/kr/dbms/troubleshooting/) | [성능 튜닝](/kr/dbms/operations/tuning/) |

## 실제 환경에 적용하기 전

1. 사용 중인 버전과 에디션을 확인하세요. Machbase 9.0의 시계열 확장 SQL, DFQ, AI 벡터 검색 실습은
   Standard Edition 기준입니다. Cluster Edition은 [에디션별 지원표](/kr/dbms/reference/support-scope-constraints/edition/)를 확인하세요.
2. 대표 데이터를 작은 규모로 넣고 자주 실행할 쿼리의 결과를 먼저 대조합니다.
   재시작 후에도 필요한 이력과 다시 만들 수 있는 상태를 구분하세요.
3. 실제 입력 속도, 조회 지연과 저장 공간을 측정한 후 수집 방식, 인덱스, 집계와 보존 정책을 조정합니다.
