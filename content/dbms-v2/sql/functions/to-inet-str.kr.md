---
type: dbms-v2
title: TO_INET_STR
weight: 319
toc: true
hiddenNav: true
funcgroup: 변환
description: IP 주소를 정해진 인터넷 주소 표기로 변환합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_INET_STR(TO_IPV4('192.0.2.1'));
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `192.0.2.1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`TO_INET_STR(ipv4_value)`는 `IPV4` 값을 점으로 구분된 십진 문자열로 변환합니다.

```sql
TO_INET_STR(ipv4_value)
```

```sql
SELECT TO_INET_STR(TO_IPV4('192.168.0.1'));
```
