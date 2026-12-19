---
type: dbms
title: "서버 설정 변경과 적용 확인"
weight: 40
toc: true
description: "설정 파일을 고친 뒤에도 값이 달라지지 않으면 적용 대상, 재시작 조건, 세션별 설정을 차례로 확인합니다."
aliases:
  - /dbms/operations-configuration-recovery/configuration/
  - /dbms-9.0/operations-configuration-recovery/configuration/
---

{{< dbms_since >}}

| 관찰한 현상 | 첫 확인 | 다음 작업 |
|---|---|---|
| 파일 값을 바꿔도 실행값이 같음 | 인스턴스 홈과 실제 설정 파일 | [동적 변경과 재시작 구분](#runtime-변경과-restart) |
| 재시작하니 이전 값으로 돌아감 | 실행 중 변경이 파일에도 반영됐는지 | 유지할 값과 이전 파일을 대조 |
| 특정 앱만 시각이 다름 | 세션과 연결 풀의 시간대 | [세션의 실제 설정 확인](#server-timezone) |
| Express에서 자원 한도가 달라지지 않음 | [라이선스별 고정 설정](/kr/dbms/operations/license/) | 에디션 정책과 변경 가능 여부 대조 |

예를 들어 Standard의 PVO 캐시 설정은 활성화 상태와 최대 메모리 등을 실행 중에 바꿀 수 있지만,
샤드 수는 재시작해야 바뀝니다. [캐시 설정별 조건](/kr/dbms/reference/configuration/pvo-cache/)과
[서버 설정 레퍼런스](/kr/dbms/reference/configuration/configuration/)에서 정확한 키를 찾으세요.

<a id="file-config-configuration"></a>

## 설정 파일

기본 설정 파일은 `$MACHBASE_HOME/conf/machbase.conf`입니다. 패키지와 서비스 구성에 따라
다른 파일을 사용할 수 있으므로 시작 명령과 실제 환경을 확인합니다.

변경 전에는 다음을 기록합니다.

- 파일 경로, 소유자, 권한
- 변경할 설정 속성의 현재 파일값과 `V$PROPERTY` 값
- 단위와 허용 범위
- 실행 시점 변경 가능 여부와 재시작 필요 여부
- 관련 노드와 인스턴스 범위
- 롤백 값과 검증 SQL

비밀번호, AUTH KEY, 라이선스 내용을 일반 설정 백업이나 작업 기록에 포함하지 않습니다.

<a id="alter-start-restart-configuration-runtime"></a>

<a id="runtime-변경과-restart"></a>

## 실행 중 변경과 재시작

`ALTER SYSTEM SET`은 지원되는 일부 설정 속성만 실행 시점에 변경합니다. 문서에 예시가 있다는
이유로 임의 설정 속성을 실행하지 않습니다.

```sql
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

1. 설정 레퍼런스에서 동적 변경 지원 여부를 확인합니다.
2. 유지보수 범위와 영향받는 연결 및 쿼리를 정합니다.
3. 현재값을 저장합니다.
4. 검증 환경 또는 제한된 워크로드에서 한 설정 속성만 변경합니다.
5. 응답 시간, 처리량, 메모리, I/O와 오류를 비교합니다.
6. 유지할 값은 설정 파일에도 반영해 재시작 후 되돌아가지 않게 합니다.
7. 재시작 후 `V$PROPERTY`와 기능 테스트로 적용을 확인합니다.

<a id="parameters-configuration"></a>

<a id="property-찾기"></a>

## 설정 속성 찾기

```sql
SELECT NAME, VALUE FROM V$PROPERTY
WHERE NAME LIKE 'PVO_CACHE%' ORDER BY NAME;
```

행이 없으면 오타, 서버 버전, 에디션 또는 해당 키의 지원 종료 여부부터 확인합니다.
[버전 변경 사항](/kr/dbms/reference/support-scope-constraints/compatibility-version/)에서
무시되는 과거 설정과 오류로 거부되는 설정을 구분하세요.
정확한 이름을 알고 있을 때는 `NAME = '...'`로 조회합니다. 이름이 비슷한 설정 속성을
추정해 설정하지 않습니다.

<a id="memory-configuration"></a>

<a id="memory-설정"></a>

## 메모리 설정

프로세스 상한, 테이블스페이스와 캐시, 입력 버퍼, 쿼리와 세션의 일시 메모리를 하나의
예산으로 봅니다. OS와 같은 호스트의 다른 프로세스에 필요한 메모리도 남깁니다.

- 정상 및 최대 부하 워크로드의 resident 메모리와 available 메모리
- swap 발생 여부와 증가 시각
- 동시 쿼리, Appender, 세션 수
- PVO, Min-Max, LOOKUP과 VOLATILE 등 캐시 사용량
- 인덱스 생성, 정렬, 집계 같은 일시 작업

고정 비율이나 예시 바이트 값을 그대로 적용하지 않습니다.

<a id="network-session-configuration"></a>

<a id="network와-session"></a>

## 네트워크와 세션

리스너 주소와 포트, 최대 세션, 연결 및 쿼리 시간 제한은 애플리케이션 연결 수와
장애 격리 요구사항을 기준으로 정합니다. 방화벽과 바인딩을 별도 검증하고, 최대 세션을
늘리기 전에 연결 누수와 연결 풀 설정을 확인합니다.

```sql
SELECT ID, USER_NAME, USER_IP, LOGIN_TIME, CLIENT_TYPE
FROM V$SESSION ORDER BY LOGIN_TIME DESC;
```

<a id="storage-checkpoint-configuration"></a>

<a id="storage와-checkpoint"></a>

## 스토리지와 체크포인트

`DBS_PATH`, 체크포인트, direct I/O, I/O 스레드 관련 설정은 데이터 위치와 복구 시간에
직접 영향을 줍니다. 운영 데이터 파일을 수동 이동하거나 다른 경로를 추정하지 마십시오.

- 실제 데이터 및 백업 경로와 파일 시스템을 확인합니다.
- 체크포인트 시간과 장치 지연 시간을 같은 시각에서 비교합니다.
- 재시작이 필요한 설정은 서비스 중단과 복구 절차를 준비합니다.
- 변경 후 정상 재시작과 백업 및 복원을 검증합니다.

<a id="timezone"></a>

## 시간대

{{< dbms_since "v9.0.0" >}} 아래 예시는 같은 UTC 순간을 서로 다른 지역에서 표시한 결과입니다.

{{< dbms-lab "timezone" "동일한 시점의 UTC·서울·뉴욕·베를린 시간 대조" >}}

시각이 9시간 차이 난다면 표본 한 건의 원본 시간, 입력 도구의 시간대와 조회 세션 시간대를
대조합니다. 예를 들어 00시 UTC와 09시 KST는 같은 순간입니다. 원래 순간이 같은데 현지 표시만
다른 경우 값을 다시 입력하면 중복이 생길 수 있습니다. epoch 단위와 `DATETIME` 정밀도도 함께 확인하세요.

<a id="timezone-server-configuration"></a>
<a id="timezone-timezone-server-configuration"></a>

<a id="server-timezone"></a>

## 서버와 세션의 시간대

서버의 기본 시간대와 클라이언트가 선택한 세션 시간대를 구분합니다. 애플리케이션의
문자열 입출력 기준은 지원되는 연결 옵션으로 명시하고, 새 연결에서 `SHOW TIMEZONE`과
표본 `DATETIME` 조회로 확인합니다. 설정 방법은
[시간대 설정 사전](/kr/dbms/reference/configuration/configuration-timezone/)을
참고하십시오. 기존 연결의 세션 설정이 자동으로 변경되는 것은 아닙니다.

<a id="machsql-z"></a>
<a id="timezone-machsql-z"></a>

## machsql `-z`

이하 예제는 `MACH_SAMPLE_PASSWORD`에 실습 계정 비밀번호가 지정된 경우입니다.
명령행 인자가 프로세스 목록에 표시될 수 있으므로 공유 호스트에서는 주의합니다. 대화형
machsql에서 비밀번호 입력 안내를 받으려면 `-p "$MACH_SAMPLE_PASSWORD"`를 생략합니다.

```bash
"$MACHBASE_HOME/bin/machsql" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900
```

입력, 출력 문자열이 해당 오프셋으로 해석, 표시되는지 표본으로 확인합니다.

<a id="machloader-z"></a>
<a id="timezone-machloader-z"></a>

## machloader `-z`

이 명령은 실제로 데이터를 입력합니다. 빈 실습 테이블과 헤더 없는 파일을 사용하세요.

```bash
"$MACHBASE_HOME/bin/machloader" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900 \
  -i -t SENSOR_LOG -d /data/sensor.csv
```

CSV 원본의 시간대와 날짜 형식을 함께 문서화합니다.

<a id="connection-cli-jdbc-net-timezone"></a>
<a id="timezone-connection-cli-jdbc-net-timezone"></a>

<a id="sdk-connection-timezone"></a>

## SDK 연결 시간대

[개발 및 연동](/kr/dbms/connect/)에서 해당 SDK의 연결 옵션을 확인합니다.
새 연결과 풀에서 재사용한 연결이 같은 표본 값을 같은 시간대로 표시하는지 대조합니다.

## 변경 기록

| 항목 | 기록 |
|------|------|
| 대상 | 호스트, 인스턴스, 노드, 데이터베이스 |
| 변경 | 설정 속성과 이전 및 새 값 |
| 근거 | 기준값과 목표 |
| 적용 | 실행 시점 또는 재시작 |
| 검증 | SQL, 워크로드, OS 지표 |
| 롤백 | 값, 실행 순서, 담당자 |

확인되지 않은 추천값이나 과거 릴리스의 기본값을 현재 설정으로 간주하지 않습니다.
