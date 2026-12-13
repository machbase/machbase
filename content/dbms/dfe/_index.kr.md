---
type: docs
title: '13. DFE(DIRECT FILE EXPORT)'
weight: 130
toc: true
aliases:
  - /dbms-9.0/dfe/
---

{{< dbms_since "v9.0.0" >}}

DFE(Direct File Export)는 SELECT 결과를 파일 또는 객체 하나로 저장합니다. COPY로 테이블, 뷰, 집계 결과 또는 다른 파일에서 읽은 행을 내보낼 수 있습니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

Linux, macOS, Windows의 Standard Edition에서 지원합니다. Parquet 출력에는 Arrow, HDF5 출력에는 HDF5 라이브러리, 원격 저장에는
libcurl이 포함된 빌드가 필요합니다.

첫 파일은 13.1에서 만듭니다. CSV를 Parquet으로 변환하려면 13.8, DB에 있는 데이터를 추출하려면 13.9를 참고하세요.

## 구성

- [13.1 시작하기](./getting-started/)
- [13.2 COPY 기본 문법과 저장 모드](./syntax/)
- [13.3 로컬 파일과 file URI](./local/)
- [13.4 출력 포맷별 상세 사용법](./formats/)
- [13.5 데이터 타입과 NULL 처리](./types/)
- [13.6 S3 객체 저장](./s3/)
- [13.7 HTTPS PUT](./https/)
- [13.8 DFQ와 DFE를 이용한 파일 변환](./conversion/)
- [13.9 테이블 데이터 추출과 분석 결과 저장](./table-export/)
- [13.10 애플리케이션에서 COPY 실행하기](./clients/)
- [13.11 권한과 운영](./operations/)
- [13.12 문제 해결과 지원 범위](./troubleshooting/)

[실습 CSV 파일](/assets/dbms-9.0/dfe/samples.zip) · [SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/kr/dbms/dfq/) · [COPY SQL](/kr/dbms/reference/sql/syntax/copy-syntax/)
