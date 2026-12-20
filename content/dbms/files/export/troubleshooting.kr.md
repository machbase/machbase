---
type: dbms
title: 파일 저장 실패와 결과 대조
weight: 120
toc: true
description: 이미 존재하는 파일, 업로드 응답 유실, 배열 길이 초과를 구분해 재시도 방법을 선택합니다.
nextstep: files/export/operations
aliases:
  - /dbms/dfe/troubleshooting/
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

반출이 실패한 경우 같은 SQL을 바로 반복하면 최종 파일이 이미 생성되었거나 기존 객체가 교체될 수 있습니다.
먼저 **어느 단계까지 성공했는지** 확인합니다.

1. 원본을 읽는 SELECT 자체가 실패하면 [READ와 원본 권한](/kr/dbms/files/read/troubleshooting/)부터 확인합니다.
2. 출력 중에 실패하면 저장 위치와 `FORMAT`, `MODE`를 확인합니다.
3. 원격 응답이 유실됐다면 [저장 완료 여부](#remote-completion)를 먼저 확인합니다.
4. 파일이 이미 열리지만 결과가 다르면 [NULL과 타입 보존 규칙](/kr/dbms/files/export/types/)에 따라 읽기 설정을 대조합니다.

## 진단별 조치 {#export-diagnostics}

Linux, macOS, Windows의 Standard Edition에서 지원합니다. Parquet 출력에는 Arrow, HDF5 출력에는 HDF5 라이브러리, 원격 저장에는
libcurl이 포함된 빌드가 필요합니다.

[COPY 기본 문법과 저장 모드](/kr/dbms/files/export/syntax/) · [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) · [권한과 운영](/kr/dbms/files/export/operations/)

| 진단 | 조치 |
| --- | --- |
| INVALID_OPTION | 절 순서, 모드, 타입, 정밀도, 별칭, S3 옵션을 확인합니다. |
| ACCESS_DENIED | 입출력 권한, 접속 주소, 인증 출처, 파일 권한을 확인합니다. |
| DESTINATION_EXISTS | 로컬 파일이 있거나 최종 조건부 생성이 충돌하면 새 이름을 사용합니다. |
| STAGE · MODE REPLACE | STAGE는 기존 파일을 교체할 수 없습니다. [새 이름을 선택하고 WRITE 확인](/kr/dbms/files/stage/operations/#errors) |
| LIMIT_EXCEEDED | 조회 범위를 줄이거나 임시 공간 한도와 S3 파트 수를 확인합니다. |
| IO_ERROR | 디스크, 인코딩, TLS, 업로드 응답을 확인합니다. 일반 HTTP 409, REPLACE의 409·412, S3 중간 단계 오류는 업로드 오류입니다. |
| COMPLETION_UNKNOWN | 저장이 성공했을 수 있습니다. 재시도 전에 객체 존재 여부, 내용과 버전을 확인합니다. |

## 원격 저장 결과가 불확실할 때 {#remote-completion}

`COMPLETION_UNKNOWN`은 수신 측에서 이미 파일을 저장한 상황도 포함합니다.

| 확인 결과 | 다음 조치 |
|---|---|
| 요청한 키·파일이 있고 예상 건수와 값이 일치 | 해당 배치를 완료한 것으로 기록하고 같은 요청을 반복하지 않습니다. |
| 같은 이름의 이전 배치이거나 내용이 다름 | 배치 ID, 시간 범위, 저장소 버전과 원본을 대조하고 교체 여부를 결정합니다. |
| 최종 대상이 없음이 확인됨 | 업로드 실패 원인을 수정하고 새 대상 또는 조건부 생성으로 재시도합니다. |

권한이 없어 목록을 조회할 수 없는 상황을 ‘파일 없음’으로 간주하지 마세요.
[S3에서 다시 읽기](/kr/dbms/files/export/s3/#저장하고-확인하기) · [HTTPS 업로드 응답](/kr/dbms/files/export/https/)

## 자주 발생하는 오류 재현하기

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

[첫 파일 저장](/kr/dbms/files/export/getting-started/)과 [8개 파일 생성](/kr/dbms/files/export/formats/)을 마친 뒤 한 문장씩 테스트합니다. 차례대로 기존 파일 충돌, 로컬 모드 문법 오류, NPZ 옵션 충돌이 발생합니다.

```sql
COPY (SELECT 2 AS id) TO FILE '/srv/export/hello.csv' FORMAT CSV;
COPY (SELECT 2 AS id) TO FILE '/srv/export/invalid.csv' FORMAT CSV MODE REPLACE;
SELECT * FROM READ('/srv/export/out.npz', 'format=npz',
                   'arrays_as_columns=true', 'array=id');
```

중복 컬럼 이름은 INVALID_OPTION 오류를 일으킵니다. 두 번째 컬럼에 다른 별칭을 지정하세요.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```

## 배열 저장과 복원 오류 {#array-errors}

[배열 실습](/kr/dbms/files/export/#array-lab)에서 파일을 만든 뒤
[13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql)을 한 문장씩 실행합니다. COPY 실패 후 실습 테이블을
삭제합니다.

```sql
CREATE LOG TABLE DOC_DEC (v DECIMAL(12,4)[3]);
COPY (SELECT v FROM DOC_DEC) TO FILE '/srv/export/reject.h5' FORMAT HDF5;
DROP TABLE DOC_DEC;
```

`ERR-02849 COPY INVALID_OPTION`은 DECIMAL 배열을 저장할 수 없다는 뜻입니다. 정확한 소수 자릿수가 필요하면 각 원소를 스칼라 DECIMAL 열로
내보내세요.

```sql
SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[2]');
```

```text
ERR-02848: READ LIMIT_EXCEEDED: ARRAY length exceeds 2
```

첫 행의 원소 3개가 `DOUBLE[2]` 상한을 초과합니다. `DOUBLE[3]`으로 바꿉니다. 텍스트 파일은 필드 이름의 대소문자와 JSON 배열 구문도 확인합니다.

- 텍스트로 내보내기 전에 비유한 실수를 확인합니다. 2⁵³보다 큰 정수는 정수로 읽어야 반올림 손실을 피할 수 있습니다.
- HDF5 마스크나 NumPy 길이·오프셋이 손상되면 원본에서 파일을 다시 만듭니다. 보조 필드를 삭제하거나 이름을 바꾸지 마세요.
- 대형 배열은 [메모리와 임시 디스크](/kr/dbms/files/export/operations/)의 여유 공간을 확인하고 조회 범위를 줄여 다시 실행합니다.
