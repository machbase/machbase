---
type: dbms
title: TO_IPV4
weight: 320
toc: true
hiddenNav: true
funcgroup: 변환
description: 문자열을 IPv4 값으로 변환합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT TO_IPV4('192.0.2.1');
```

**이 입력의 결과 타입**  `IPV4`

**예상 결과**  `192.0.2.1`

함께 보기 · [TO_IPV4_SAFE](/kr/dbms/sql/functions/to-ipv4-safe/)

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

IPv4의 각 숫자는 0~255입니다. `256.0.0.1`이나 구분자가 잘못된 IPv6 `2001:::1`은 변환 오류입니다. 입력 점검 시 `TO_IPV4_SAFE('256.0.0.1')`와 `TO_IPV6_SAFE('2001:::1')`은 모두 NULL을 반환합니다.

주어진 문자열을 IPv4 타입으로 변환합니다. 문자열을 숫자 값으로 변환할 수 없으면 TO_IPV4()는 오류를 반환하고 작업을 중단합니다.

반면 TO_IPV4_SAFE()는 오류 발생 시 NULL을 반환하므로 작업을 계속할 수 있습니다.

```sql
TO_IPV4(string_value)
TO_IPV4_SAFE(string_value)
```

```sql
Mach> CREATE LOG TABLE ipv4_table (c1 varchar(100));
Created successfully.

Mach> INSERT INTO ipv4_table VALUES('192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipv4_table VALUES('     192.168.0.2    ');
1 row(s) inserted.

Mach> INSERT INTO ipv4_table VALUES(NULL);
1 row(s) inserted.

Mach> SELECT c1 FROM ipv4_table;
c1
------------------------------------------------------------------------------------
NULL
     192.168.0.2
192.168.0.1
[3] row(s) selected.

Mach> SELECT TO_IPV4(c1) FROM ipv4_table;
TO_IPV4(c1)
------------------
NULL
192.168.0.2
192.168.0.1
[3] row(s) selected.

Mach> INSERT INTO ipv4_table VALUES('192.168.0.1.1');
1 row(s) inserted.

Mach> SELECT TO_IPV4(c1) FROM ipv4_table limit 1;
TO_IPV4(c1)
------------------
[ERR-02068 : Invalid IPv4 address format (192.168.0.1.1).]
[0] row(s) selected.

Mach> SELECT TO_IPV4_SAFE(c1) FROM ipv4_table;
TO_IPV4_SAFE(c1)
-------------------
NULL
NULL
192.168.0.2
192.168.0.1
[4] row(s) selected.
```
