---
type: dbms-v2
title: 파일 반출 · 로컬 파일과 file URI
weight: 30
toc: true
original: /kr/dbms/dfe/local/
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

## 가장 큰 값 두 개 저장하기

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [02-local.sql](/assets/dbms-9.0/dfe/sql/02-local.sql)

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

결과는 (3, 20)과 (1, 10)입니다. 별칭 reading이 헤더가 됩니다. COPY는 부모 디렉터리에서 임시 파일을 완성한 뒤 최종 이름으로 저장합니다. 동시에 같은
이름으로 생성하면 한 건만 성공하며 기존 파일은 보존됩니다.
