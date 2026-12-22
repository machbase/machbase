---
type: dbms
title: 파일 구조와 반환 컬럼 확인
weight: 20
toc: true
description: DESC에서 원본 구조를 찾고, 선택한 데이터셋의 SQL 컬럼과 지원 작업을 확인합니다.
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/inspect/
  - /dbms-9.0/dfq/inspect/
---

{{< dbms_since "v9.0.0" >}}

장비 한 대가 여러 센서의 시계열을 HDF5 하나에 기록했다고 가정합니다.
먼저 파일 안에서 데이터를 꺼낼 **대상**을 고른 뒤, SQL에서 쓸 **컬럼 이름과 타입**을 확인합니다.
[기본 실습 파일](/assets/dbms-9.0/dfq/samples.zip)을 DB 서버의 `/srv/dfq`에 준비하세요.

{{< dbms-path "READ 탐색 흐름" "DESC로 구조 확인" "target·경로 선택" "view=columns" "SELECT로 값 확인" >}}

| 알고 싶은 것 | 탐색 방법 | 다음 행동 |
|---|---|---|
| 파일 안의 어느 부분을 읽을까? | `DESC` 또는 `mode=list` | 이름과 대소문자를 그대로 복사 |
| 실제로 어떤 열을 받을까? | `mode=inspect`, `view=columns` | 입력의 원래 타입과 SQL 결과 타입을 비교 |
| 예상한 행이 빠진 이유는? | `mode=inspect`, `view=rejects` | [문제 레코드](/kr/dbms/files/read/troubleshooting/#csv-rejected-row)의 시작 줄 확인 |

## DESC와 도움말

`DESC STAGE SYS.PLC_DATA`는 등록과 권한, `DESC '@SYS.PLC_DATA/'`는
[목록의 5개 컬럼](/kr/dbms/files/stage/listing/#describe), `DESC '@SYS.PLC_DATA/part-01.csv'`는 파일 안의 컬럼을
설명합니다. `mode=list`는 파일 내부의 조회 대상을 찾을 때 씁니다.

공유 뷰에서 DESCRIBE가 반환한 예제 SQL을 실행할 때는 `@SYS.PLC_DATA/…`의 소유자까지 유지하세요. [STAGE 경로 해석](/kr/dbms/files/stage/#path)에서 같은 이름이 다른 파일을 가리킬 수 있는 이유를 확인합니다.

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/arrays.npz';
DESC '/srv/dfq/sensor.h5';
DESC '/srv/dfq/lerobot/v30';
HELP READ;
HELP READ CSV;
HELP READ SQL;
```

HELP는 machsql의 정적 도움말입니다. 파일을 열어 검사하지 않으며 서버의 실제 지원 여부를
대신하지 않습니다. DESC는 서버의 파일 접근 권한과 reader를 사용해 실제 구조를 읽습니다.
파일 설명에는 FILE, SOURCE MAP, STRUCTURE, COLUMNS, HELP, NOTES 등의 정보가 표시됩니다.

```text
파일/데이터셋
 ├─ NPZ: main.npy → array=main
 ├─ HDF5: /records → dataset=/records
 │         /table → group=/table
 └─ LeRobot: data → target=steps
              meta → target=episodes / tasks
              미디어 참조 → target=media
```

LeRobot의 `[reference; not opened]`는 미디어 파일을 실제로 읽어 확인했다는 뜻이 아닙니다.
DESC는 dataset의 선언과 이미 연 metadata/data의 연결을 보여 줍니다.

| 원본 | 구조에서 찾을 값 | 선택한 뒤의 실습 |
|---|---|---|
| `arrays.npz` | `main.npy` | [`array=main`으로 한 배열 선택](/kr/dbms/files/read/formats/npz/#example-1) |
| `sensor.h5` | `/records` 또는 `/table` | [데이터셋과 그룹 선택](/kr/dbms/files/read/formats/hdf5/) |
| `lerobot/v30` | `steps`, `episodes`, `tasks`, `media` | [실행 단계와 미디어 참조 확인](/kr/dbms/files/read/formats/lerobot/) |

## 목적별 탐색

| 목적 | 호출 옵션 | 확인할 내용 |
|---|---|---|
| 조회 대상 목록 | mode=list | 정확한 target ID와 capability 및 이유 |
| 논리 구조 | mode=schema | 원본 타입, 필드, shape와 SQL 표현 |
| SQL 결과 컬럼 | mode=inspect, view=columns | COLUMN_NAME, SQL_TYPE, 크기, NULLABLE |
| 선언 필드 경로 | mode=inspect, view=fields | 원래 경로, 지원 여부, 재조회 SQL |
| 적용 가능한 옵션 | mode=inspect, view=options | 기본값과 허용값 |
| 유효 설정 | mode=inspect, view=option_values | 현재 호출에 적용한 설정 |
| 읽기 진단 | mode=inspect, view=diagnostics | 미지원과 부분 탐색의 이유 |
| 반환 가능한 target | mode=inspect, view=targets | target 이름과 종류, 기본 대상 여부 |
| 작업별 지원 여부 | mode=inspect, view=capabilities | 작업마다 STATUS와 미지원 이유 |
| 파일 설명 | mode=inspect, view=describe | DESC와 같은 내용을 구조화해 반환 |
| 화면용 설명 | mode=inspect, view=describe_text | SOURCE MAP을 포함한 설명 텍스트 한 컬럼 |
| 포맷 내부 구조 | mode=inspect, view=structure | 해당 reader가 제공하는 내부 구조 전체 |
| 건너뛴 행 | mode=inspect, view=rejects | `on_error=skip`으로 제외한 행과 이유 |
| 참조 재조회 작업 | mode=inspect, view=ref_operations | `_REFS`로 할 수 있는 작업과 예제 SQL |

포맷 전용 view도 있습니다. NPZ는 `view=arrays`로 배열 목록을, HDF5는 `view=datasets`로
dataset과 group 목록을 봅니다.

어떤 view와 작업을 쓸 수 있는지는 포맷마다 다릅니다. 적용 가능한 옵션은 `view=options`로,
작업별 지원 여부는 `view=capabilities`로 확인합니다.

```sql
SELECT * FROM READ('/srv/dfq/sensor.csv','mode=list');
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.csv',
 'mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
SELECT * FROM READ('/srv/dfq/arrays.npz','mode=inspect','view=arrays');
SELECT DATASET,KIND,DTYPE,SHAPE FROM READ('/srv/dfq/sensor.h5',
 'mode=inspect','view=datasets');
```

`mode=list`의 `ROW_COUNT`가 NULL이면 행 수가 아직 확인되지 않은 상태입니다. 빈 결과의 행 수 0과 구분합니다.

- READABLE과 작업별 capability를 함께 확인합니다. `unknown`을 지원으로 해석하지 않습니다.
- 이후 조회에는 목록이 돌려준 target과 경로를 그대로 사용합니다. 이름과 대소문자, 슬래시를
  임의로 바꾸지 않습니다.

## 선택 옵션을 유지한 컬럼 확인

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

이 결과는 `/records` 데이터셋을 기준으로 합니다. `group=/table`을 선택하면
그룹 바로 아래의 데이터셋을 각각 열로 읽기 때문에 결과 열이 달라질 수 있습니다.
실제 조회와 동일한 `target`, 경로, `project.*`와 `type.*`를 유지한 채 확인하세요.

바깥 SELECT의 집계나 표현식이 만든 컬럼은 이 방법으로 확인할 수 없습니다. JDBC 메타데이터나
`SQLDescribeCol` 같은 클라이언트 API를 사용합니다.

`view=structure`는 reader가 제공할 때만 동작합니다. 모든 포맷에 통하는 일반 구조 조회로
사용하지 마십시오. HDF5에서 내부 구조와 파일 설명을 어떻게 구분하는지는
[HDF5](/kr/dbms/files/read/formats/hdf5/)에 있습니다.
