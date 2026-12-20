---
type: dbms
title: "화일 목록과 다중 화일 처리"
weight: 40
toc: true
description: "상대 경로로 다음 페이지를 찾고 같은 STAGE의 두 파일을 합칩니다. 서로 다른 STAGE는 JOIN으로 비교합니다."
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[첫 실습](/kr/dbms/files/stage/quick-start/)의 `PLC_DATA`에
[part-02.csv](/assets/dbms/stage/part-02.csv)를 추가합니다. 첫 파일은 3행, 두 번째 파일은 2행입니다. 두 파일이 있는 같은 폴더를 계속
사용하며 ANALYST로 실행합니다.

## 한 페이지씩 목록 확인 {#pages}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| 페이지 | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

크기는 다운로드한 원본의 LF 줄바꿈 기준입니다. `LIST`는 본문을 읽지 않고 상대 경로 순으로 목록을 반환합니다. `LAST_MODIFIED`는 변경 시각이고
`VERSION`은 저장소가 제공할 때만 표시됩니다.

- `PREFIX`는 경로의 시작 문자열입니다. `*`를 붙이지 않습니다.
- `AFTER`에는 직전 페이지의 마지막 상대 경로를 넣습니다. 그 항목은 다음 결과에서 제외됩니다.
- `LIMIT`은 기본 1,000건, 최소 1건, 최대 10,000건입니다.

## 같은 STAGE의 행 합치기 {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

같은 두 파일을 `sources=` 목록으로 지정할 수도 있습니다. 로컬 디렉터리에서는 glob 패턴이 일치하는 모든 파일을 선택합니다. 아래 두 쿼리는 예제 파일만 있으면 각각 5를 반환합니다.

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

경로에 `=`가 들어가면 옵션과 구분하기 위해 `source=`를 사용합니다. 다음 예제는 `day=2026-12-20` 하위 폴더에도 첫 파일을 준비한 경우입니다.

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

한 입력 목록에 같은 파일을 두 번 넣거나, 서로 다른 STAGE 또는 STAGE와 직접 경로를 섞으면 오류가 발생합니다.
[형식·열 구성과 압축 조건](/kr/dbms/files/read/multiple-files/)도 함께 확인하세요.

## 두 STAGE의 값 비교 {#join}

[첫 실습에서 만든 보고서](/kr/dbms/files/stage/quick-start/#export)의 평균과 새 측정값을 비교합니다. 두 STAGE 모두 READ 권한이
필요합니다. 파일마다 `READ()`를 하나씩 열고 센서 이름으로 연결합니다.

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |
