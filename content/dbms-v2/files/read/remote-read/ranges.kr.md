---
type: dbms-v2
toc: true
title: 원격 파일의 일부만 읽기
weight: 40
description: 원격 저장소가 첫 요청에 보내는 범위를 확인하고, SQL 결과가 세 행인데도 전송량이 큰 이유를 구분합니다.
nextstep: files/read/operations
---

{{< dbms_since "v9.0.0" >}} Standard

원격 계량기 파일에서 처음 세 행만 보고 싶습니다. `LIMIT 3`은 결과 행 수를 제한하지만,
파일 형식을 알아내는 데 필요한 바이트 수까지 정하지는 않습니다.
예를 들어 열 타입을 이미 알고 있는 CSV라면 앞부분부터 확인할 수 있고, Parquet은
열 위치를 알려 주는 정보가 파일 끝에 있습니다.

{{< v2-lab "ranges" "첫 응답에서 파일의 어느 부분을 받았을까?" >}}

색이 있는 부분이 **첫 번째 응답의 본문**입니다. 아래 SQL과 표본을 기준으로 표시합니다.
뒤에서 추가로 요청한 부분은 포함하지 않습니다. 브라우저에서 실제 DB나 저장소에 접속하지 않습니다.

## 어떤 조건에서 범위를 요청할까? {#conditions}

포맷을 명시한 HTTP(S)와 S3의 **단일 파일 일반 조회**(`mode=data`) 예입니다.
CSV와 JSONL의 첫 범위 읽기 조건은 원격 파일 목록에 그대로 적용되지 않습니다.
Parquet 목록에서는 개별 파일의 메타데이터와 열 구간을 따로 확인합니다. 서버가 요청한 바이트 구간을 정확하게 반환하고,
파일 버전을 확인할 수 있는 강한 ETag를 제공해야 합니다. ETag는 같은 주소의 파일이 바뀌었는지
비교하는 식별자입니다. `W/`가 붙은 약한 ETag로는 이 조건을 충족하지 못합니다.

| 파일 | 설정 | 처음 확인하는 부분 |
|---|---|---|
| [CSV](/kr/dbms-v2/files/read/formats/csv/) | `auto_detect=false`. 헤더·구분자·열 타입은 실제 파일에 맞게 설정 | 처음 64 KiB |
| [JSONL](/kr/dbms-v2/files/read/formats/jsonl/) | `sample_size`를 양수로 지정 | 처음 64 KiB |
| [Parquet](/kr/dbms-v2/files/read/formats/parquet/) | 출력이나 조건에 쓸 열을 결정 | 파일 끝의 구조 정보와 필요한 열 구간 |
| [MCAP](/kr/dbms-v2/files/read/formats/mcap/) | 단일 파일에 `topic`과 `remote_range=true` | 파일 끝을 확인한 뒤 필요한 청크 |

- CSV 자동 감지를 사용하거나 JSONL의 구조를 파일 전체에서 추론하면 파일 전체를 받습니다.
  JSONL 표본 크기를 줄이면 뒤쪽 레코드에만 있는 열이나 다른 타입을 추론하지 못할 수 있습니다.
- Parquet에서 `validate_columns=projected`는 결과와 조건에 필요한 열만 검사합니다.
  다른 열의 값 오류까지 확인하려면 기본값 `all`을 유지합니다.
- MCAP의 `remote_range` 기본값은 `false`입니다. `true`는 단일 원격 파일의 토픽을 읽을 때만 지정합니다.
  로컬 파일, 토픽을 생략한 조회, 여러 파일을 지정한 목록에는 적용하지 마세요. 인덱스가 불완전하거나 한 토픽이 여러 청크에 걸치면
  범위 요청이 많아집니다. 매 요청의 대기 시간이 길면 전체 파일을 한 번 받는 편이 적합할 수 있습니다.
- 한 번 고정한 원본을 사용해야 한다면 `source.consistency=strong`을 선택합니다.
  전체를 내려받으므로 [DB 서버의 임시 공간](/kr/dbms-v2/files/read/operations/#remote-read-spool)을 먼저 확인합니다.

## 같은 파일에서 206과 200 비교 {#run}

### 1. 빈 실습 디렉터리 준비

DB 서버와 같은 호스트에서 Python 3.10 이상으로 [range_lab.py](/assets/dbms-v2/range/range_lab.py)를 실행하세요.
파일을 따로 준비하지 않아도 1부터 20,000까지의 ID와 ID의 10배인 측정값을 CSV와 JSONL로 제공합니다.
스크립트는 `127.0.0.1`에서만 요청을 받습니다. DB를 컨테이너에서 실행한다면
호스트와 컨테이너의 `127.0.0.1`이 다를 수 있습니다. 이 실습 서버는 DB와 같은 네트워크 공간에서 시작하세요.

```bash
python3 range_lab.py
```

실습 서버를 켠 상태로 다른 터미널에서 실습용 Machbase DB에 연결합니다.
일반 사용자라면 [원격 주소 읽기 권한](/kr/dbms-v2/files/read/operations/#endpoint-read-permissions)이 실습 주소와 포트에 있는지 확인하세요.
기존 원격 조회 실습의 `18080`에 대한 권한은 여기서 쓰는 `18126`에 적용되지 않습니다.
이미 포트를 사용 중이면 `--port`로 빈 포트를 지정하고 아래 SQL의 포트도 바꿉니다.

### 2. 처음 세 행 확인

[전체 실습 SQL](/assets/dbms-v2/range/range.sql)의 **처음 세 문장**은 부가 파일 없이 실행할 수 있습니다.

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG'
) LIMIT 3;

SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.jsonl', 'format=jsonl',
    'sample_size=100'
) LIMIT 3;
```

두 결과 모두 `(1, 10)`, `(2, 20)`, `(3, 30)`입니다. Python 터미널에서 응답 범위를 확인합니다.

```text
GET /meter.csv    bytes=0-65535  →  206  65,536/237,793 B
GET /meter.jsonl  bytes=0-65535  →  206  65,536/517,788 B
```

`0-65535`는 양 끝을 포함해 65,536바이트입니다. `206`은 요청한 부분에 대한 응답입니다.
`SUM(v)`로 JSONL 전체를 집계하면 다음 범위도 읽으며 합계는 2,000,100,000입니다.

### 3. 고정 사본과 전체 응답 비교

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG', 'source.consistency=strong'
) LIMIT 3;
```

