---
type: dbms-v2
title: 파일 반출 · COPY TO
weight: 20
toc: true
original: /kr/dbms/dfe/
---

{{< dbms_since "v9.0.0" >}}

DFE(Direct File Export)는 SELECT 결과를 파일 또는 객체 하나로 저장합니다. COPY로 테이블, 뷰, 집계 결과 또는 다른 파일에서 읽은 행을 내보낼 수 있습니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

Linux, macOS, Windows의 Standard Edition에서 지원합니다. Parquet 출력에는 Arrow, HDF5 출력에는 HDF5 라이브러리, 원격 저장에는
libcurl이 포함된 빌드가 필요합니다.

첫 파일은 13.1에서 만듭니다. CSV를 Parquet으로 변환하려면 13.8, DB에 있는 데이터를 추출하려면 13.9를 참고하세요.

## 구성

- [시작하기](/kr/dbms-v2/files/export/getting-started/)
- [COPY 기본 문법과 저장 모드](/kr/dbms-v2/files/export/syntax/)
- [로컬 파일과 file URI](/kr/dbms-v2/files/export/local/)
- [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/)
- [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
- [S3 객체 저장](/kr/dbms-v2/files/export/s3/)
- [HTTPS PUT](/kr/dbms-v2/files/export/https/)
- [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)
- [테이블 데이터 추출과 분석 결과 저장](/kr/dbms-v2/files/export/table-export/)
- [애플리케이션에서 COPY 실행하기](/kr/dbms-v2/files/export/clients/)
- [권한과 운영](/kr/dbms-v2/files/export/operations/)
- [문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/)

[실습 CSV 파일](/assets/dbms-9.0/dfe/samples.zip) · [SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/kr/dbms-v2/files/read/) · [COPY SQL](/kr/dbms-v2/sql/syntax/copy-syntax/)

## 숫자 배열 저장과 복원 {#array-lab}

[SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)를 풀고 DB 서버의 비어 있는 `/srv/export`에 쓰기 권한을
준비합니다. 실습 전용 DB에서 `DOC_SENSOR`와 `DOC_DEC` 이름이 비어 있는지 확인하세요.

1. [10-array-export.sql](/assets/dbms-9.0/dfe/sql/10-array-export.sql)로 [센서 배열](/kr/dbms-v2/files/export/types/#sensor-example)을 8개 포맷으로 저장합니다. 스크립트 마지막에 실습 테이블을 삭제합니다.
2. [11-array-read.sql](/assets/dbms-9.0/dfe/sql/11-array-read.sql)로 각 파일을 읽고 배열 길이가 ID 순서로 3, 0, NULL, 2인지 확인합니다.
3. [12-array-conversion.sql](/assets/dbms-9.0/dfe/sql/12-array-conversion.sql)로 [파일 3개를 변환](/kr/dbms-v2/files/export/conversion/#convert-array)합니다. 아래 명령은 압축을 푼 디렉터리에서 실행합니다. 11개 파일 각각에 `OK`가 표시됩니다.

```bash
python3 -m pip install -r requirements.txt
python3 python/verify_arrays.py /srv/export
```

오류 예제는 [13-array-errors.sql](/kr/dbms-v2/files/export/troubleshooting/#array-errors)에서 한 문장씩 실행합니다. 재실행할 때는 새 출력 경로를 사용하세요.
