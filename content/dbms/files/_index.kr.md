---
type: dbms
title: 화일 공유/조회/반출
weight: 80
toc: true
description: STAGE로 파일 위치를 공유하고 READ로 분석한 뒤 COPY로 결과를 저장합니다.
nextstep: files/stage
---

{{< dbms_since "v9.0.0" >}} Standard

DB 서버에 매일 새 CSV가 들어옵니다. 관리자는 입력 폴더를 읽기 전용으로 공유하고, 분석가는 그날의 측정값을 바로 조회해 보고서 폴더에 센서별 평균을 저장할 수 있습니다.

{{< dbms-cards columns="3" >}}
files/stage|① 공유 · STAGE|파일 위치에 이름을 붙이고 계정별로 읽기와 쓰기 허용
files/read|② 조회 · READ|테이블을 만들기 전에 원본 파일을 SQL로 분석
files/export|③ 반출 · COPY TO FILE|필요한 열과 집계 결과를 새 파일로 저장
{{< /dbms-cards >}}

{{< dbms-figure "stage" >}}

[센서 CSV 실습](/kr/dbms/files/stage/quick-start/)에서 공유부터 Parquet 반출까지 진행해 보세요. 서버 경로나 URI에 직접 접근할 권한이 있으면 STAGE 등록을 생략할 수 있습니다.

## 작업에 맞는 SQL {#file-tasks}

| 용도 | SQL | 실습 |
|---|---|---|
| 공유받은 위치에서 파일 찾기 | [LIST STAGE](/kr/dbms/sql/syntax/stage-syntax/#list) | [목록과 다음 페이지](/kr/dbms/files/stage/listing/) |
| 폴더 탐색과 파일명 검색 | [SELECT · READ](/kr/dbms/sql/syntax/stage-syntax/#directory-select) | [화일 목록 처리](/kr/dbms/files/stage/listing/#explorer) |
| 파일의 타입과 컬럼 확인 | [READ](/kr/dbms/sql/syntax/read-syntax/) | [CSV 첫 조회](/kr/dbms/getting-started/first-file/) |
| 테이블에 직접 저장 | [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) | [열 이름으로 매핑](/kr/dbms/ingestion/copy/) |
| 특정 행만 저장 | [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select) | [조건과 별칭 사용](/kr/dbms/ingestion/transform/) |
| 결과를 다른 프로그램에 전달 | [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-to) | [분석용 파일 생성](/kr/dbms/files/export/getting-started/) |

[예제 묶음](/assets/examples/all.zip)의 `sample.csv`에는 열 이름이 있고 `mqtt.csv`에는 없습니다. 시각 단위도 다릅니다.
파일을 읽기 전에 분야별 표본에서 열과 단위를 확인하세요.

{{< sector-links "sample" >}}

## 파일의 위치와 형식

{{< dbms-cards >}}
files/read/formats|읽기 형식 선택|CSV·JSON·Parquet부터 로봇의 MCAP·LeRobot까지
files/export/formats|저장 형식 선택|다시 읽을 수 있는 타입과 원소별 저장 방법
files/read/remote-read|원격 파일 조회|HTTP, S3, FTP와 여러 입력 파일
files/export/conversion|형식 변환|필요한 열을 골라 파일에서 파일로 전달
{{< /dbms-cards >}}

READ의 위치 인자, SQL 옵션 문자열, 사용자 권한은 각각 별개입니다.
[같은 프로토콜의 파일 목록](/kr/dbms/files/read/multiple-files/)과 [원격 읽기 권한](/kr/dbms/files/read/operations/)부터 확인합니다.
