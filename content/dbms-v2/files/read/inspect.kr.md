---
type: dbms-v2
title: 파일 구조와 컬럼 확인하기
weight: 20
toc: true
original: /kr/dbms/dfq/inspect/
---

{{< dbms_since "v9.0.0" >}}

파일을 처음 받았을 때는 내부 대상과 실제 반환 컬럼을 먼저 확인합니다.

## DESC와 도움말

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

`mode=list`의 `ROW_COUNT`가 NULL이면 행 수를 빠르게 확정하지 못했다는 뜻입니다. 행이 없다는
뜻이 아닙니다.

- READABLE과 작업별 capability를 함께 확인합니다. `unknown`을 지원으로 해석하지 않습니다.
- 이후 조회에는 목록이 돌려준 target과 경로를 그대로 사용합니다. 이름과 대소문자, 슬래시를
  임의로 바꾸지 않습니다.

## 선택 옵션을 유지한 컬럼 확인

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

기본 target과 직접 선택한 target의 컬럼이 다를 수 있습니다. 그래서 projection과 이름, 타입,
target을 **실제 조회와 같게** 지정해야 결과 컬럼이 일치합니다.

바깥 SELECT의 집계나 표현식이 만든 컬럼은 이 방법으로 확인할 수 없습니다. JDBC 메타데이터나
`SQLDescribeCol` 같은 클라이언트 API를 사용합니다.

`view=structure`는 reader가 제공할 때만 동작합니다. 모든 포맷에 통하는 일반 구조 조회로
사용하지 마십시오. HDF5에서 내부 구조와 파일 설명을 어떻게 구분하는지는
[HDF5](/kr/dbms-v2/files/read/formats/hdf5/)에 있습니다.
