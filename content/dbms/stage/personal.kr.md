---
type: dbms
title: "개인 공간 · USER STAGE"
weight: 3
toc: true
description: "@~의 파일을 폴더로 옮기고 논리 DB 전환과 개인 공간의 관계를 확인합니다."
nextstep: stage/internal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/)

[첫 실습](/kr/dbms/stage/first/)에서 만든 파일을 같은 계정으로 옮깁니다. 명령의 대상은 `@~`, 파일 경로는 작은따옴표로 감싼 문자열입니다.

[11-archive.sql](/assets/dbms/stage/11-archive.sql)

```sql
ALTER STAGE @~ ADD DIRECTORY 'archive';
ALTER STAGE @~ RENAME FILE 'part-01.csv' TO 'archive/part-01.csv';

SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/archive/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| archive/part-01.csv | 8 |

반환 경로는 루트 기준입니다. 다시 읽을 때는 `@~/` 뒤에 그 경로를 한 번만 붙입니다.

```sql
SELECT ID FROM READ('@~/archive/part-01.csv', 'header=true');
```

## 계정과 DB를 바꾸면 {#scope}

- 같은 계정은 인스턴스에 개인 공간이 하나입니다. 처음 사용할 때 저장 경로가 만들어집니다. 접근 가능한 다른 DB로 `USE`한 뒤에도 위 쿼리의 결과는 42입니다.
- USER2로 접속하면 `@~`는 USER2의 공간입니다. SYS의 개인 공간도 공유할 수 없습니다. 공유할 파일만 [Internal](/kr/dbms/stage/internal/)로 복사하세요.
- 파일과 하위 폴더는 관리할 수 있습니다. 개인 공간 자체의 생성·삭제·이름 변경·모드 변경·권한 부여와 영구 뷰의 개인 경로 참조는 지원하지 않습니다.
