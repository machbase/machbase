---
type: dbms-v2
title: tagmetaimport
description: 여러 센서 이름과 단위를 미리 등록하고, 중복 입력과 기존 값 변경을 구분합니다.
nextstep: tables/tag/tagmetaimport
weight: 50
toc: true
original: /kr/dbms/reference/command-line-tools/tagmetaimport/
---

{{< dbms_since >}}

태그 이름, 단위, 위치를 CSV로 미리 등록합니다. 센서의 시각과 측정값은 별도의 데이터 입력 절차로 처리합니다.
이미 등록된 태그의 속성은 [메타데이터 변경](/kr/dbms-v2/tables/tag/tag-metadata/)을 참고하세요.

| 구분 | 이 예제에서 쓰는 이름 | 용도 |
|---|---|---|
| SQL에서 사용할 논리 TAG | `meta_demo_tag` | 테이블 정의, 메타데이터 조회와 변경 |
| `tagmetaimport -t`에 줄 대상 | `_META_DEMO_TAG_META` | 메타데이터 입력 대상 지정 |
| 실행 장비의 입력 파일 | `tag_meta.csv` | 이름, 단위, 위치 순으로 작성 |

원래 테이블이 `sensor_tag`라면 도구의 대상은 `_SENSOR_TAG_META`입니다.
아래 예제에서는 다른 실습에서 만든 테이블과 섞이지 않게 `meta_demo_tag`를 사용합니다.
실제 테이블 이름을 바꾸면 `-t`에 넘기는 이름도 함께 바꾸세요.

원본 행을 추가하는 도구로, 기존 태그를 자동 갱신하지 않습니다. 파일 전체가 단일 트랜잭션으로
확정되지 않으므로 오류가 발생해도 먼저 성공한 행이 남을 수 있습니다.

## 옵션 목록

```bash
tagmetaimport -h
```

| 옵션 | 설명 |
|------|------|
| `-s`, `--server=SERVER` | 서버 IP 주소 (기본값: 127.0.0.1) |
| `-P`, `--port=PORT` | 서버 포트 번호 (기본값: 5656) |
| `-u`, `--user=USER` | 사용자 이름 (기본값: SYS) |
| `-p`, `--password=PASSWORD` | 사용자 비밀번호 (기본값: MANAGER) |
| `-t`, `--table=TABLE_NAME` | 대상 메타데이터 저장 테이블 이름. 논리 meta_demo_tag에는 _META_DEMO_TAG_META 지정 |
| `-d`, `--data=DATA_FILE` | 메타데이터 CSV 파일 경로 |
| `-l`, `--log=LOG_FILE` | 로그 파일 경로 |
| `-b`, `--bad=BAD_FILE` | 입력 실패 레코드 저장 파일 경로 |
| `-H`, `--header` | CSV 파일의 첫 번째 행을 헤더로 인식 |
| `-D`, `--delimiter=DELIMITER` | 필드 구분자 (기본값: `,`) |
| `-E`, `--encoding=CHARSET` | 파일 인코딩 (기본값: UTF8) |
| `-I`, `--silent` | 진행 출력을 줄임. 완료 요약의 성공과 실패 건수는 확인 |
| `-h`, `--help` | 옵션 목록 출력 |

## 입력 파일 형식

메타데이터 CSV 파일은 TAG 테이블의 메타 컬럼 순서에 맞게 작성합니다.

새 실습 DB에서 먼저 다음 테이블을 생성합니다. 같은 이름의 테이블이 이미 있으면 기존 테이블을 변경하지 말고 실습 이름 전체를 바꿉니다.

```sql
CREATE TAG TABLE meta_demo_tag (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE      SUMMARIZED
) METADATA (
    unit   VARCHAR(32),
    location VARCHAR(128)
);
```

생성한 뒤 같은 소유자의 `machsql`에서 `DESC meta_demo_tag;`로 `UNIT`과 `LOCATION`이 있는지 확인합니다.
`ERR-02024`는 이미 같은 이름의 테이블이 있다는 뜻입니다. 이때 생성 단계를 건너뛰고 계속하면
메타데이터 열이 없어 `ERR-02030`이 발생할 수 있습니다. 기존 열과 순서를 먼저 확인하세요.

