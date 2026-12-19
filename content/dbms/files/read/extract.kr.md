---
type: dbms
title: 중첩 필드와 원본 바이트 추출
weight: 50
toc: true
description: 필드만 골라 계산하거나, 이미지 한 장과 메시지 전체를 서로 다른 방식으로 추출합니다.
nextstep: files/read/clients
aliases:
  - /dbms/dfq/extract/
  - /dbms-9.0/dfq/extract/
---

{{< dbms_since "v9.0.0" >}}

카메라 메시지 한 건에 포함된 이미지와 메시지 전체는 바이트 길이가 다릅니다.
값을 집계할 때는 필요한 열만 고르고, 파일을 복원하려면 이미지 필드와 메시지 중 어느 범위를 받을지 정하세요.

{{< dbms-path "필드에서 원문까지" "파일" "메시지 한 건" "data 필드" "바이트 또는 배열" >}}

## 중첩 JSON에서 필요한 값만 꺼내기 {#projection}

[센서 샘플](/assets/dbms-9.0/dfq/samples.zip)의 `sensor.json`에는 ID, 위치 객체 `pose`, 배열 `items`가 있습니다.
`columns=native`는 일반 SQL 열을, `columns=envelope`는 구조와 원본 참조를 함께 반환합니다.

| 선택 방법 | 결과 |
|---|---|
| columns=native | SQL 타입의 일반 컬럼 |
| columns=envelope | _ROW, DATA, _META, _REFS 등 구조와 참조 |
| project.key=id | 원래 id를 key로 선택해 본문 출력 구성 |
| column.copy=data.id | 기존 출력 뒤에 원래 id 추가 |
| column.pos=meta.row | 원래 부모 행 순번 추가 |

```sql
SELECT key,x FROM READ('/srv/dfq/sensor.json',
 'project.key=id','project.x=pose.x','type.key=LONG');
SELECT key,pos FROM READ('/srv/dfq/sensor.json',
 'project.key=id','column.pos=meta.row');
SELECT DATA FROM READ('/srv/dfq/sensor.json','columns=envelope',
 'target=rows','row=0','field=pose');
SELECT * FROM READ('/srv/dfq/sensor.json','mode=elements',
 'target=rows','row=0','field=items');
```

| 위 예제 | 읽는 단위 |
|---|---|
| `project.key=id`와 `project.x=pose.x` | 원본 객체마다 ID와 위치의 x 좌표 |
| `column.pos=meta.row` | 선택한 ID와 원본의 행 순번 |
| `columns=envelope`와 `field=pose` | 첫 번째 행의 위치 객체 |
| `mode=elements`와 `field=items` | 첫 행의 배열 원소별 결과 |

project와 column은 원래 논리 행의 경로를 사용합니다. column이 다른 project 별칭을
다시 참조하는 것으로 해석하지 않습니다. metadata 컬럼의 타입은 고정되므로 바꾸려면
바깥 SELECT에서 CAST합니다. meta.source, meta.row, meta.csv.start_line과 MCAP의
기록과 발행 시각은 해당 reader에서 지원하는지 확인합니다.

## 같은 메시지를 네 가지 방법으로 읽기 {#binary-or-raw}

[실습 파일](/kr/dbms/files/read/#binary-lab) `frame.mcap`의 첫 메시지에는 `uint8[] data` 필드가 하나 있습니다. 원소를 계산할 때는 숫자 배열로, 파일에 기록할
때는 BINARY로 읽습니다.

| 목적 | 옵션 | 첫 행 |
|---|---|---|
| 내용 확인 | 타입 생략 | TEXT `[255,216,255,224]` |
| 원소별 계산 | `type.d=DOUBLE[16]` | 원소 4개 |
| 필드 저장 | `type.d=BINARY` 또는 `VARBINARY` | `FFD8FFE0` (4바이트) |
| 메시지 분석 | `mode=raw`, `raw.representation=message_bytes` | 12바이트 |

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT _OFFSET, _LENGTH, TO_HEX(_CONTENT) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'target=messages', 'row=0', 'mode=raw',
    'raw.representation=message_bytes', 'raw.chunk_bytes=16'
)
ORDER BY _OFFSET;
```

아래는 첫 메시지 한 건의 구조입니다. `message_bytes`는 세 구간을 합친 12바이트입니다.

| 시작 위치 | 16진수 | 의미 |
|---:|---|---|
| 0 | `00010000` | CDR 헤더 |
| 4 | `04000000` | 원소 수 4개 |
| 8 | `FFD8FFE0` | `data`만 BINARY로 읽은 결과 |

이 네 바이트는 예제용입니다. 열 수 있는 사진은 [`robot.mcap`의 실제 JPEG·PNG 추출](/kr/dbms/files/read/clients/#save-images)로 확인합니다.
파일 전체가 필요하면 다음 절의 `stored` 청크를 사용하세요.

## 원문 표현 선택

| 표현 | 반환하는 바이트 |
|---|---|
| stored | 저장 파일의 원래 바이트. 외부 압축 해제 전 |
| canonical_json | 선택한 논리값의 정규 JSON UTF-8 |
| utf8_text | 지원되는 문자열의 디코딩된 UTF-8 |
| numpy_bytes | 지원되는 NumPy 선택값의 원본 배열 표현 |
| hdf5_bytes | 지원되는 HDF5 선택값의 바이트 |
| message_bytes | MCAP 선택 메시지의 직렬화 payload |
| payload_bytes | MCAP 스키마와 첨부 등의 원 data |

표현이 모든 target과 field에 적용되는 것은 아닙니다. 포맷별 capability와 예제를 확인합니다.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.csv','mode=raw','raw.chunk_bytes=16')
ORDER BY _OFFSET;
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.mcap','target=messages','row=0','mode=raw',
 'raw.representation=message_bytes','raw.chunk_bytes=16') ORDER BY _OFFSET;
```

