---
type: dbms
title: TS_CHANGE_COUNT
weight: 328
toc: true
hiddenNav: true
funcgroup: 집계
description: 첫 값을 한 구간으로 세고 같은 값이 연속하는 동안 추가로 세지 않습니다.
---

**Machbase 9.0 Standard 실행 예제**

모터 가동 상태를 정지 0, 운전 1로 기록합니다. 0, 1, 1, 0은 상태가 두 번 바뀌고 세 구간으로 나뉩니다.

빈 실습 DB에 `V2F_STATE` 테이블이 없는지 확인한 후 순서대로 실행하세요.

```sql
CREATE LOG TABLE V2F_STATE (id INTEGER, v INTEGER);
INSERT INTO V2F_STATE VALUES(1,0);
INSERT INTO V2F_STATE VALUES(2,1);
INSERT INTO V2F_STATE VALUES(3,1);
INSERT INTO V2F_STATE VALUES(4,0);
SELECT TS_CHANGE_COUNT(v) FROM V2F_STATE;
```

결과는 3입니다. 값이 같은 연속 행을 묶으면 0, 1, 0의 세 구간입니다.

입력 테이블을 직접 읽어야 합니다. JOIN이나 인라인 뷰를 사용하면 순서를 보장할 수 없어 오류가 발생합니다.

실습 후 직접 만든 테이블만 정리합니다.

```sql
DROP TABLE V2F_STATE;
```

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

첫 번째 NULL도 한 구간입니다. NULL이 연속되면 같은 구간이고 값에서 NULL로, NULL에서 값으로 넘어갈 때마다 새 구간입니다.

| 관측 순서 | 결과 |
|---|---:|
| 1, 1, 2, 2 | 2 |
| NULL, NULL, NULL | 1 |
| NULL, 1, 1, NULL | 3 |
| 입력 행 없음 | NULL |

같은 값이 이어지는 구간의 개수를 반환합니다. 첫 번째 값도 새 구간의 시작으로 셉니다.

입력 데이터가 시간순으로 입력된다는 것을 보장할 수 없으므로 1) Join 또는 2) Inline view와 함께 사용할 수 없습니다.
VARCHAR 타입은 지원하지 않습니다.

* **Cluster Edition에서는 사용할 수 없습니다.**

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> CREATE LOG TABLE ipcount_table (id INTEGER, ip IPV4);
Created successfully.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> SELECT id, TS_CHANGE_COUNT(ip) from ipcount_table GROUP BY id;
id          TS_CHANGE_COUNT(ip)
------------------------------------
2           2
1           4
[2] row(s) selected.
```
