---
type: dbms
title: "압축과 병렬 처리"
weight: 90
toc: true
description: "LZ4와 작업 수 선택"
nextstep: backup/show
---

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/compressed'
    WITH (COMPRESSION = LZ4, PARALLEL = 8);
SHOW BACKUP '/backup/sales/compressed';
```

DISK와 S3의 기본값은 `COMPRESSION = NONE`, `PARALLEL = 4`입니다. 병렬 수는 1~32의 정수이며 실제 동시 실행 수는 메모리에 따라 줄어듭니다.

LZ4는 압축 후 작아지는 블록만 압축 상태로 저장합니다. 증분에서는 새로 쓰는 블록에만 적용합니다. 재사용한 블록은 변경하지 않습니다.

같은 데이터로 새 경로마다 설정을 하나씩 바꿔 [ELAPSED_MS, UPLOADED_BYTES, REUSED_BYTES](/kr/dbms/backup/monitor/)를 비교하세요. CPU와 네트워크, 원본 입력 지연도 함께 기록합니다.
