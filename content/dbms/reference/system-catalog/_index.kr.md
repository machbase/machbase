---
type: dbms
title: 시스템 카탈로그에서 상태 확인하기
weight: 30
toc: true
description: M$에서 객체 정의를, V$에서 운영 상태와 최근 작업 결과를 확인합니다. 서버와 연결이 다른 경우를 구분하세요.
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/
---

**시스템 카탈로그**는 DBMS가 관리하는 테이블과 열, 인덱스, 사용자 등에 관한 정보입니다. 시스템이 제공하는 메타
테이블과 가상 테이블을 SQL로 조회하면 설계한 구조와 현재 서버에서 실제로 일어나는 일을 대조할 수 있습니다.

수집기는 연결돼 있는데 대시보드에 값이 없습니다.
테이블이나 열이 다르게 만들어졌는지 확인할 때는 `M$`, 현재 연결·서버 상태나 최근 검사 결과가 궁금할 때는 `V$`에서 시작합니다.

{{< dbms_since >}}

{{< dbms-cards >}}
reference/system-catalog/meta|테이블과 키가 맞는지 확인|대상 DB, 소유자, 컬럼 순서와 자동 번호 확인
stage/operations|STAGE 상태 확인|활성 여부, 실제 읽기·쓰기 권한과 출력 충돌 확인
reference/system-catalog/virtual|현재 실행 상태 확인|연결, 실행 중인 문장, 적용 설정과 저장소 비교
reference/system-catalog/vrollup|집계가 늦은 이유 확인|집계 원본과 실제 작업, 보정과 입력 지연 구분
reference/system-catalog/search-indexes|검색 결과가 적은 이유 확인|BM25·벡터 검색 상태, 미반영 행과 메모리 예약
{{< /dbms-cards >}}

