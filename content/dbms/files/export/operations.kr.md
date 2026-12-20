---
type: dbms
title: COPY 반출 권한과 임시 디스크
weight: 110
toc: true
description: 원본을 읽는 권한, 결과를 쓰는 권한과 다시 조회하는 권한을 구분하고 임시 저장 공간을 점검합니다.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/operations/
  - /dbms-9.0/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

조회한 값이 화면에 보이더라도 새 파일에 기록하려면 대상의 권한이 별도로 필요합니다.
관리자 SYS는 현재 데이터베이스의 기존 사용자에게 실제 사용하는 경로만 허용합니다.
준비된 문장도 실행할 때마다 권한을 다시 확인합니다.

| 실행할 작업 | 원본에 필요한 권한 | 출력에 필요한 권한 |
|---|---|---|
| [STAGE에 반출](/kr/dbms/files/stage/quick-start/#export) | 테이블 SELECT 또는 입력 STAGE의 READ | 출력 STAGE의 READ WRITE 모드와 WRITE 권한 |
| 테이블·뷰 결과 반출 | SELECT | 대상 DIRECTORY 또는 ENDPOINT의 COPY |
| 파일 형식 변환 | [원본 READ](/kr/dbms/files/read/operations/) | 직접 경로 COPY 또는 STAGE WRITE |
| 저장한 파일을 다시 조회 | 방금 저장한 파일의 READ | 없음 |
| `COPY FROM FILE`로 테이블 적재 | 파일 READ | [대상 테이블 INSERT](/kr/dbms/files/read/operations/#load-access) |

로컬 파일에는 서버 실행 계정의 OS 권한, 원격 객체에는 저장소가 요구하는 권한도 필요합니다.

STAGE에 부여한 WRITE와 직접 경로에 부여한 COPY는 서로 독립적입니다. 저장소에서 쓰기를 허용해야 하는 조건은 같습니다.

DIRECTORY는 절대경로로 지정한 디렉터리와 그 하위에 적용됩니다. ENDPOINT는 HTTPS 스킴, 호스트, 유효 포트, 자격증명 출처를 비교합니다. 기본 포트는
443입니다. 경로, 쿼리, 호스트 패턴은 지정할 수 없습니다. 객체 키 제한은 스토리지에서 설정합니다.

## 필요한 권한만 부여하기

아래 스크립트에는 권한 부여와 회수 문장이 모두 들어 있습니다. 계정 `exporter`는 실습용 예시입니다. **파일 전체를 한 번에 실행하지 마세요.**

[08-privileges.sql](/assets/dbms-9.0/dfe/sql/08-privileges.sql)

사용할 대상에 해당하는 문장만 실행합니다. S3는 서버 설정에 맞춰 PROFILE 또는 USING ENVIRONMENT를 선택합니다. HTTPS PUT은 두 절을 모두 생략합니다.

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

## 실습에서 부여한 권한 회수하기

[사용자 계정으로 반출](/kr/dbms/files/export/getting-started/#한-행-저장하고-읽기)하고 결과를 확인한 뒤,
이번 실습에서 추가한 권한에 해당하는 문장만 실행하세요. 기존 업무에 사용하던 권한은 유지합니다.

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

## 임시 저장 공간과 취소

`READ_REMOTE_MAX_SPOOL_BYTES`는 한 문장이 동시에 사용하는 임시 저장량을 제한합니다(기본 1,000,000,000,000바이트). `DBS_PATH`
아래의 원격 READ 입력, NPY·NPZ·HDF5 작업 파일, HTTPS 출력을 합산합니다. 대상 파일시스템의 여유 공간도 확인합니다.

실패하거나 취소하면 임시 파일을 정리하고 진행 중인 multipart 업로드 중단을 요청합니다. 완료 여부가 불확실하면 재실행 전에 원격 객체를 확인합니다.

[S3 객체 저장](/kr/dbms/files/export/s3/) · [HTTPS PUT](/kr/dbms/files/export/https/) · [문제 해결과 지원 범위](/kr/dbms/files/export/troubleshooting/)