헤더를 포함한 `tag_meta.csv`를 아래와 같이 저장합니다. 데이터 행은 4건입니다.

```
name,unit,location
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
sensor_003,bar,Boiler-Room
sensor_004,rpm,Motor-Section
```

헤더 없는 파일을 사용하려면 아래 내용으로 `tag_meta_no_header.csv`를 준비합니다. 앞의 파일과 이름이 겹치므로 둘 중 하나만 선택하세요.

```
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
```

## 사용 예시

아래 명령은 운영체제 셸에서 파일 형식과 대상 서버에 맞는 **한 가지만** 실행합니다.
SQL을 실행한 서버·데이터베이스·소유자와 도구의 접속 대상이 일치하는지 확인하세요.

다음의 `SYS`와 `MANAGER`는 초기 실습 환경의 예시입니다. 운영 환경의 실제 비밀번호를 명령 이력에 남기지 마세요.

### 기본 가져오기

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_no_header.csv
```

헤더가 없으므로 `-H`를 지정하지 않습니다. 위의 예시라면 2건이 입력 대상입니다.

### 헤더가 있는 CSV 파일 가져오기

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

여기서는 `-H`가 제목 행을 제외합니다. 같은 이름이 없는 빈 대상이라면 4건 성공, 0건 실패가 기대 결과입니다.
아래 예제들은 입력 환경이 다른 경우에 선택할 옵션입니다.

### 원격 서버에 가져오기

```bash
tagmetaimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

### 탭 구분자 파일

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.tsv -D '\t' -H
```

### MS949 인코딩 파일 {#euc-kr-인코딩-파일}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_kr.csv -E MS949 -H
```

## 동작 방식

- `-t`는 자동으로 논리 TAG를 METADATA 대상으로 바꾸지 않습니다. 논리 테이블 meta_demo_tag의
  대상은 `_META_DEMO_TAG_META`입니다. 이 이름은 도구의 입력 대상 지정에만 사용합니다.
- 이미 존재하는 태그 이름은 일반 METADATA INSERT에서 오류이며 실패 건수와 bad/log 파일로 확인합니다.
- 측정값이 먼저 들어와 이름이 이미 등록됐다면 메타데이터를 변경하는 SQL을 선택하세요.
- 소량의 신규 태그는 `machsql`에서 논리 TAG 테이블에 `INSERT ... METADATA`로 입력할 수 있습니다.

```sql
-- machsql에서 직접 메타데이터 삽입
INSERT INTO meta_demo_tag METADATA (name, unit, location)
VALUES ('sensor_005', 'volt', 'Panel-Room');
```

## 입력 결과 확인

1. 명령 완료 요약에서 성공·실패 건수의 합을 헤더 제외 입력 행 수와 대조합니다.
2. 중복이 있다면 `-l`과 `-b`로 남긴 파일에서 해당 이름을 확인합니다. 원본 전체를 다시 넣지 않습니다.
3. 실제 등록된 태그와 컬럼 값은 [메타데이터 조회](/kr/dbms-v2/tables/tag/tagmetaimport/) 절차로 확인합니다.

## 주의 사항

- TAG 테이블이 사전에 생성되어 있어야 합니다.
- CSV 파일의 컬럼 순서는 TAG 테이블의 메타 컬럼 순서와 일치해야 합니다.
- `BASETIME` 컬럼(`time`)과 `SUMMARIZED` 컬럼(`value`)은 메타데이터 파일에 포함하지 않습니다.

기존 값 변경은 `UPDATE meta_demo_tag METADATA ...` 또는 명시적인 SQL UPSERT로 수행합니다.
실습을 끝내면 직접 만든 논리 테이블만 정리합니다. `-t`에 지정한 내부 이름으로 테이블을 삭제하지 마세요.
재현 가능한 신규 입력과 재입력 실패 예제는 [메타데이터 일괄 등록](/kr/dbms-v2/tables/tag/tagmetaimport/)을
참고하십시오. `_LAST_UPDATE_TIME`은 새 메타데이터 입력과 실제 값 변경 시 서버가 관리합니다.
