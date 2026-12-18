---
type: dbms-v2
title: 파일 반출 · 시작하기
weight: 10
toc: true
original: /kr/dbms/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

[실습 CSV 파일](/assets/dbms-9.0/dfe/samples.zip) · [SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)

DB 서버에서 두 압축 파일을 같은 위치에 풉니다. 빈 실습 디렉터리를 만들 권한이 있는 서버 실행 계정으로 압축을 푼 위치에서 다음을 실행합니다. Windows에서는
절대경로를 변경하세요.

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

매번 새 디렉터리를 사용합니다. 일반 DB 사용자는 디렉터리에 READ와 COPY 권한이 필요합니다. 권한 설정은 다음 절을 참고하세요. [권한과 운영](/kr/dbms-v2/files/export/operations/)

센서 배열 실습에는 CSV 입력 파일이 필요하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms-v2/files/export/#array-lab)에서 SQL과 Python 예제만 내려받아 별도의 빈 디렉터리에서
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

기대 결과는 **4, 3, 30, 10**입니다. COUNT(v)와 AVG(v)는 NULL을 제외하고 0은 포함합니다. 각 포맷을 다시 읽을 때 이 네 값을 비교합니다.

## 전체 실습 실행하기

새 테스트 DB에서 본문 예제와 중복되지 않게 SQL 파일 01~05를 순서대로 실행합니다. 05는 `dfe_events`와 `dfe_sensor` 테이블을 만듭니다.
06~07은 원격 주소를 수정한 뒤 실행합니다. 08(SYS 권한 관리)과 09(오류 재현)는 필요한 문장만 골라 실행합니다.

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [로컬 파일과 file URI](/kr/dbms-v2/files/export/local/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/) · [테이블 데이터 추출과 분석 결과 저장](/kr/dbms-v2/files/export/table-export/)
