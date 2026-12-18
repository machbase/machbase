---
type: dbms-v2
title: 파일 조회와 반출
weight: 80
toc: true
description: 테이블을 만들기 전 원본을 읽거나, 필요한 행만 변환해 저장하거나, 조회 결과를 다른 프로그램에 전달합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "file" >}}

| 용도 | SQL | 실습 |
|---|---|---|
| 파일의 타입과 컬럼 확인 | [READ](/kr/dbms-v2/sql/syntax/read-syntax/) | [CSV 첫 조회](/kr/dbms-v2/getting-started/first-file/) |
| 테이블에 직접 저장 | [COPY FROM FILE](/kr/dbms-v2/sql/syntax/copy-syntax/#copy-from) | [열 이름으로 매핑](/kr/dbms-v2/ingestion/copy/) |
| 특정 행만 저장 | [INSERT SELECT](/kr/dbms-v2/sql/syntax/dml-syntax/#insert-select) | [조건과 별칭 사용](/kr/dbms-v2/ingestion/transform/) |
| 결과를 다른 프로그램에 전달 | [COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/#copy-to) | [분석용 파일 생성](/kr/dbms-v2/files/export/getting-started/) |

## 파일의 위치와 형식

{{< v2-cards >}}
files/read/formats|읽기 형식 선택|CSV·JSON·Parquet부터 로봇의 MCAP·LeRobot까지
files/export/formats|저장 형식 선택|다시 읽을 수 있는 타입과 원소별 저장 방법
files/read/remote-read|원격 파일 조회|HTTP, S3, FTP와 여러 입력 파일
files/export/conversion|형식 변환|필요한 열을 골라 파일에서 파일로 전달
{{< /v2-cards >}}

READ의 위치 인자, SQL 옵션 문자열, 사용자 권한은 각각 별개입니다.
[같은 프로토콜의 파일 목록](/kr/dbms-v2/files/read/multiple-files/)과 [원격 읽기 권한](/kr/dbms-v2/files/read/operations/)부터 확인합니다.
