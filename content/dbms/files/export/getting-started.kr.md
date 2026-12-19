---
type: dbms
title: 첫 CSV 반출과 재조회
weight: 10
toc: true
description: 파일 저장 성공 여부를 확인하고, NULL과 0이 들어 있는 센서 자료를 기준으로 행 수와 평균을 대조합니다.
nextstep: files/export/local
aliases:
  - /dbms/dfe/getting-started/
  - /dbms-9.0/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

이 실습은 DB 서버의 `/srv/export/hello.csv`에 한 행을 쓴 뒤 읽어 보는 과정입니다.
첫 예제에는 별도 원본이 필요하지 않습니다. 다른 형식까지 확인하려면 먼저 아래 두 파일을 준비합니다.

| 내려받을 파일 | 압축을 풀었을 때 | 필요한 경우 |
|---|---|---|
| [실습 CSV](/assets/dbms-9.0/dfe/samples.zip) | `samples/mixed.csv`, `samples/events.csv` | NULL과 숫자 0 비교, 기기별 집계 |
| [실습 SQL과 Python](/assets/dbms-9.0/dfe/sql-examples.zip) | `sql/`, `python/`, `requirements.txt` | SQL 일괄 실행, 파일 8종 검증, 센서 배열 확인 |

## 서버에 실습 경로 준비 {#prepare-export}

Linux 서버에서 두 ZIP을 **같은 빈 디렉터리**에 풀고 해당 위치에서 다음 명령을 실행합니다.
`/srv/export`는 새 디렉터리여야 합니다. 권한이 없다면 관리자가 준비한 별도 경로로 모든 예제의
`/srv/export`를 바꿉니다. Windows는 드라이브 문자부터 지정한 [절대 경로](/kr/dbms/files/export/local/)를 사용하세요.

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

DB 서버를 실행한 OS 계정에 읽기와 쓰기 권한이 모두 있어야 합니다. 일반 DB 사용자는 디렉터리에 대한
[READ와 COPY 권한](/kr/dbms/files/export/operations/)도 필요합니다. 접속 방법은 [machsql로 파일 조회](/kr/dbms/files/read/getting-started/)를 참고하세요.

> 본문을 따라 직접 실행하거나 SQL 스크립트를 실행하세요. 두 방법이 같은 파일을 생성하기 때문에
> 그대로 연달아 실행하면 `DESTINATION_EXISTS` 오류가 발생합니다.

센서 배열 실습에는 CSV 입력 파일이 필요하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms/files/export/#array-lab)에서 SQL과 Python 예제만 내려받아 별도의 빈 디렉터리에서
시작하세요.

## 한 행 저장하고 읽기

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

machsql에 `1 row(s) saved.`가 표시되고 재조회하면 4659가 나옵니다. 같은 경로로 COPY를 반복하면 `DESTINATION_EXISTS`가 발생합니다.
새 파일명을 사용하세요.

## mixed.csv 확인하기

다른 파일 형식으로 변환해도 **결측값과 실제 0**이 구별되는지 확인합니다.
`mixed.csv`에서 두 번째 측정은 누락됐고 네 번째 측정은 0입니다.

```csv
id,v
1,10
2,NULL
3,20
4,0
```

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| 결과 열 | 값 | 계산 근거 |
|---|---:|---|
| `rows_total` | 4 | `COUNT(*)`는 네 행 전체 |
| `rows_valid` | 3 | `COUNT(v)`는 NULL을 제외한 세 값 |
| `sum_v` | 30 | 10 + 20 + 0 |
| `avg_v` | 10 | 30 ÷ 3 |

다른 형식으로 저장한 뒤에도 이 네 값을 비교합니다.
0을 결측으로 잘못 처리하면 합계는 30으로 같아도 분모가 2가 되어 평균이 15로 바뀝니다.

## 전체 실습 실행하기

[다운로드 묶음](/assets/dbms-9.0/dfe/sql-examples.zip)의 `sql/` 안에서 목적에 맞는 파일을 선택합니다.
표준 경로를 바꿨다면 스크립트도 같은 경로로 맞추세요. 01~05를 순서대로 실행하려면
전용 실습 DB와 로컬 출력 파일이 없는 디렉터리에서 시작합니다.

| 파일 | 작업 | 실행 전 확인 |
|---|---|---|
| 01~02 | 한 행 저장, TSV 상위 2행 | `hello.csv`와 `top2.tsv`가 없어야 함 |
| 03~04 | 형식 8종 출력, 포맷 간 변환 | Parquet와 HDF5 지원, `mixed.csv` 준비 |
| 05 | 기기별 집계와 태그 추출 | `dfe_events`와 `dfe_sensor` 이름을 사용하지 않는 DB |
| 06~07 | S3와 HTTPS PUT | 실제 업로드 주소로 변경. `dfe_events`가 있는 상태에서 실행 |
| 08~09 | 관리자 권한 설정·회수와 오류 재현 | 필요한 문장만 개별 실행 |
| 10~13 | 배열 전체의 반출·복원과 오류 확인 | [독립된 배열 실습](/kr/dbms/files/export/#array-lab) 참조 |

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [로컬 파일과 file URI](/kr/dbms/files/export/local/) · [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/) · [테이블 데이터 추출과 분석 결과 저장](/kr/dbms/files/export/table-export/)
