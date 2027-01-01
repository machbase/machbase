---
type: dbms
toc: true
title: 첫 CSV를 테이블 생성 없이 조회하기
weight: 34
description: 행을 저장하기 전에 파일의 열, 숫자 타입, 필터 결과를 확인합니다.
nextstep: ingestion/validate-load
---

{{< dbms_since "v9.0.0" >}} 이 실습은 Standard Edition에서 DB 서버가 읽을 수 있는 CSV 파일로 진행합니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/)

서버에 파일을 놓을 수 없다면 [개인 공간에서 첫 CSV 만들기](/kr/dbms/stage/first/)로 시작하세요.

## 1. 서버에 파일 준비

[작은 CSV 파일](/assets/dbms/start/sensor.csv)을 내려받아 서버가 읽을 수 있는 경로에 둡니다.
아래의 `/srv/dfq/sensor.csv`는 **DB 서버**의 경로입니다.
서버와 SQL 클라이언트가 다른 컴퓨터라면 클라이언트의 다운로드 폴더는 서버에서 보이지 않습니다.
[읽기 권한](/kr/dbms/files/read/operations/#load-access)도 확인하세요.

```csv
id,v,label,day
1,10,sensor-1,2026-11-01
2,20,sensor-2,2026-11-01
3,30,sensor-3,2026-11-01
4,40,sensor-4,2026-11-01
5,50,sensor-5,2026-11-01
```

## 2. 수치가 30 이상인 행 선택

[실행 SQL](/assets/dbms/start/first-file.sql)의 경로를 실제 파일로 바꾸세요.

```sql
SELECT id, v
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30
ORDER BY id;
```

| id | v |
|---:|---:|
| 3 | 30 |
| 4 | 40 |
| 5 | 50 |

`header=true`는 첫 줄을 열 이름으로 읽고, `type.v=LONG`은 숫자로 비교하도록 정합니다.
기존 DB의 테이블에 추가된 행은 없습니다.

## 다음 작업

| 하려는 일 | 다음 문서 |
|---|---|
| 파일을 계속 조회 | [여러 파일과 경로](/kr/dbms/files/read/multiple-files/) |
| 불량 레코드를 찾아 수정 | [적재 전 검증](/kr/dbms/ingestion/validate-load/) |
| 테이블로 적재 | [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) |
| 결과를 다른 포맷으로 저장 | [파일 형식 변환](/kr/dbms/files/export/conversion/) |
