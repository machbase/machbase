---
type: dbms
title: "인스턴스·DB·테이블 선택"
weight: 20
toc: true
description: "이름 생략과 명시의 차이와 테이블별 포함 범위"
nextstep: backup/disk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "backup" "백업 SQL 만들기" >}}

아래 세 명령은 각각 별도의 새 경로를 사용합니다. 기본 DB에서 이름을 생략하면 모든 활성 DB와 사용자·권한, 카탈로그, 정책과 STAGE 정의를 포함합니다. 삭제된 DB, 임시 객체, 마운트 이미지와 STAGE 파일은 제외합니다.

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
BACKUP DATABASE SALES INTO DISK = '/backup/sales/another';
```

## 테이블 선택 {#table}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

수동 TABLE 백업은 현재 DB에서 찾습니다. 소유자를 생략하면 실행 계정입니다. 다른 DB의 테이블은 USE로 먼저 이동합니다. 정책에서만 `DB.소유자.테이블`을 쓸 수 있습니다.

- LOG, TAG, KEYVALUE, LOOKUP, TRANSACTION을 지원합니다. TAG는 메타데이터와 정적 ROLLUP 결과를 포함합니다. 사용자 정의 ROLLUP의 별도 결과 테이블은 따로 보관하세요.
- 내부 테이블·VIEW·VOLATILE·마운트 별칭은 단독 백업할 수 없습니다. DB 이미지에서 VOLATILE은 정의만 보존합니다.
