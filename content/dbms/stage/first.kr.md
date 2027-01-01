---
type: dbms
title: "첫 실습 · 내 CSV 만들기"
weight: 1
toc: true
description: "테이블과 서버 폴더를 준비하지 않고 42를 파일로 저장한 뒤 다시 읽습니다."
nextstep: stage/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Standard에 일반 계정으로 접속하세요. 다음 실습까지 이어서 하려면 USER1을 사용합니다. `@~`는 로그인한 계정의 개인 공간입니다. DB 서버가 파일을 관리합니다.

## 1. 빈 공간 확인 {#check}

```sql
SELECT * FROM '@~/' ORDER BY RELATIVE_PATH;
```

처음에는 0행입니다. `part-01.csv`나 `archive/`가 이미 있으면 실습 전용 계정을 사용하세요. 같은 파일명으로 다시 저장하면 기존 파일을 보호하기 위해 실패합니다.

## 2. 한 행을 저장하고 읽기 {#read}

[10-personal.sql](/assets/dbms/stage/10-personal.sql)

```sql
COPY (SELECT CAST(42 AS LONG) AS ID)
TO FILE '@~/part-01.csv' FORMAT CSV;

SELECT ID FROM READ('@~/part-01.csv', 'header=true');
```

| ID |
|---:|
| 42 |

`COPY`는 조회 결과에 열 이름을 붙여 CSV로 저장합니다. `header=true`는 첫 줄을 열 이름으로 읽습니다. 폴더 경로로는 목록을, 파일 경로로는 데이터를 확인하세요.

[파일을 archive로 옮기기](/kr/dbms/stage/personal/) · [CSV를 Parquet로 변환하기](/kr/dbms/files/#personal)

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/)
