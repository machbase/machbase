---
type: dbms
title: 출력 파일 형식과 검증
weight: 40
toc: true
description: 여덟 종류의 출력 구조와 빈 결과를 비교하고 같은 센서 파일로 SQL과 Python의 집계 결과를 확인합니다.
nextstep: files/export/types
aliases:
  - /dbms/dfe/formats/
  - /dbms-9.0/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

**출력 파일 형식**은 조회 결과의 열 이름과 타입, 값을 파일에 기록하는 방식을 정합니다. CSV는 행을 텍스트로
전달하므로 읽는 쪽에서 숫자와 시각의 해석 규칙을 맞춰야 합니다. Parquet는 열별로 데이터를 저장하며 타입 정보를
함께 전달합니다.

장비 보고서에 들어 있는 **실측 0과 NULL**, **날짜와 시각**, **숫자 배열의 길이**가
다시 읽을 때도 유지되어야 합니다. 결과를 받을 도구와 필요한 정보를 함께 고려하세요.

| 결과를 사용할 방식 | 우선 검토할 형식 |
|---|---|
| 행과 열을 텍스트로 점검 | CSV, TSV. 구분자와 인용 규칙을 먼저 확인 |
| 웹 서비스에 한 문서 전송 / 한 줄씩 순차 처리 | 문서 전체는 JSON, 레코드별 처리는 JSONL |
| SQL NULL과 고정소수점 보존 | Parquet. 읽는 환경에 Arrow 지원 필요 |
| Python 분석에서 한 배열 / 열별 배열 | 단일 구조화 배열은 NPY, 컬럼별 NPY 묶음은 NPZ |
| 데이터셋별 숫자 파형과 유효성 보관 | HDF5. 배열의 마스크와 실제 길이 확인 |

## 결과가 0행인 경우 {#empty-output}

정상적으로 완료돼도 대상이 비어 있을 수 있습니다. `No row saved.` 이후 파일이 생기는 것은 정상입니다.
아래 표에서 해당 형식의 빈 출력과 비교하세요.

| 포맷 | 구조와 용도 | 0행 |
| --- | --- | --- |
| [CSV](/kr/dbms/files/export/formats/csv/) | 헤더와 쉼표 구분 필드로 스프레드시트와 교환 | 헤더만 저장 |
| [TSV](/kr/dbms/files/export/formats/tsv/) | 명령줄 도구용 헤더 포함 탭 구분 텍스트 | 헤더만 저장 |
| [JSON](/kr/dbms/files/export/formats/json/) | 문서 전체를 읽는 JSON 도구용 객체 배열 하나 | `[]` + LF |
| [JSONL](/kr/dbms/files/export/formats/jsonl/) | 한 줄에 한 객체씩 순차 처리 | 0바이트 |
| [Parquet](/kr/dbms/files/export/formats/parquet/) | 분석용 타입 정보와 Zstd 압축을 갖춘 컬럼 저장 | 스키마만 저장 |
| [NPY](/kr/dbms/files/export/formats/npy/) | 행마다 레코드 하나인 little-endian C 순서의 구조화 배열 | shape (0,) |
| [NPZ](/kr/dbms/files/export/formats/npz/) | 컬럼별 NPY를 DEFLATE로 압축한 ZIP 파일 | 빈 배열 |
| [HDF5](/kr/dbms/files/export/formats/hdf5/) | 루트 그룹에 공통 행 차원을 가진 청크 단위 무압축 데이터셋 | 빈 데이터셋 |

## 숫자 배열 저장과 복원 {#array-formats}

| 포맷 | 배열을 저장하는 방식 | READ 설정 |
|---|---|---|
| [CSV](/kr/dbms/files/export/formats/csv/#array-export), [TSV](/kr/dbms/files/export/formats/tsv/#array-export) | 인용된 JSON 배열 | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](/kr/dbms/files/export/formats/json/#array-export), [JSONL](/kr/dbms/files/export/formats/jsonl/#array-export) | JSON 배열 | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](/kr/dbms/files/export/formats/parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](/kr/dbms/files/export/formats/hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](/kr/dbms/files/export/formats/npy/#array-export) | 구조화 배열과 길이 | `format=npy` |
| [NPZ](/kr/dbms/files/export/formats/npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

[센서 예제](/kr/dbms/files/export/types/#sensor-example)의 `a DOUBLE[3]`을 기준으로 합니다. 바이너리 포맷 4종은 정수의 부호와 16·32·64비트 폭, 실수의
32·64비트 폭, 선언 상한을 저장합니다.
텍스트 포맷은 실제 길이만으로 원래 상한을 알 수 없으므로 READ에서 타입과 상한을 지정하세요.

## 8개 파일 확인하기

`mixed.csv`를 서로 다른 형식으로 저장한 뒤 모두 Python으로 읽습니다. [센서 배열](/kr/dbms/files/export/#array-lab)을 저장한
`sensor.*` 파일과 달리, 이 예제는 `id`와 `v` 두 **스칼라 열**이 들어 있는 `out.*` 파일을 사용합니다.

[시작하기](/kr/dbms/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

[예제 묶음](/assets/dbms-9.0/dfe/sql-examples.zip)에서 `03-formats.sql`을 한 번 실행합니다. 형식별 페이지에서 이미 만든 출력 파일과 이름이 겹치지 않도록
비어 있는 실습 경로를 사용합니다. 서버에서 예제 압축을 푼 경로로 이동해 다음 명령을 실행합니다.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

여덟 형식의 각 줄이 `4 3 30 10.0`으로 끝나야 합니다.
전체 네 행 중 ID 2의 측정값은 NULL이라 세 값만 집계하고, ID 4의 값 0은 평균에 포함합니다.
건수는 같고 평균만 달라진다면 [데이터 타입과 NULL 처리](/kr/dbms/files/export/types/)를 확인하세요.

## 저장 오류 확인하기

8개 포맷 모두 컬럼 이름이 고유해야 합니다. 다음 예제는 INVALID_OPTION으로 실패합니다. 두 번째 별칭을 reading으로 바꿔 다시 실행하세요.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
