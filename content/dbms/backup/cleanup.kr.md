---
type: dbms
title: "시점 삭제와 공간 회수"
weight: 170
toc: true
description: "공유 객체를 유지하면서 불필요한 시점 삭제"
nextstep: backup/policy
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "reclaim" "공유 객체와 공간 회수 실습" >}}

위 실습은 크기가 같은 가상 객체를 사용합니다. 참조가 하나라도 남은 객체는 전체를 유지합니다. 예시에서는 B가 자동 회수되지 않은 상황을 가정합니다. 시점의 논리 크기와 회수량은 다릅니다.

## 삭제 전후 대조 {#drop}

> **full 삭제 후 그 시점으로 복원할 수 없습니다.** 모든 실습과 별도 사본 검증을 마친 뒤에만 주석을 풉니다. 관련 마운트를 해제하고 검증·복원·증분 작업이 끝났는지 확인하세요.

[10-cleanup.sql](/assets/dbms/backup/10-cleanup.sql)

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
SHOW BACKUP '/backup/sales';
VERIFY BACKUP '/backup/sales/inc1';
-- RECLAIM BACKUP '/backup/sales';
```

DROP에는 시점 하나를 지정합니다. 남은 inc1이 참조하는 데이터를 보존하므로 삭제한 경로를 바로 재사용할 수 없습니다. 최초 전체 이름은 같은 그룹의 후속 증분에 재사용할 수 없습니다.

## RECLAIM {#reclaim}

삭제 시 미사용 객체를 자동 정리합니다. 중단되거나 보류된 경우 SYS가 **부모**에서 수동 회수합니다. 남은 참조와 삭제 기록, 체크섬을 검사하므로 S3 읽기 비용이 발생합니다. 상태가 불분명하면 관리 정보를 먼저 복구하세요.
