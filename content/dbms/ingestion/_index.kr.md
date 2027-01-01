---
type: dbms
title: 데이터 입력
weight: 70
toc: true
description: 행 단위 입력, 연속 수집, 파일 적재는 오류를 확인하고 다시 보내는 단위가 다릅니다. 원본 위치와 실패 시 처리 방법에 따라 결정하세요.
nextstep: ingestion/insert
---

[PC 파일 전송과 테이블 적재](/kr/dbms/stage/transfer/#load) · PUT은 파일만 저장합니다. VALIDATE COPY로 검사한 뒤 COPY FROM FILE로 입력하세요.

{{< dbms-figure "ingest" >}}

아래 준비 SQL에는 테이블과 입력할 행이 함께 있습니다. 외부에서 데이터를 보낼 때는 분야별 CSV의 밀리초와 SQL의 나노초를 구분하세요.

{{< sector-links "load" >}}

## 한눈에 고르기

| 지금 하려는 일 | 권장 경로 | 작업 전 확인 |
|---|---|---|
| 테스트 값 한 건 입력 | [INSERT](/kr/dbms/ingestion/insert/) | 컬럼 순서와 타입 |
| 장비의 연속 신호 수집 | [Append](/kr/dbms/ingestion/append/) | 대상 테이블, 전송 버퍼, 오류 콜백 |
| PC의 CSV를 먼저 보관한 뒤 적재 | [PUT → VALIDATE COPY → COPY](/kr/dbms/stage/transfer/#load) | PUT은 파일 저장, COPY는 행 추가 |
| 공유받은 파일을 보관 | [STAGE 입력](/kr/dbms/stage/quick-start/#load) | STAGE의 READ와 대상 테이블의 INSERT |
| 파일을 테이블로 복사 | [COPY FROM FILE](/kr/dbms/ingestion/copy/) | 서버에서 읽는 경로와 열 이름 |
| 파일 또는 테이블의 일부만 입력 | [INSERT SELECT](/kr/dbms/ingestion/transform/) | 필터, 타입 변환, 대상 제약 |
| CSV 적재 전 오류 검사 | [VALIDATE](/kr/dbms/ingestion/validate-load/) | 테이블에 쓰지 않고 입력과 대상 오류 확인 |
| 오류 행만 수정 후 재처리 | [오류 수집과 재시도](/kr/dbms/ingestion/retry/) | 거부 단계, 이미 저장된 키와 행 수 |
| 대량 CSV를 셸에서 적재 | [machloader](/kr/dbms/reference/command-line-tools/machloader/) | 도구를 실행하는 호스트의 경로, 오류 파일 |
| 운영 중인 LOAD 구문 유지 | [LOAD DATA INFILE](/kr/dbms/sql/syntax/load-data-infile-syntax/) | 지원 버전과 옵션 |
| MQTT·HTTP로 센서 메시지 전송 | [Neo와 연동](/kr/dbms/connect/neo-bridge/) | 프로토콜과 API 경로 |

한 번 조회해서 결과만 확인한다면 [READ](/kr/dbms/getting-started/first-file/)로 충분합니다.
프로그램의 언어와 서버 버전은 [SDK 지원표](/kr/dbms/connect/sdk-support-scope/)에서 대조합니다.

## 처음이라면

[모터 측정 세 건](/kr/dbms/getting-started/first-sensor/)으로 INSERT와 조회를 확인한 뒤
[CSV 다섯 행](/kr/dbms/ingestion/validate-load/)으로 읽기 오류와 키 충돌을 재현합니다.
저장이 끝나면 행 수만 세지 말고 태그별 건수, 시각 범위, NULL 비율을 원본과 비교하세요.

## 수집 프로그램을 작성한다면

[중복과 늦은 입력](/kr/dbms/ingestion/quality/)을 먼저 결정합니다.
통신 오류 직후 마지막 요청의 결과가 불분명할 때 같은 배치를 그대로 재전송하면
관측값이 두 번 들어갈 수 있습니다. [재시도 기준](/kr/dbms/ingestion/retry/)과 [조회 시점](/kr/dbms/architecture/visibility/)을 함께 확인하세요.
