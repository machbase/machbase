---
type: dbms
title: 여러 파일과 압축 파일 읽기
weight: 60
toc: true
description: 여러 파일을 한 번에 읽는 조건과 이름 기준 열 결합, glob 및 압축 입력의 차이를 확인합니다.
nextstep: files/read/remote-read
aliases:
  - /dbms/dfq/multiple-files/
  - /dbms-9.0/dfq/multiple-files/
---

{{< dbms_since "v9.0.0" >}}

오전과 오후 기록을 합칠 때는 **원본 위치**, **파일 형식**, **컬럼 구조**를 대조합니다.
세 조건을 모두 만족하면 Machbase 9.0 Standard Edition의 `READ` 한 번으로 일별 합계를 계산합니다.

| 두 파일의 관계 | 권장 방법 |
|---|---|
| 같은 헤더의 CSV 두 개 | [두 경로를 위치 인자로 전달](#two-csv) |
| 같은 이름의 CSV 열이 다른 순서로 등장 | `header=true`와 `union_by_name=true` 지정 |
| HTTP와 HTTPS, CSV와 JSON 등 서로 다른 입력 | [각각 조회한 뒤 UNION ALL](/kr/dbms/files/read/remote-read/#https-union) |
| 같은 날짜의 값이 파일 사이에서 중복 | 파일 출처와 업무 키 확인 후 필요한 행을 명시적으로 선택 |

여러 파일을 합치면 행도 모두 합쳐집니다. 서로 다른 파일에 같은 관측이 복제돼 있다면 합계도 중복됩니다.

## 입력 방식 선택 {#input-methods}

`READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')`는
[파일 목록](/kr/dbms/files/stage/listing/#contents)을 반환합니다. 로컬 파일의 행을 합치려면
`READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')`처럼 경로에 glob을 씁니다.

한 입력 목록의 모든 STAGE 경로는 같은 등록을 가리켜야 합니다. 직접 경로와 섞을 수 없습니다. 서로 다른 위치를 비교하려면 [각각 READ로 읽어 JOIN](/kr/dbms/files/stage/listing/#join)하세요.

| 경로 또는 URI | 단일 파일 | 위치 인자 여러 개 | `sources=` | 파일 탐색 |
|---|:---:|:---:|:---:|---|
| 일반 절대·상대 경로 | O | O | O | glob |
| [같은 STAGE](/kr/dbms/files/stage/listing/#combine) | O | O | O | 로컬 glob, S3 Parquet prefix |
| [`file://`](/kr/dbms/files/read/remote-read/file-http/#multi-file-uri) | O | O | O | — |
| [`http://`, `https://`](/kr/dbms/files/read/remote-read/file-http/#multi-http) | O | O | O | — |
| [`ftp://`, `ftps://`, `tftp://`](/kr/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | O | O | O | — |
| [`s3://`](/kr/dbms/files/read/remote-read/s3/#s3-list) | O | O | O | [Parquet prefix](/kr/dbms/files/read/remote-read/s3/#s3-parquet-prefix) |
| [사전 서명 HTTPS URL](/kr/dbms/files/read/remote-read/s3/#signed-list) | O | O | O | — |

**한 목록에는 같은 방식, 같은 포맷, 호환되는 스키마의 파일을 지정합니다.** 표에서 같은 줄에 있더라도 HTTP와 HTTPS, FTP와 FTPS는 서로 다른 방식입니다. 일반
경로와 file URI도 섞을 수 없습니다.

URI의 `*`는 파일 목록으로 확장되지 않습니다. 원격 파일의 물리 바이트를 읽는 RAW 조회에는 목록을 사용할 수 없습니다. [방식이나 포맷이 다른 파일 결합](/kr/dbms/files/read/remote-read/#https-union)

## CSV 두 개를 한 번에 읽기 {#two-csv}

[원격 파일 실습](/kr/dbms/files/read/remote-read/#multi-lab)의 `multi-1.csv`에는 ID 1, 2가, `multi-2.csv`에는 ID 3, 4가 있습니다. 두 파일 모두 첫 줄은 `id,v`입니다. 다음 두 SQL은 같은 결과를 반환합니다.

```sql
SELECT id, v
FROM READ(
    '/tmp/dfq-read-lab/files/multi-1.csv',
    '/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=/tmp/dfq-read-lab/files/multi-1.csv,/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;
```

| id | v |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |
| 4 | 40 |

두 방식 모두 네 행이며 v를 합하면 100입니다. 명시 목록은 지정한 순서로 처리합니다. 같은 경로를 두 번 지정하면 오류입니다. 서로 다른 파일에 있는 같은 값은 모두 유지하므로 중복 행도 집계에 포함됩니다. 표시 순서는
ORDER BY로 정하세요.

### 일반 경로에서 glob 사용하기

```sql
SELECT id, v FROM READ('/tmp/dfq-read-lab/files/multi-[12].csv', 'header=true') ORDER BY id;
```

`multi-[12].csv`는 두 파일만 선택합니다. `multi-*.csv`는 같은 디렉터리의 다른 실습 파일까지 포함할 수 있습니다.

### 기존 실습 데이터로 비교하기

[기본 실습 파일](/assets/dbms-9.0/dfq/samples.zip)을 `/srv/dfq`에 푼 경우에는 다음 세 문장을 비교합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-1.csv','/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-*.csv','union_by_name=true');
```

샘플 두 파일은 각각 5행이므로 집계는 10과 300입니다. 명시 목록은 입력 순서, glob은
준비한 정렬 순서를 사용합니다. 반환 표시 순서가 필요하면 바깥 ORDER BY를 지정합니다.
파일별 meta.source와 filename의 지원도 포맷별로 확인합니다.

## 포맷별 결합 규칙 {#format-rules}

| 포맷 | 여러 입력과 스키마 정책 |
|---|---|
| CSV/TSV | union_by_name으로 이름 기준 결합. 명시 타입과 누락 컬럼 정책 확인 |
| JSON/JSONL | 객체 키를 최초 등장 순서로 결합. type과 표본 범위 확인 |
| NPY/NPZ/HDF5 | 타입, shape, 선택 대상의 호환 조건 확인 |
| Parquet | 동일 선언 스키마 필요. union_by_name=true 미지원 |
| MCAP | 같은 토픽에서 선택한 메시지의 스키마와 필드 타입을 확인합니다. |
| LeRobot | root 하나. 여러 dataset root 결합 미지원 |

일반 다중 파일은 최대 4,096개, strong source 집합은 최대 256개이며 reader의 더 작은
한도가 우선합니다. 스키마가 호환되지 않을 때 임의로 열 이름을 재배열하거나 타입을 승격하지 않습니다.

## 외부 압축과 컨테이너 내부 압축

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv.gz',
 'compression=gzip','type.v=LONG','parallel=false');
```

CSV/TSV와 JSON/JSONL은 compression=auto/none/gzip/zstd를 사용합니다.
Parquet codec, NPZ member 압축, MCAP chunk 압축과 HDF5 filter는 각 컨테이너의 reader가
처리하며, 공통 compression=gzip을 무조건 붙이지 않습니다. NPY/NPZ의 외부 .gz wrapping은
지원하지 않습니다. 물리 stored raw와 source revision은 압축된 저장 바이트 기준입니다.

손상은 읽거나 해제한 범위에서 드러날 수 있습니다. LIMIT으로 일부를 성공적으로 읽었다고
전체 파일과 전체 member의 무결성을 확인한 것은 아닙니다.

## 여러 파일을 함께 검사하기

[VALIDATE COPY](/kr/dbms/sql/syntax/copy-syntax/#copy-from)로 여러 파일을 함께 검사하면 파일 간 중복도 확인할 수 있습니다.
`SOURCE_ROW`는 파일 간에 이어지지만 `START_LINE`은 파일마다 1부터 시작합니다.

`union_by_name`은 여러 파일의 **입력 열끼리** 맞춥니다. 적재문의 [`BY NAME`](/kr/dbms/sql/syntax/validate/#mapping)은 SELECT 결과 또는 파일의 열을 **대상 테이블의 열**에 맞춥니다.
