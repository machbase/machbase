---
type: dbms-v2
toc: true
title: 진동 파형을 HDF5에 저장한 뒤 원소 수 대조
weight: 200
description: 세 축을 측정하는 장비에서 한 축만 값이 빠지거나 측정 자체가 없는 경우를 구분합니다.
nextstep: cookbook/manual-search
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

HDF5를 지원하는 빌드와 쓰기 권한이 있는 빈 실습 디렉터리를 준비합니다.
출력 파일 `axis-v2.h5`와 `EDGE_AXIS` 테이블이 없는지 확인하고 경로를 바꿉니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/array-export.sql)

```sql
CREATE LOG TABLE EDGE_AXIS (id INTEGER, a DOUBLE[3]);
INSERT INTO EDGE_AXIS VALUES (1, [1, NULL, 3]);
INSERT INTO EDGE_AXIS VALUES (2, []);
INSERT INTO EDGE_AXIS VALUES (3, NULL);
INSERT INTO EDGE_AXIS VALUES (4, [1, 2]);
COPY (SELECT id, a FROM EDGE_AXIS ORDER BY id)
TO FILE '/srv/export/axis-v2.h5' FORMAT HDF5;
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/axis-v2.h5', 'format=hdf5', 'group=/')
ORDER BY id;
```

## 결과 해석

| ID | 복원한 배열 | 길이 |
|---:|---|---:|
| 1 | `[1, NULL, 3]` | 3 |
| 2 | `[]` | 0 |
| 3 | NULL | NULL |
| 4 | `[1, 2]` | 2 |

배열 안의 NULL도 한 자리를 차지합니다. 측정이 없던 빈 배열과 배열 값 자체가 없던 NULL도 서로 다르게 돌아옵니다.

## 내 데이터에 적용할 때

원소를 각각의 열로 내보내려면 SELECT id, a[0], a[1], a[2]로 지정합니다. 이때 실제 원소 수까지 복원해야 한다면 별도로 저장하세요.

[포맷별 배열 복원 규칙](/kr/dbms-v2/files/export/types/#numeric-arrays)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [배열 테이블 정리](/assets/dbms-v2/cookbook/array-cleanup.sql)

정리 SQL은 `EDGE_AXIS`만 삭제합니다. 출력 파일은 남으므로 다시 실습할 때는
새 파일 이름을 쓰고 `COPY`와 `READ`의 경로를 함께 바꾸세요.