_CONTENT는 BINARY이며 화면의 hex 표시와 원래 바이트를 구분합니다. source, target, snapshot,
mapping과 _META.identity.parent_key별로 나눈 뒤 _OFFSET 순으로 합칩니다. 서로 다른 부모의
청크를 섞지 마십시오. _OFFSET은 반환 바이트열의 위치이며 원본 파일의 물리 offset과 같다고
가정하지 마십시오. 청크 경계가 바뀌어도 부모 key와 청크 위치의 역할은 구분합니다.

## 포맷을 알 수 없는 두 파일을 바이트로 읽기 {#raw-list}

같은 센서에서 수집한 바이너리 조각이 둘이라면 각 원본의 마지막 청크가 몇 번 나오는지 셉니다.
알려진 포맷으로 판별할 수 없는 아래 파일은 포맷을 생략해도 RAW로 읽힙니다.
이 동작은 알 수 없는 포맷의 기본 조회에 적용합니다. 특정 포맷이나 옵션을 명시하고 해석에 실패하면
오류가 발생할 수 있습니다. 저장한 물리 바이트가 목적이면 `mode=raw`를 명시하세요.

아래 실습은 서버의 로컬 경로 또는 `file` URI만 사용합니다. 한 목록에서는 같은 방식을 사용하세요.
원격 파일을 물리 RAW로 읽으려면 파일별로 따로 요청합니다.

### 파일 준비

실습 서버의 비어 있는 디렉터리에서 다음 Python 코드를 한 번 실행합니다. 기존 파일을 덮어쓰지 않습니다.

```python
from pathlib import Path

for name in ("part-a.bin", "part-b.bin"):
    with Path(name).open("xb") as out:
        out.write(bytes(range(256)) * 31)
```

`/srv/dfq/`를 위 파일을 만든 디렉터리로 바꿉니다. 두 문장의 결과는 같습니다.

```sql
SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('/srv/dfq/part-a.bin', '/srv/dfq/part-b.bin');

SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('sources=file:///srv/dfq/part-a.bin,file:///srv/dfq/part-b.bin',
          'mode=raw');
```

| 청크 수 | 전체 바이트 | 각 파일의 마지막 청크 수 합계 |
|---:|---:|---:|
| 2 | 15,872 | 2 |

한 파일은 256 × 31 = 7,936바이트입니다. 이 예에서는 파일당 한 청크가 반환됩니다.
더 큰 파일이나 작은 `raw.chunk_bytes`를 사용하면 한 파일이 여러 행으로 나뉠 수 있습니다.
마지막 청크는 파일마다 하나이므로 `SUM(_LAST)`로 두 원본의 끝을 확인합니다.
각 파일은 `_OFFSET`이 0부터 다시 시작합니다. 바이트를 이어 붙일 때는 `_SOURCE`로 파일을 구분한 뒤
같은 파일 안에서 `_OFFSET` 순으로 연결하세요.

## 참조와 큰 metadata 재조회

큰 값의 _REFS와 inspect의 references/ref_operations/ref_arguments를 확인해 제공되는
재조회 인자나 SQL을 사용합니다. 임의로 token을 구성하거나 다른 파일과 사용자에게 재사용하지
않습니다. read-context 주소는 다운로드 URL이 아니며 서버, DB, 원본에 종속됩니다.
참조 재조회에는 원본 revision과 mapping 검사가 적용될 수 있으며 SYS 전용 경계를 유지합니다.

native의 NULL, 실제 빈 값, MISSING, REFERENCE는 원래 의미가 다릅니다. DATA와 값 노드 및 타입
metadata를 함께 확인합니다. 정규 JSON으로 변환한 값은 파일의 원래 인용, 공백, 배열 padding이나
수치 bit 표현과 같지 않으므로 바이트 보존에는 지원되는 원문 표현을 사용합니다.
