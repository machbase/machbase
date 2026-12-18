---
type: dbms-v2
title: 출력 파일 형식
weight: 40
toc: true
original: /kr/dbms/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

기본 예제는 `mixed.csv`를 서로 다른 파일로 저장합니다. 결과를 읽을 도구에 맞춰 포맷을 선택하세요.

| 포맷 | 구조와 용도 | 0행 |
| --- | --- | --- |
| [CSV](/kr/dbms-v2/files/export/formats/csv/) | 헤더와 쉼표 구분 필드로 스프레드시트와 교환 | 헤더만 저장 |
| [TSV](/kr/dbms-v2/files/export/formats/tsv/) | 명령줄 도구용 헤더 포함 탭 구분 텍스트 | 헤더만 저장 |
| [JSON](/kr/dbms-v2/files/export/formats/json/) | 문서 전체를 읽는 JSON 도구용 객체 배열 하나 | `[]` + LF |
| [JSONL](/kr/dbms-v2/files/export/formats/jsonl/) | 한 줄에 한 객체씩 순차 처리 | 0바이트 |
| [PARQUET](/kr/dbms-v2/files/export/formats/parquet/) | 분석용 타입 정보와 Zstd 압축을 갖춘 컬럼 저장 | 스키마만 저장 |
| [NPY](/kr/dbms-v2/files/export/formats/npy/) | 행마다 레코드 하나인 little-endian C 순서의 구조화 배열 | shape (0,) |
| [NPZ](/kr/dbms-v2/files/export/formats/npz/) | 컬럼별 NPY를 DEFLATE로 압축한 ZIP 파일 | 빈 배열 |
| [HDF5](/kr/dbms-v2/files/export/formats/hdf5/) | 루트 그룹에 공통 행 차원을 가진 청크 단위 무압축 데이터셋 | 빈 데이터셋 |

## 숫자 배열 저장과 복원 {#array-formats}

| 포맷 | 배열을 저장하는 방식 | READ 설정 |
|---|---|---|
| [CSV](/kr/dbms-v2/files/export/formats/csv/#array-export), [TSV](/kr/dbms-v2/files/export/formats/tsv/#array-export) | 인용된 JSON 배열 | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](/kr/dbms-v2/files/export/formats/json/#array-export), [JSONL](/kr/dbms-v2/files/export/formats/jsonl/#array-export) | JSON 배열 | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](/kr/dbms-v2/files/export/formats/parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](/kr/dbms-v2/files/export/formats/hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](/kr/dbms-v2/files/export/formats/npy/#array-export) | 구조화 배열과 길이 | `format=npy` |
| [NPZ](/kr/dbms-v2/files/export/formats/npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

[센서 예제](/kr/dbms-v2/files/export/types/#sensor-example)의 `a DOUBLE[3]`을 기준으로 합니다. 바이너리 포맷 4종은 정수의 부호와 16·32·64비트 폭, 실수의
32·64비트 폭, 선언 상한을 저장합니다.
텍스트 포맷은 실제 길이만으로 원래 상한을 알 수 없으므로 READ에서 타입과 상한을 지정하세요.

## 8개 파일 확인하기

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

03-formats.sql을 한 번 실행합니다. 서버에서 예제 압축을 푼 경로로 이동해 Python 환경을 준비하고 검증합니다. 각 줄의 끝은 `4 3 30 10.0`입니다.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

[데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)

## 저장 오류 확인하기

8개 포맷 모두 컬럼 이름이 고유해야 합니다. 다음 예제는 INVALID_OPTION으로 실패합니다. 두 번째 별칭을 reading으로 바꿔 다시 실행하세요.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
