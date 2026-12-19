---
type: dbms
title: tagmetaimport로 센서 목록 등록
weight: 120
toc: true
description: 센서 3개의 위치와 상태를 CSV에서 가져오고 첫 입력과 재입력의 성공·실패 건수를 확인합니다.
nextstep: tables/tag/data-input-mutation
aliases:
  - /dbms/tag-table-usage/tagmetaimport/
  - /dbms-9.0/tag-table-usage/tagmetaimport/
---

{{< dbms_since >}}

첫 측정을 시작하기 전에 센서 목록을 등록합니다. 정상적으로 등록하면 **센서 3개, 측정 0건**입니다.
이 파일을 같은 테이블에 다시 넣으면 기존 이름과 충돌합니다.

| 단계 | 사용할 대상 | 확인할 결과 |
|---|---|---|
| 테이블 생성 | `ch5_meta_import` | `location`, `status` 순서 확인 |
| CSV 입력 | `-t _CH5_META_IMPORT_META` | 헤더 제외 3건 성공 |
| 등록 목록 조회 | `ch5_meta_import METADATA` | 센서당 한 행, 총 3행 |
| 속성 재설정 | METADATA의 UPDATE 또는 UPSERT | 변경 대상만 새 값으로 갱신 |

<a id="metadata-import-tagmetaimport-tag"></a>

## tagmetaimport로 메타데이터 등록

`tagmetaimport`는 지정한 `-t`를 `machloader`에 그대로 전달합니다. 이 실습에서는
`-t _CH5_META_IMPORT_META`를 명시하세요. `-t ch5_meta_import`만 주면 자동으로 METADATA가 선택되지 않습니다.
SQL 조회와 변경에는 `ch5_meta_import METADATA`를 사용합니다.

## 1. 테이블 준비

기존 객체가 없는 실습 데이터베이스에서 다음 SQL을 실행합니다.

```sql
CREATE TAG TABLE ch5_meta_import (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
) METADATA (
    location VARCHAR(40),
    status VARCHAR(20)
);
```

## 2. CSV 준비

다음 내용을 클라이언트의 `ch5_metadata.csv`로 저장합니다.

```csv
name,location,status
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
TEMP_003,Building-B/F3,READY
```

파일에는 태그명 다음에 METADATA 선언 순서대로 값을 넣습니다. DATA의 time, value와
시스템 컬럼 `_ID`, `_LAST_UPDATE_TIME`은 넣지 않습니다. 헤더가 있으면 `-H`를 지정하며,
헤더가 임의의 컬럼 순서를 자동으로 맞춰 준다고 가정하지 마십시오.

## 3. 입력과 결과 확인

{{< callout type="info" >}}
이 단계의 첫 명령은 **SQL을 실행하는 창이 아닌 클라이언트의 셸**에서 실행합니다.
테이블만 생성한 뒤 아래 조회부터 실행하면 등록 목록도 0행입니다.
도구 실행에 실패하면 다음 갱신 실습으로 넘어가지 마세요.
{{< /callout >}}

주소와 계정은 실제 실습 서버에 맞추고, 사용하는 9.0 패키지의 `MACHBASE_HOME`과
라이브러리 환경에서 실행합니다.

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
  -t _CH5_META_IMPORT_META -d ch5_metadata.csv -H \
  -l ch5_import.log -b ch5_import.bad
```

첫 실행의 성공 3건과 실패 0건을 확인한 뒤 같은 DB를 가리키는 SQL 창으로 돌아오세요.
아래 METADATA 조회에는 `TEMP_001`, `TEMP_002`, `TEMP_003` 세 행이 나옵니다.
측정값은 입력하지 않았으므로 두 번째 조회의 `COUNT(*)`는 0입니다.

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta_import METADATA ORDER BY name;
SELECT COUNT(*) FROM ch5_meta_import;
```

## 4. 기존 태그와 재실행

먼저 위 METADATA 조회에서 **세 행 모두** 확인한 뒤 진행하세요.
CSV 등록을 건너뛰면 `TEMP_001`을 수정할 수 없고 뒤의 중복 키 입력이 `TEMP_002`를 새로 만듭니다.
이 경우 마지막에 한 행만 보여 기존 등록 정보의 갱신 여부를 확인할 수 없습니다.

같은 파일을 다시 입력해도 기존 태그가 자동 갱신되지 않습니다. 현재 경로는 일반
METADATA INSERT이므로 중복 태그는 오류 행으로 집계됩니다. 두 번째 실행은 성공
0건과 실패 3건을 기대하며 기존 속성은 유지됩니다. 종료 상태만 보지 말고 성공과 실패 건수와
bad/log 파일을 함께 확인합니다.

새 행과 잘못된 행이 섞인 파일도 전체가 하나의 트랜잭션이라고 가정하지 마십시오.
이미 반영된 태그를 확인하고 실패 행만 고쳐 재처리합니다. 기존 속성은 명시적인 UPDATE
또는 지원 UPSERT로 바꿉니다.

```sql
UPDATE ch5_meta_import METADATA SET status = 'DONE' WHERE name = 'TEMP_001';
INSERT INTO ch5_meta_import METADATA VALUES ('TEMP_002', 'Building-C/F2', 'READY')
ON DUPLICATE KEY UPDATE;
SELECT name, location, status FROM ch5_meta_import METADATA ORDER BY name;
```

TEMP_001은 DONE으로, TEMP_002는 Building-C/F2와 READY로 바뀝니다.
실제 값이 바뀌면 변경 시각이 갱신되고 같은 값의 no-op은 유지됩니다.
`tagmetaimport`에 자동 UPSERT 옵션이 있다고 해석하지 마십시오.

## 정리와 관련 문서

결과 확인 후 `DROP TABLE ch5_meta_import;`로 이번 실습 테이블만 정리합니다.
CSV, 로그, bad 파일은 재처리에 필요하지 않은지 확인한 뒤 정리합니다.

상세 옵션은 [tagmetaimport 명령 사전](/kr/dbms/reference/command-line-tools/tagmetaimport/)을,
SQL 등록과 변경 규칙은 [TAG 메타데이터](/kr/dbms/tables/tag/tag-metadata/)를 참고하십시오.
