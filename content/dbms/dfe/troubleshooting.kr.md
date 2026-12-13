---
type: docs
title: '13.12 문제 해결과 지원 범위'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

Linux, macOS, Windows의 Standard Edition에서 지원합니다. Parquet 출력에는 Arrow, HDF5 출력에는 HDF5 라이브러리, 원격 저장에는
libcurl이 포함된 빌드가 필요합니다.

[13.2 COPY 기본 문법과 저장 모드](../syntax/) · [13.4 출력 포맷별 상세 사용법](../formats/) · [13.11 권한과 운영](../operations/)

| 진단 | 조치 |
| --- | --- |
| INVALID_OPTION | 절 순서, 모드, 타입, 정밀도, 별칭, S3 옵션을 확인합니다. |
| ACCESS_DENIED | 입출력 권한, 접속 주소, 인증 출처, 파일 권한을 확인합니다. |
| DESTINATION_EXISTS | 로컬 파일이 있거나 최종 조건부 생성이 충돌하면 새 이름을 사용합니다. |
| LIMIT_EXCEEDED | 조회 범위를 줄이거나 임시 공간 한도와 S3 파트 수를 확인합니다. |
| IO_ERROR | 디스크, 인코딩, TLS, 업로드 응답을 확인합니다. 일반 HTTP 409, REPLACE의 409·412, S3 중간 단계 오류는 업로드 오류입니다. |
| COMPLETION_UNKNOWN | 저장이 성공했을 수 있습니다. 재시도 전에 객체 존재 여부, 내용과 버전을 확인합니다. |

## 자주 발생하는 오류 재현하기

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

01과 03을 실행한 뒤 한 문장씩 테스트합니다. 차례대로 기존 파일 충돌, 로컬 모드 문법 오류, NPZ 옵션 충돌이 발생합니다.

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