같은 세 행이 반환됩니다. 이번에는 전체 파일을 요청해 `200` 응답으로 237,793바이트를 받습니다.

서버가 범위 요청을 처리하지 않는 상황도 시험할 수 있습니다. Python 터미널에서
`Ctrl+C`로 실습 서버만 종료하고 아래 명령으로 다시 시작한 다음 **2단계의 첫 쿼리**를 실행하세요.

```bash
python3 range_lab.py --whole
```

로그가 `bytes=0-65535 → 200`으로 바뀝니다. DB는 일부분을 요청했지만 서버가 전체를 반환했습니다.
두 상황 모두 결과는 같으므로 첫 요청과 응답 상태를 함께 확인해야 이유를 알 수 있습니다.

## Parquet과 MCAP도 확인하려면 {#binary}

[measurements.parquet](/assets/dbms-9.0/dfq/remote-read/data/measurements.parquet)과
[frame.mcap](/assets/dbms-9.0/dfq/mcap-count/frame.mcap)을 같은 디렉터리에 둡니다.
여기서 사용하는 `frame.mcap`은 **811,715바이트, 메시지 201건**인 파일입니다.
[메시지 수 실습](/kr/dbms-v2/files/read/formats/mcap/#count-messages)에서 같은 파일을 받았다면 그대로 사용하세요.
첫 메시지의 `data` 필드가 4바이트여도 파일에는 다른 필드와 메시지, 구조 정보가 들어 있습니다.
앞에서 실행한 실습 서비스를 종료한 뒤 두 파일을 지정합니다.

```bash
python3 range_lab.py --parquet measurements.parquet --mcap frame.mcap
```

```sql
SELECT id FROM READ(
    'http://127.0.0.1:18126/measurements.parquet',
    'format=parquet', 'validate_columns=projected'
) WHERE v = 20;

SELECT COUNT(*) AS n FROM READ(
    'http://127.0.0.1:18126/frame.mcap',
    'format=mcap', 'topic=/frame', 'remote_range=true'
);
```

첫 조회는 ID 2를 반환합니다. Parquet 표본은 5,472바이트로 작아 `206` 응답 하나가
파일 전체를 포함할 수 있습니다. 두 번째 조회는 `/frame` 토픽의 메시지 201건을 셉니다.
이 파일은 끝부분을 확인한 뒤 앞쪽의 구간도 요청합니다. 겹치는 구간을 다시 읽으므로
이 실습에서는 `206` 응답의 본문을 모두 더하면 파일 크기보다 커집니다.

실습을 마치면 Python 터미널에서 `Ctrl+C`로 직접 시작한 서비스만 종료하세요.

## 전송량이 예상과 다르면

| 관찰한 내용 | 다음 확인 |
|---|---|
| 처음부터 전체 요청 | 포맷 설정, 자동 추론 범위, 고정 사본과 해시 검증 여부 |
| 부분을 요청했는데 전체 응답 | 원격 서비스와 중간 프록시의 Range 지원 |
| 일부를 받은 뒤 파일 전체 요청 | 강한 ETag 제공 여부 |
| 여러 번 읽어 파일 크기보다 많은 바이트를 전송 | [Parquet 전송량](/kr/dbms-v2/files/read/operations/#remote-parquet-io) 또는 [MCAP의 HTTP 응답 로그](/kr/dbms-v2/files/read/remote-read/file-http/#mcap-transfer)와 집계 범위 |
| 읽는 도중 파일이 바뀌거나 잘못된 범위를 수신 | 결과를 사용하기 전에 원본 버전과 응답 구간 확인. 파일 변경 시 `SOURCE_CHANGED` 진단 확인 |

범위 요청은 파일 일부를 먼저 얻는 방법입니다. 전체 입력을 정렬·집계하거나 여러 구간을
다시 읽는 SQL에서는 파일 전체와 비슷하거나 더 많은 데이터가 전송될 수 있습니다.
