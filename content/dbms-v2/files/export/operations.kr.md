---
type: dbms-v2
title: 파일 반출 · 권한과 운영
weight: 110
toc: true
original: /kr/dbms/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

현재 데이터베이스에서 SYS가 기존 사용자에게 대상 COPY 권한을 부여합니다. 테이블·뷰에는 조회 권한이 필요합니다. READ 입력에는 별도 READ 권한이 필요합니다.
준비된 문장도 실행마다 권한을 다시 확인합니다.

DIRECTORY는 절대경로로 지정한 디렉터리와 그 하위에 적용됩니다. ENDPOINT는 HTTPS 스킴, 호스트, 유효 포트, 자격증명 출처를 비교합니다. 기본 포트는
443입니다. 경로, 쿼리, 호스트 패턴은 지정할 수 없습니다. 객체 키 제한은 스토리지에서 설정합니다.

## 필요한 권한만 부여하기

08은 문장별로 사용하세요. 파일 전체를 실행하면 부여한 권한을 즉시 회수합니다.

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

[S3 객체 저장](/kr/dbms-v2/files/export/s3/) · [HTTPS PUT](/kr/dbms-v2/files/export/https/) · [문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/)
