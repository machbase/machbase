---
type: dbms-v2
title: 시작하기
weight: 10
toc: true
original: /kr/dbms/getting-started/
description: 서버 설치 여부와 하고 싶은 일에 따라 첫 실습을 고르세요. 설치된 서버가 있으면 첫 SQL부터 실행할 수 있습니다.
nextstep: getting-started/edge-platform
---

## 먼저 환경을 확인하세요

| 현재 상태 | 시작할 곳 | 완료 기준 |
|---|---|---|
| 아직 제품을 검토 중 | [에지 산업용 데이터 플랫폼](/kr/dbms-v2/getting-started/edge-platform/) | 어떤 데이터를 현장에 두고 무엇을 중앙에 보낼지 설명할 수 있습니다. |
| 서버가 없는 Linux 사용자 | [Linux 설치 및 실행](/kr/dbms-v2/operations/install/standard-edition/#linux) | `machadmin -e`로 서버 상태를 확인합니다. |
| Windows 사용자 | [Windows 설치](/kr/dbms-v2/operations/install/standard-edition/#windows) | 서비스 상태와 접속 포트를 확인합니다. |
| 서버가 실행 중 | [10분 SQL 실습](/kr/dbms-v2/getting-started/quick-start/) | 서비스 시작 이벤트를 넣고 발생 시각과 수신 시각을 비교합니다. |
| Neo 웹 화면을 사용 중 | [SQL 에디터](/kr/neo/sql/) | 실습 DB에 연결해 조회 결과를 표로 확인합니다. |

## 첫 입력부터 분석까지

{{< v2-cards >}}
getting-started/overview|테이블과 SQL의 역할|행과 열, 기본 키, 측정 시각을 모터 사례로 이해하기
getting-started/first-sensor|첫 번째 센서 기록|태그 이름과 시간을 지정해 온도 세 건 저장하기
getting-started/first-file|첫 번째 CSV|파일 내용을 저장하기 전에 SQL로 확인하기
getting-started/first-python|첫 번째 Python 프로그램|연결하고 센서별로 값을 조회한 다음 연결 닫기
getting-started/first-query|첫 번째 시계열 분석|두 센서의 최신 온도와 직전 대비 변화량 비교하기
getting-started/command-cheatsheet|명령 치트시트|셸 명령, machsql 명령, SQL 구분하기
{{< /v2-cards >}}

## 내 데이터로 넘어가기

개별 행을 입력하는 실습은 구조를 확인하기 위한 것입니다. 수집 방식은 [입력 방법 선택](/kr/dbms-v2/ingestion/)에서,
실제 저장 모델은 [스키마 설계](/kr/dbms-v2/schema-design/)에서 결정하세요.
[결과를 파일로 저장](/kr/dbms-v2/files/export/getting-started/)하거나 [업무별 경로](/kr/dbms-v2/getting-started/choose-next-doc/)로 이어갈 수 있습니다.