| 현장 질문 | 선택할 뷰와 해석 |
|---|---|
| 복사 작업에서 어떤 줄이 거부됐나? | [V$INSERT_ERRORS](/kr/dbms/reference/system-catalog/virtual-table-full/#vinsert-errors)에서 같은 연결의 `START_LINE`과 `REASON` 확인 |
| 키나 입력 필수 컬럼이 누락됐나? | [M$SYS_COLUMNS](/kr/dbms/reference/system-catalog/meta/#keys90)에서 기본 키·NULL 허용·자동 번호를 함께 확인 |
| 재부팅 뒤에 값이 그대로인가? | [V$PROPERTY](/kr/dbms/reference/system-catalog/virtual/#vproperty)의 `VALUE`와 `DEFLT`, [V$SESSION](/kr/dbms/reference/system-catalog/virtual/#vsession)의 연결별 값 비교 |
| 보존 정책을 등록했는데 아직 남은 이유는? | [M$RETENTION](/kr/dbms/reference/system-catalog/meta/#mretention)의 정의와 [V$RETENTION_JOB](/kr/dbms/reference/system-catalog/virtual-table-full/#vretention_job)의 실제 연결 상태·삭제 기준 대조 |
| 이전 시점의 백업을 확인하는 중인가? | [V$STORAGE_MOUNT_DATABASES](/kr/dbms/reference/system-catalog/vstorage-mount/)에서 `MOUNTDB`와 `PATH`를 확인하고 [V$DATABASES](/kr/dbms/reference/system-catalog/virtual/#vdatabases)에서 `KIND` 비교 |
| 디스크에 여유가 있는데 조회가 차단됐나? | [V$STORAGE_USAGE](/kr/dbms/reference/system-catalog/virtual/#vstorage_usage)의 파일시스템 사용률과 [Express 용량 점검](/kr/dbms/troubleshooting/express-3038/) 구분 |
| 인덱스의 최근 자료가 보이지 않나? | [검색 인덱스 상태](/kr/dbms/reference/system-catalog/search-indexes/)와 [ROLLUP 처리 상태](/kr/dbms/reference/system-catalog/vrollup/)에서 해당 작업 확인 |

[V$BACKUP_*](/kr/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/kr/dbms/backup/show/) · [MOUNT TABLE](/kr/dbms/backup/mount-table/)

실제 앱의 계정과 연결한 데이터베이스를 먼저 확인하세요.
본인 소유의 객체나 조회 권한이 있는 객체만 보이는 뷰가 있습니다.
`V$INSERT_RESULT`처럼 연결마다 다른 진단은 관리자 연결에서 대신 조회할 수 없습니다.

## 공통 사항

- 모든 시스템 카탈로그 테이블은 **읽기 전용**입니다. `INSERT`, `UPDATE`, `DELETE`는 오류를 반환합니다.
- `M$` 테이블은 DDL 명령(`CREATE`, `ALTER`, `DROP`) 실행 결과를 자동으로 반영합니다.
- `V$`에는 조회 시점의 상태와 최근에 끝난 작업의 기록이 모두 있습니다. 해당 뷰의 갱신 시점과 조회 범위를 확인하세요.
- 전체 목록은 다음 쿼리로 확인합니다.

```sql
-- 메타 테이블 전체 목록
SELECT name FROM m$tables ORDER BY name;

-- 가상 테이블 전체 목록
SELECT name FROM v$tables WHERE name LIKE 'V$%' ORDER BY name;
```

`M$TABLES`는 메타 테이블 자체의 목록입니다. 직접 만든 설비 테이블은 [M$SYS_TABLES](/kr/dbms/reference/system-catalog/meta/#msys_tables)에서 찾으세요.
`V$TABLES`에는 TAG별 통계 뷰도 포함될 수 있으므로 모든 서버의 목록 개수가 같지는 않습니다.

### 9.0에서 실제 컬럼 이름 확인하기

다음은 `V$SESSION`의 상태 열 중 필요한 여섯 개만 찾습니다.
`V$COLUMNS`는 열의 **정의**를 보여 주고, 실제 연결의 값은 `V$SESSION`에서 읽습니다.

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM v$tables t JOIN v$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'V$SESSION'
  AND c.name IN ('CURRENT_DB_NAME', 'QUERY_TIMEOUT', 'DDL_LOCK_TIMEOUT',
                 'TIMEZONE', 'TIMEZONE_OFFSET', 'SQL_LOGGING')
ORDER BY c.id;
```

9.0 Standard에서 여섯 열의 정의가 있으면 실제 접속 세션이 한 개뿐이어도 6행이 나옵니다.
Cluster에서는 Standard 전용 `DDL_LOCK_TIMEOUT`이 없습니다.
다른 버전의 도구에서 컬럼을 찾지 못할 때도 같은 방식으로 설치된 서버의 정의부터 확인하세요.

## 하위 섹션

| 섹션 | 설명 |
|------|------|
| [메타 테이블 사전](/kr/dbms/reference/system-catalog/meta/) | M$SYS_TABLES, M$SYS_COLUMNS 등 스키마 메타 테이블 상세 |
| [가상 테이블 사전](/kr/dbms/reference/system-catalog/virtual/) | V$SESSION, V$STMT, V$PROPERTY 등 동적 뷰 상세 |
| [TAG별 통계 뷰](/kr/dbms/tables/tag/query-analysis/#tag-stat-axis-schema) | `V$<TABLE>_STAT`의 시간 및 거리축별 스키마와 조회 방법 |
| [V$ROLLUP 사전](/kr/dbms/reference/system-catalog/vrollup/) | Rollup 작업 상태 뷰 컬럼 상세 |
| [V$STORAGE_MOUNT_DATABASES 사전](/kr/dbms/reference/system-catalog/vstorage-mount/) | 마운트된 백업 데이터베이스 뷰 컬럼 상세 |
| [검색 인덱스 상태와 IVF 메모리](/kr/dbms/reference/system-catalog/search-indexes/) | 검색 인덱스와 IVF 메모리 진단 |
| [전체 가상 테이블 레퍼런스](/kr/dbms/reference/system-catalog/virtual-table-full/) | 세션·저장소·TAG·라이선스·클러스터 상태의 열 이름과 단위 |

## 검색 인덱스 진단

{{< dbms_since "v9.0.0" >}}

[검색 인덱스 상태와 IVF 메모리](/kr/dbms/reference/system-catalog/search-indexes/)에서 V$TEXT_INDEXES,
V$VECTOR_INDEXES, V$VECTOR_IVF_MEMORY의 컬럼과 상태 해석을 확인합니다.
