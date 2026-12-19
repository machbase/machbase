---
type: dbms
title: 서버 파일과 file URI로 저장
weight: 30
toc: true
description: 로컬 절대 경로와 file URI의 차이를 익히고 측정값이 큰 두 건을 TSV로 저장합니다.
nextstep: files/export/formats/tsv
aliases:
  - /dbms/dfe/local/
  - /dbms-9.0/dfe/local/
---

{{< dbms_since "v9.0.0" >}}

상대경로는 서버 프로세스의 작업 디렉터리를 기준으로 해석합니다. 부모 디렉터리를 먼저 만들고 절대경로를 사용하세요. 서버 실행 계정에 쓰기 권한이 필요합니다.

```text
/srv/export/top2.tsv
file:///srv/export/top2.tsv
file:///C:/export/top2.tsv
file:///C:/daily%20reports/top2.tsv
```

Unix에서 처음 두 경로는 같은 파일입니다. URI에서 공백은 %20으로 인코딩합니다. 마지막 두 예는 Windows 경로입니다.

같은 파일을 경로와 URI로 각각 내보내려 하면 두 번째 요청은 기존 파일과 충돌합니다.
[저장 모드](/kr/dbms/files/export/syntax/#create-or-replace)를 확인하고 테스트마다 새 경로를 사용하세요.

## 가장 큰 값 두 개 저장하기

[시작하기](/kr/dbms/files/export/getting-started/) · [02-local.sql](/assets/dbms-9.0/dfe/sql/02-local.sql)

`mixed.csv`에는 측정값 10, NULL, 20, 0이 있습니다. NULL을 제외하고 큰 값 순서로 두 행을 선택합니다.
`reading`이 출력 헤더가 되므로 재조회할 때 `type.reading=LONG`으로 지정합니다.

```sql
COPY (
    SELECT id, v AS reading FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    WHERE v IS NOT NULL
    ORDER BY v DESC, id LIMIT 2
)
TO FILE 'file:///srv/export/top2.tsv'
FORMAT TSV;

SELECT id, reading FROM READ('/srv/export/top2.tsv', 'format=tsv',
    'header=true', 'type.id=LONG', 'type.reading=LONG') ORDER BY reading DESC;
```

| id | reading |
|---:|---:|
| 3 | 20 |
| 1 | 10 |

COPY는 부모 디렉터리에서 임시 파일을 완성한 뒤 최종 이름으로 저장합니다. 동시에 같은
이름으로 생성하면 한 건만 성공하며 기존 파일은 보존됩니다.
