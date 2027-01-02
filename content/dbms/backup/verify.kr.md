---
type: dbms
title: "무결성 검증 · VERIFY"
weight: 110
toc: true
description: "공유 블록을 포함한 검증과 복원 시험"
nextstep: backup/mount
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[첫 실습](/kr/dbms/backup/first/)에서 SYS가 생성한 시점을 확인합니다. 증분을 만들었다면 두 번째 명령으로 재사용한 데이터까지 검증합니다.

```sql
VERIFY BACKUP '/backup/sales/full';
VERIFY BACKUP '/backup/sales/inc1';
```

1. `SHOW BACKUP`에서 범위, 대상, 생성 시각과 복사 상태를 확인합니다.
2. `VERIFY BACKUP`은 매니페스트와 파일 구성, 블록 길이, 압축 해제 결과와 체크섬을 검사합니다. 마운트 조회가 성공해도 읽지 않은 구간이 남으므로 검증을 생략하지 마세요. S3는 공유 블록의 읽기 비용도 발생합니다.
3. 별도 환경에서 실제 복원, 재기동, 표본 조회와 쓰기를 시험합니다. 대상 사용자의 존재와 [복원 제약](/kr/dbms/backup/online/#limits)은 별도로 확인합니다.

오류 시 원본을 보존하고 [장애 대응 절차](/kr/dbms/backup/troubleshooting/)에 따라 정상 사본을 찾습니다.
