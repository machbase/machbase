---
type: dbms
title: Node.js와 TypeScript 클라이언트
weight: 70
toc: true
description: Node.js 서버에서 첫 조회와 TypeScript 준비문을 실행하고, 수집 배치와 트랜잭션의 성공 여부를 확인합니다.
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/node-js-typescript/
  - /dbms/reference/sdk-api/node-js-typescript/
  - /dbms-9.0/development-tools-integration/node-js-typescript/
  - /dbms-9.0/reference/sdk-api/node-js-typescript/
---

{{< dbms_since >}}

**Node.js 클라이언트**는 JavaScript와 TypeScript 프로그램에서 비동기 방식으로 Machbase에
요청을 보냅니다. 응용 프로그램은 조회가 끝날 때까지 다른 일을 처리하고, 결과가 도착하면 콜백이나 `Promise`를
통해 행을 받습니다. TypeScript에서는 실행 전에 호출 인자와 결과를 다루는 코드의 타입도 확인할 수 있습니다.

센서 수집 서버에서 `@machbase/ts-client`를 사용하면 별도의 네이티브 모듈 없이
Machbase Standard Edition에 접속할 수 있습니다. 조회 앱은 아래 첫 연결을 확인한 다음
[준비문으로 같은 조건 반복 조회](#prepare-reuse)를 따라 하세요.
수집 앱은 [배치 전송](#append-log)과 [열린 세션으로 계속 전송](#append-tag)을 비교합니다.

## 데이터 변경 없이 첫 연결 확인 {#first-query}

[공통 연결 환경](/kr/dbms/connect/#공통-연결-정보)의 `MACH_HOST`, `MACH_PORT`, `MACH_USER`,
`MACHBASE_PASSWORD`를 프로그램을 실행하는 셸에 설정합니다.
[패키지 설치](#설치) 후 Node.js에서 그대로 실행할 수 있는 CommonJS 예제입니다. 브라우저에는 DB 접속 정보나 이 코드를 배포하지 않습니다.

**check-server.cjs**

```javascript
const { createConnection } = require('@machbase/ts-client');

async function check() {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const [rows] = await conn.query('SELECT EDITION FROM V$VERSION');
    console.table(rows);
  } finally {
    await conn.end();
  }
}

check().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
```

```bash
node check-server.cjs
```

Standard 서버라면 `STANDARD`가 한 행에 표시됩니다. `MODULE_NOT_FOUND`가 나오면 프로젝트의 패키지 설치 위치를 확인하세요. `ECONNREFUSED`가 나오면 앱 실행 호스트에서 본 서버 주소와 포트를 확인합니다.

## 개요

| 작업 | 선택할 호출 | 확인할 값 |
|---|---|---|
| 현재 연결에서 조회 | `conn.query(sql)` | 구조 분해로 받은 `[rows, fields]` |
| 값만 바꿔 조회 | `conn.prepare(sql)` → `stmt.execute(values)` | 결과를 읽고 `stmt.close()` |
| 한 묶음 입력 | `conn.appendBatch()` | 추가·실패 건수 |
| 연속 입력 | `conn.appendOpen()` → `stream.append()` | `stream.close()`의 응답과 실제 저장 행 |
| 여러 변경을 함께 확정 | [트랜잭션](#transaction) | 확정·취소 결과를 확인한 뒤 연결 반환 |

## 다중 데이터베이스

설정 객체 또는 URL의 `database`에 초기 데이터베이스 이름을 지정합니다.
첫 연결의 `createConnection` 설정에 `database: 'FACTORY_A'`를 추가하고
`try` 블록을 다음 코드로 바꾸세요. 두 데이터베이스에 접근 가능한 계정이 필요합니다.

```typescript
const [before] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(before);
await conn.execute('USE FACTORY_B');
const [after] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(after);
```

결과에 `FACTORY_A`, `FACTORY_B`가 차례로 표시됩니다.
전용 조회 속성이 없으므로 작업 도중에도 `CURRENT_DATABASE()`로 현재 대상을 확인하세요.

Appender와 준비된 문장은 open/prepare 시점의 데이터베이스에 고정됩니다. 세부 규칙은
[다중 데이터베이스 운영 가이드](/kr/dbms/operations/admin/multi-database/#95-nodejs)를
참조하십시오.

## 설치

### 요구 사항

- Node.js 18 이상(LTS 권장)
- 접속 가능한 Machbase 서버(스탠더드 에디션)

### npm에서 설치

프로젝트 디렉터리에서 패키지 관리자를 하나 골라 설치합니다.

```bash
npm install @machbase/ts-client
```

Yarn은 `yarn add @machbase/ts-client`, pnpm은 `pnpm add @machbase/ts-client`를 사용합니다.

### 오프라인 설치

서버용 패키지를 파일로 받았다면 파일을 복사한 디렉터리에서 실행합니다.
아래 파일명은 1.2.0 예시입니다. 설치 파일에 포함되지 않은 의존 패키지도
오프라인 캐시에 준비해야 합니다.

```bash
npm install --offline ./machbase-ts-client-1.2.0.tgz
```

### 설치 확인

```bash
npm ls @machbase/ts-client
node -e "const { createConnection } = require('@machbase/ts-client'); console.log(typeof createConnection)"
```

마지막 줄이 `function`이면 모듈을 찾았습니다. [첫 연결](#first-query)로 돌아가 서버까지 확인하세요.
Node.js 서버에서 TCP로 연결하므로 브라우저의 웹소켓 클라이언트로는 사용할 수 없습니다.

이전 1.0.1은 같은 버전 이름의 배포본 간에도 이름 기반 바인딩, NULL 허용 여부, PK,
ROWID, TRANSACTION 관련 기능에 차이가 있습니다. 이전 앱을 옮길 때는 사용 중인 배포본의
지원 목록과 필요한 동작을 확인하세요. 트랜잭션 메서드는 아래에서 1.2.0 기준으로 설명합니다.

## 빠르게 시작하기

TypeScript 프로젝트에서는 다음 파일을 컴파일해 실행합니다.
환경 변수는 [첫 연결](#first-query)과 같습니다. 기존 앱의 `MACH_PASS`도 예제에서 읽을 수 있도록
보조 변수로 두었습니다. 별도 이름은 새 코드에 필요하지 않습니다.

```typescript
// src/example.ts
import { createConnection } from '@machbase/ts-client';

async function listTables() {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD ?? process.env.MACH_PASS,
  });
  await conn.connect();
  try {
    const [rows] = await conn.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
    console.table(rows);
  } finally {
    await conn.end();
  }
}

listTables().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
```

`?`에 `5`를 바인딩해 테이블 이름을 최대 다섯 개까지 읽습니다.
테이블이 하나도 없으면 빈 결과가 정상입니다. 연결을 따로 점검하려면 [첫 연결](#first-query)을 사용하세요.
아래 API 조각의 `await`는 이 예제처럼 연결을 연 `async` 함수 안에서 호출합니다.

## 자주 발생하는 문제

- **ECONNREFUSED** – 서버 상태(`machadmin -e`), 호스트와 포트, 방화벽의 리스너 포트
  허용 여부를 확인합니다. 기본 SQL 접속 포트는 5656입니다.
- **Authentication failed** – 사용자, 비밀번호와 계정의 접속 권한을 확인하십시오.

## API 참조

### 연결 관리

#### createConnection(config)

Machbase 리스너에 연결하고 데이터베이스 세션을 생성합니다.

| 매개변수 | 타입 | 기본값 | 설명 |
|-----------|------|---------|-------------|
| `host` | 문자열 | `127.0.0.1` | Machbase 서버 IP 또는 호스트명 |
| `port` | number | `5656` | 리스너 포트 |
| `user` | 문자열 | – | 데이터베이스 사용자(기본 `SYS`) |
| `password` | 문자열 | – | 비밀번호(기본 `MANAGER`) |
| `database` | 문자열 | `data` | 데이터베이스 이름 |
| `clientId` | 문자열 | `NPM` | 서버 로그에 표시될 클라이언트 ID |
| `showHiddenColumns` | boolean | `false` | 메타데이터에 숨김 컬럼 포함 여부 |
| `timezone` | 문자열 | 빈 값 | 선택적 타임존 식별자 |
| `connectTimeout` | number | 5000 | 소켓 연결 타임아웃(ms) |
| `queryTimeout` | number | 60000 | 명령별 타임아웃(ms) |

```javascript
const conn = createConnection({
  host: process.env.MACH_HOST,
  port: Number(process.env.MACH_PORT),
  user: process.env.MACH_USER,
  password: process.env.MACHBASE_PASSWORD,
});
await conn.connect();
```

소켓 연결 실패, 인증 오류, 핸드셰이크 응답 이상 시 프로미스가 reject됩니다.

#### connect()

서버와의 연결을 엽니다.

```javascript
await conn.connect();
```

#### end()

소켓 연결을 종료합니다. `end()` 호출 이후 추가 작업을 시도하면 에러가 발생합니다.

```javascript
await conn.end();
```

### SQL 실행

#### execute(sql, values?)

결과 집합을 반환하지 않을 수도 있는 명령을 실행합니다. DDL(`CREATE`, `ALTER`, `DROP`)이나 DML(`INSERT`, `UPDATE`, `DELETE`)에 사용하십시오.

```javascript
const [create] = await conn.execute('CREATE TRANSACTION TABLE demo (ID INTEGER, NAME VARCHAR(32))');
console.log('Rows affected:', create.affectedRows); // -> 0 for DDL

await conn.execute('BEGIN');
const [insert] = await conn.execute("INSERT INTO demo VALUES (1, 'alpha')");
console.log('Rows affected:', insert.affectedRows); // -> 1
await conn.execute('COMMIT');
```

Standard Edition에서 단일 `INSERT ... VALUES`가 성공하면 실행 결과의 `rowId`에 ROWID가
포함됩니다. 64비트 정밀도를 보존하기 위해 `number`가 아닌 `bigint`로 처리합니다.

```javascript
const [result] = await conn.execute(
  'INSERT INTO sensor_log(message) VALUES(?)',
  ['started']
);

if (result.rowId !== undefined) {
  const rowId = result.rowId; // bigint
}
```

ROWID가 없는 실행에는 `rowId` 값이 `undefined`입니다. 배치, Append, `INSERT ... SELECT`,
UPSERT의 차이는 [ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를
참고하십시오.

#### query(sql, values?)

행을 반환하는 쿼리를 실행합니다. 반환값은 `[rows, fields]` 형태의 2요소 튜플입니다.

```javascript
const [rows, fields] = await conn.query('SELECT ID, NAME FROM demo ORDER BY ID');
console.table(rows);
```

#### Named Bind Parameter

`execute()`, `query()`와 Prepared Statement의 `execute()`에서 배열은 위치 기반 입력,
plain object는 이름 기반 입력입니다.

```typescript
export type MachbaseNamedBindInput =
  Record<string, MachbaseBindInput>;
export type MachbaseExecuteInput =
  MachbaseBindInput[] | MachbaseNamedBindInput;
```

```javascript
await conn.execute(
  'INSERT INTO demo (ID, NAME) VALUES (:id, :name)',
  { id: 1, name: 'node-client' },
);

const [rows] = await conn.query(
  'SELECT ID, NAME FROM demo WHERE ID = :id OR PARENT_ID = :id',
  { id: 1 },
);
```

Prepared Statement에서도 객체를 전달합니다.

```javascript
const stmt = await conn.prepare(
  'SELECT ID, NAME FROM demo WHERE ID = :id'
);
try {
  const [rows] = await stmt.execute({ id: 1 });
} finally {
  await stmt.close();
}
```

객체 키는 선행 콜론 없이 지정하며 대소문자를 구분합니다. 반복된 이름에는 같은 값이
적용됩니다. 객체 입력과 `?` 자리표시자를 함께 사용하거나, 필요한 키를 누락하거나, SQL에
없는 키를 전달하면 오류를 반환합니다.

| 오류 코드 | 상황 |
|---|---|
| `ERR_MACHBASE_BIND_MISSING` | 필요한 이름이 누락됨 |
| `ERR_MACHBASE_BIND_EXTRA` | SQL에 없는 이름을 전달함 |
| `ERR_MACHBASE_BIND_MIXED` | 이름 기반 자리표시자와 anonymous 자리표시자를 혼용함 |
| `ERR_MACHBASE_NAMED_BIND_UNSUPPORTED` | 서버가 이름 기반 바인딩을 지원하지 않음 |

`fields`의 각 `ColumnMeta` 객체는 `nullable` 속성을 제공합니다.

```typescript
import { ColumnNullable } from '@machbase/ts-client';

const [rows, fields] = await conn.query(
  'SELECT ID, NAME, ID + 1 AS EXPR_VALUE FROM demo ORDER BY ID'
);

for (const field of fields) {
  if (field.nullable === ColumnNullable.NoNulls) {
    console.log(field.name, 'NO_NULLS');
  } else {
    console.log(field.name, 'NULL 처리 필요');
  }
}
```

| 열거형 | 숫자 값 | 의미 |
|--------|:------:|------|
| `ColumnNullable.NoNulls` | `0` | NULL이 될 수 없음 |
| `ColumnNullable.Nullable` | `1` | NULL이 될 수 있음 |
| `ColumnNullable.Unknown` | `2` | 판정할 수 없음 |

`ColumnNullable.Unknown`은 `NOT NULL`을 의미하지 않습니다. NULL이 발생할 수 있는 것으로
처리합니다. SQL 결과의 판정 규칙은
[Nullable 메타데이터 지원 범위](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)를
참고하십시오.

Machbase SQL에서 `''`은 SQL `NULL`이므로 해당 `field.nullable`은
`ColumnNullable.Nullable`이고 결과 행의 값은 JavaScript `null`입니다. 반대로 `''''`는
작은따옴표 한 글자이므로 `ColumnNullable.NoNulls`와 문자열 값 `'`을 반환합니다.

### SELECT 결과의 PRIMARY KEY 메타데이터

Machbase 8.7.0 서버와 해당 버전 SDK를 사용하면 `query()` 또는 `execute()`가 반환하는
`fields` 배열의 `isPrimaryKey`에서 직접 컬럼의 PRIMARY KEY 여부를 확인할 수 있습니다.

```ts
const [rows, fields] = await conn.query(
  'SELECT ID, VALUE, ID + 1 AS ID_EXPR FROM T_PK'
);
for (const field of fields) {
  console.log(field.name, field.isPrimaryKey);
}
```

표현식, 집계식, 외부 조인의 NULL 공급 측 컬럼은 `false`입니다. 이전 버전 서버 또는 SDK와
연결한 경우에는 PK 플래그가 제공되지 않을 수 있습니다.

### Prepared Statement 사용

#### prepare(sql)

서버에 Prepared Statement를 생성합니다.

```javascript
const stmt = await conn.prepare('SELECT NAME FROM demo WHERE ID = ?');
try {
  const [rows] = await stmt.execute([1]);
  console.log(rows); // -> [ { NAME: 'alpha' } ]
} finally {
  await stmt.close();
}
```

반환된 객체에서 제공하는 메서드는 다음과 같습니다.

- `execute(parameters?)` – 문을 실행하고 `[rowsOrPacket, fields]`를 반환합니다.
- `getColumns()` – 컬럼 메타데이터 캐시를 반환합니다.
- `getLastMessage()` – 최근 서버 메시지를 확인합니다.
- `getStatementId()` – 내부 Statement ID를 조회합니다.
- `close()` – 서버 리소스를 정리합니다. 여러 번 호출해도 안전합니다.

`getColumns()`가 반환하는 `ColumnMeta`에도 같은 `nullable` 값이 포함됩니다.

```typescript
const stmt = await conn.prepare('SELECT ID, NAME FROM demo WHERE ID = ?');
for (const column of stmt.getColumns()) {
  console.log(column.name, ColumnNullable[column.nullable]);
}
```

#### Prepared Statement Examples

**Prepared SELECT 재사용:**

```javascript
const select = await conn.prepare('SELECT DEVICE_ID, SENSOR_VALUE FROM sensors WHERE DEVICE_ID = ?');
for (const { id } of samples) {
  const [rows] = await select.execute([id]);
  console.log(`selected ${id}:`, rows);
}
await select.close();
```

**Prepared Upsert:**

```javascript
const upsert = await conn.prepare(
  'INSERT INTO devices (DEVICE_ID, SENSOR_VALUE) VALUES (?, ?) ' +
  'ON DUPLICATE KEY UPDATE SET SENSOR_VALUE = ?',
);
const [result] = await upsert.execute([deviceId, firstValue, firstValue]);
console.log('Affected rows:', result.affectedRows);
await upsert.close();
```

**타입 지정 인자와 NULL 처리:**

```javascript
await update.execute([
  { value: null, type: 'varchar' },
  { value: new Date(), type: 'varchar' },
  { value: 'sensor-200', type: 'varchar' },
]);
```

클라이언트 1.2.0 소스 프로젝트의 TypeScript 예제는 `npm run build` 후
`dist/examples-ts/`에서 확인합니다. 이전 배포본에는 `dist/examples/`를 사용한 예가 있습니다.
예제 도우미는 `MACHBASE_EXAMPLE_*`, `MACHBASE_SMOKE_*`, 로컬 기본 접속 정보
(`SYS/MANAGER@127.0.0.1`) 순서로 값을 찾습니다. 실제 앱의 접속 설정과 구분하세요.

### Append API

#### appendBatch(table, columns, rows, options?)

`appendBatch()`로 **로그 테이블**에 여러 행을 추가합니다. 사용자에게 보이는 컬럼만
전달하면 됩니다(로그 테이블에는 `_arrival_time`,
`_rid`가 자동 포함됩니다).

```javascript
const appendResult = await conn.appendBatch(
  'sensor_log',
  [
    { name: 'ID', type: 'int32' },
    { name: 'NAME', type: 'varchar' },
    { name: 'VALUE', type: 'float64' },
  ],
  [
    [1, 'alpha', 0.5],
    { values: [2, 'bravo', 1.25], arrivalTime: BigInt(Date.now()) * 1_000_000n },
  ],
);
console.log('Appended rows:', appendResult.rowsAppended);
```

지원 컬럼 타입: `int32`, `int64`, `float64`, `varchar`.

- `rows`는 값 배열 또는 `{ values, arrivalTime }` 객체 배열을 받을 수 있습니다. `null`은 Machbase 센티널 값으로 자동 인코딩됩니다.
- `options`는 `arrivalTime`(기본값 1개) 또는 `arrivalTimes`(행별 배열)를 지정할 수 있습니다.
- epoch 나노초를 직접 계산할 때는 먼저 `bigint`로 변환합니다. `number` 곱셈은 안전한
  정수 범위를 넘습니다.

반환값은 `{ table, rowsAppended, rowsFailed, message }` 형태입니다.

> **팁**: "컬럼 건수 does not match" 오류는 대상 테이블이 로그 테이블이 아니거나, 컬럼 순서가 스키마와 일치하지 않을 때 발생합니다. TAG 테이블에는 `appendOpen()`을 사용하십시오.

#### appendOpen(table, columns, options?)

경량 Append 세션을 엽니다. 기본적으로 네이티브 APPEND open/data/close 흐름을 사용하며, 성공한 네이티브 쓰기는 청크별 응답을 반환하지 않습니다.

```javascript
const stream = await conn.appendOpen('sensor_log', [
  { name: 'ID', type: 'int32' },
  { name: 'NAME', type: 'varchar' },
  { name: 'VALUE', type: 'float64' },
]);

await stream.append([
  [1, 'alpha', 0.5],
  [2, 'bravo', 1.25],
]);

await stream.append({ values: [3, 'charlie', 2.5] });
await stream.close();
```

네이티브 Append를 끄고 Prepared Statement 기반으로 강제하려면 `MACHBASE_NATIVE_APPEND=0`을 설정하십시오. 서버가 특정 테이블 타입이나 세션에서 네이티브 Append를 지원하지 않으면 페이사드가 자동으로 Prepared Statement 방식으로 폴백합니다.

TAG 테이블의 `DATETIME` 컬럼에는 `Date` 객체 또는 `bigint` epoch 값을 전달하십시오.

희소 ARRAY는 `appendOpen()`의 ARRAY 값으로 전달할 수 있습니다. 현재
`@machbase/ts-client`는 `columns` 인자가 필수이므로, 전체 행을 입력할 때도 테이블의 입력
컬럼을 순서대로 정의합니다. `appendOpen(table)`이나 빈 컬럼 목록을 통한 자동 추론은
지원하지 않습니다. 아래 예제의 `ID`, `A`가 테이블의 전체 입력 컬럼이면 전체 행 입력입니다.
ARRAY 안에서 입력할 위치는 각 행의 `SparseArray`가 결정합니다.

연결부터 네 행 입력, Close, 조회까지의
[전체 컬럼 정의 예제](/kr/dbms/connect/data-input-load-export/array-append/#node-full-columns)를 참고하십시오.

Machbase DBMS 8.7.0의 선택 컬럼 Append에서는 `name`에 일반 컬럼 또는
`ARRAY_COLUMN[position]`을 지정합니다. 행마다 다른 위치를 입력할 때는
`SparseArray`를 배열 전체 대상에 전달합니다. 요소 위치를 지정한 대상과
`SparseArray.set()`의 위치는 0부터 시작하는 인덱스입니다.

```javascript
const { SparseArray } = require('@machbase/ts-client');

const stream = await conn.appendOpen('array_append_example', [
  { name: 'ID', type: 'int64' },
  { name: 'A', type: 'int32-array' },
]);
const sparse = new SparseArray(4).set(1, 200).set(3, 400);
await stream.append([[2n, sparse]]);
await stream.close();
```

`MACHBASE_NATIVE_APPEND=0`으로 prepared 대체 경로를 강제해도 `SparseArray`를
ARRAY-compatible 값으로 처리합니다. 전체 예제와 NULL 구분은
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를
참고하십시오.

#### append(rows) on an append stream

열린 Append 스트림으로 하나 이상의 행을 전송합니다.

```javascript
const frames = await stream.append([
  ['S-001', new Date(), 1.0],
  ['S-002', new Date(Date.now() + 1), 2.0],
]);
console.log('frames sent:', frames);
```

네이티브 모드에서는 최대 처리량을 위해 성공 응답이 생략되며, 오류가 있을 때만 실패 패킷이 반환됩니다.

### Helper Methods

#### ping()

`SELECT 1 FROM V$TABLES`로 연결 상태를 점검합니다.

```javascript
await conn.ping();
```

#### promise()

익숙한 `.promise()`와 같은 형태의 래퍼를 제공합니다.

```javascript
const p = conn.promise();
await p.ping();
const [rows] = await p.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
```

#### escape, escapeId, format

SQL 문자열을 안전하게 구성하기 위한 유틸리티입니다.

```javascript
const safeName = conn.escapeId('table_name');
const safeValue = conn.escape('user input');
```

## 테스트 및 진단

### 스크립트

다음은 **클라이언트 소스 프로젝트**에 포함된 스크립트입니다. npm 패키지를 설치한
일반 앱에서는 위의 첫 조회로 연결을 확인할 수 있습니다. 통합 시험은 테이블을 생성하고
데이터를 입력하므로 별도 실습 서버에서만 실행하세요.

- `npm run build` – TypeScript 컴파일
- `npm run lint` – `src/`에 ESLint 수행
- `npm run smoke` – 선택적 스모크 테스트(환경변수 없으면 생략)
- `npm test` – 통합 스위트(실서버 필요)
  1. 로그 테이블 생성
  2. 샘플 데이터 INSERT/SELECT
  3. 자리기반 바인딩 준비문 시연
  4. append 부하 테스트(기본: 5배치 x 200행) 및 건수 검증
  5. TRANSACTION 테이블에서 직접 SQL `BEGIN`/`ROLLBACK`/`COMMIT` 동작 확인
  6. Machbase 페이사드와 `UPDATE` 제한 동작 검증

이전 버전 통합 시험의 출력 예시입니다. 생성된 테이블명과 집계 결과는 환경에 따라 다릅니다.

```text
TRANSACTION transaction commit returned 1 row.
machbase-facade-basic callback query returned 3 rows.
machbase-facade-update-log-fails message: UPDATE is not supported for LOG tables.
append-batch progress: batch 4/5 { table: 'TS_CLIENT_IT_...', rowsAppended: 200, rowsFailed: 0 }
append-batch final count: 1004
```

## 튜토리얼

아래 네 가지 쓰기 실습은 빈 실습 데이터베이스와 테이블 생성 권한이 필요합니다.
각 예제는 자체적으로 만든 임시 이름의 테이블만 정리합니다.
파일을 CommonJS로 실행하세요. 프로젝트가 `"type": "module"`이면 확장자를 `.cjs`로 지정합니다.

### 빠른 시작 (로그 테이블)

`ID=1`, `NAME=A`, `VALUE=0.5`인 행을 확인합니다.

```javascript
// quickstart-log.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_LOG_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE LOG TABLE "${table}" (ID INTEGER, NAME VARCHAR(64), VALUE DOUBLE)`);
    try {
      await conn.execute(`INSERT INTO "${table}" VALUES (1, 'A', 0.5)`);
      const [rows] = await conn.query(`SELECT * FROM "${table}" ORDER BY ID`);
      console.table(rows);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### Prepared Statement 재사용 {#prepare-reuse}

한 번 준비한 문장에 ID를 바꿔 전달합니다. 차례대로 `1 N1`, `2 N2`, `3 N3`이 표시됩니다.

```javascript
// prepared-reuse.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_VOL_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE VOLATILE TABLE "${table}" (ID INTEGER PRIMARY KEY, NAME VARCHAR(64))`);
    try {
      for (let i = 1; i <= 3; i++) await conn.execute(`INSERT INTO "${table}" VALUES (${i}, 'N${i}')`);
      const stmt = await conn.prepare(`SELECT NAME FROM "${table}" WHERE ID = ?`);
      try {
        for (const id of [1, 2, 3]) {
          const [rows] = await stmt.execute([id]);
          console.log(id, rows[0]?.NAME);
        }
      } finally {
        await stmt.close();
      }
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### 로그 테이블 배치 Append {#append-log}

두 행을 한 번에 전달합니다. `rowsFailed`가 0인지 확인하고, 입력 후 저장된 두 행을 직접 세어 봅니다.

```javascript
// append-batch.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_LOGAPP_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE LOG TABLE "${table}" (ID INTEGER, NAME VARCHAR(64), VALUE DOUBLE)`);
    try {
      const result = await conn.appendBatch(
        table,
        [
          { name: 'ID', type: 'int32' },
          { name: 'NAME', type: 'varchar' },
          { name: 'VALUE', type: 'float64' },
        ],
        [[1, 'X', 0.5], [2, 'Y', 1.25]],
      );
      console.log(result);
      const [rows] = await conn.query(`SELECT COUNT(*) AS CNT FROM "${table}"`);
      console.log('count', rows[0]?.CNT);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### TAG 테이블 스트리밍 Append {#append-tag}

`T-0001`과 `T-0002`의 측정값을 같은 세션에서 보냅니다. 세션을 닫은 뒤 `count 2`를 확인합니다.

```javascript
// append-tag-stream.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_TAG_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE TAG TABLE "${table}" (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED)`);
    try {
      const stream = await conn.appendOpen(table, [
        { name: 'NAME', type: 'varchar' },
        { name: 'TIME', type: 'int64' },
        { name: 'VALUE', type: 'float64' },
      ]);
      const now = Date.now();
      try {
        await stream.append([
          ['T-0001', new Date(now), 1.0],
          ['T-0002', new Date(now + 1), 2.0],
        ]);
      } finally {
        await stream.close();
      }
      const [rows] = await conn.query(`SELECT COUNT(*) AS CNT FROM "${table}"`);
      console.log('count', rows[0]?.CNT);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

> 네이티브 모드는 기본 활성화입니다. 비활성화하려면 `MACHBASE_NATIVE_APPEND=0`을 설정하십시오. 성공 시 청크별 응답은 생략되고, 오류만 실패 응답으로 전달됩니다.

### Promise 래퍼와 Ping

```javascript
// promise-and-ping.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const p = conn.promise();
    await p.ping(); // SELECT 1 FROM V$TABLES
    const [rows] = await p.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
    console.log(rows.map(r => r.NAME));
  } finally {
    await conn.end();
  }
})();
```

## 동작 특성과 한계

### 트랜잭션 {#transaction}

클라이언트 1.2.0은 `beginTransaction()`, `commit()`, `rollback()`을 Promise와 콜백 방식으로 제공합니다.
`orders`는 TRANSACTION 테이블이고 `order_id=1001`인 주문이 있다고 가정합니다.
열린 `conn`에 다른 요청을 끼워 넣지 않고 아래 코드 블록을 실행하세요.

```javascript
await conn.beginTransaction();
try {
  await conn.execute('UPDATE orders SET status = ? WHERE order_id = ?', ['DONE', 1001]);
} catch (err) {
  await conn.rollback();
  throw err;
}
await conn.commit();
```

이전 배포본에서 위 메서드가 미구현인 경우 동일한 연결에서 SQL을 직접 실행합니다.
두 예제 중 하나만 선택하세요.

```javascript
await conn.execute('BEGIN');
try {
  await conn.execute('UPDATE orders SET status = ? WHERE order_id = ?', ['DONE', 1001]);
} catch (err) {
  await conn.execute('ROLLBACK');
  throw err;
}
await conn.execute('COMMIT');
```

마지막에 주문의 `status`가 `DONE`인지 확인합니다. 커밋 도중 연결이 끊기면 반영 여부가
불확실합니다. 새 연결에서 조회한 뒤 재처리 여부를 결정하세요.
LOG와 TAG의 입력 규칙, DDL의 선행 커밋은 [트랜잭션 적용 범위](/kr/dbms/tables/transaction/transaction/)를 참고하세요.

### 결과 버퍼링 및 페이지네이션

래퍼의 `query` 메서드는 전체 결과 집합을 버퍼링한 뒤 반환합니다. 대용량 테이블에서는 `ORDER BY … LIMIT` 쿼리나 기본 키 범위를 이용해 직접 페이지를 나누십시오.

### 파라미터 바인딩

배열 입력은 `?` 위치 기반 자리표시자에, 객체 입력은 `:name` 자리표시자에 바인딩합니다.
지원 타입은 `int32`, `int64`, `float64`, `varchar` 등 범용 스칼라 타입입니다.
`null`을 전달할 경우 명시적 타입을 함께 지정하십시오.

```javascript
{ value: null, type: 'varchar' }
```

이름 규칙과 최대 파라미터 수는
[Named Bind Parameter syntax](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를
참고하십시오.

### Append API

로그 테이블에는 `appendBatch`를, 점진적 입력에는 `appendOpen`/`append`를 사용합니다. 특정
테이블 타입(예: TAG 테이블)에서 이 입력 방식을 지원하지 않으면 준비된 문 반복 방식으로
자동 대체됩니다. 운영 시에는 데이터를 청크로 나누고 `rowsFailed`를 확인합니다.

### 오류 처리

오류는 기본 `Error` 객체(래퍼 사용 시 `QueryError`)로 전달됩니다. 문제를 진단하려면 `error.message` 또는 `QueryError`의 `code`, `sql` 필드를 확인하십시오. 통합 테스트는 존재하지 않는 테이블 조회와 지원하지 않는 `UPDATE`를 일부러 실행해 오류 메시지가 충분히 설명적인지 확인합니다.

### 테이블 타입별 SQL 유의사항

- **LOG 테이블**은 `UPDATE`를 지원하지 않습니다.
- **TAG 테이블**의 데이터 UPDATE는 Standard Edition에서만 지원합니다. 태그 선택 조건과
  BASETIME 조건이 필요하며, 태그명, 시간축, 메타데이터 컬럼은 데이터 UPDATE의 SET 대상이 될 수
  없습니다. SET 우변에서 기존 행 컬럼을 참조할 수 없습니다.
- **VOLATILE 테이블**의 UPDATE/DELETE는 기본 키 조건을 사용합니다. **LOOKUP 테이블**은 기본 키
  조건과 일반 조건식을 모두 지원하며, 단건 변경에는 기본 키 조건이 효율적입니다.

## 모범 사례

1. **항상 연결을 닫기**: `try...finally` 블록으로 `conn.end()`가 호출되도록 보장하십시오.
2. **Prepared Statement 재사용**: 한 번 생성한 후 여러 번 실행하면 성능이 향상됩니다.
3. **배치 입력 활용**: 단건 INSERT 대신 `appendBatch`나 `appendOpen`으로 대량 적재를 수행하십시오.
4. **오류 처리**: DB 작업을 `try...catch`로 감싸고 적절히 로깅합니다.
5. **커넥션 풀 사용**: 운영 환경에서는 커넥션 풀을 도입해 동시 요청을 안정적으로 처리하십시오.
6. **쿼리 파라미터화**: SQL 인젝션을 방지하려면 문자열 결합 대신 바인딩(`?` 플레이스홀더)을 사용하십시오.

## VECTOR 값과 바인딩

{{< dbms_since "v9.0.0" >}}

VECTOR의 native 바인딩에는 DBMS 9.0 Standard 서버와 CMI 4.0.5를 지원하는 SDK가 필요합니다.
SQL ARRAY와 VECTOR는 별도 타입이며 같은 숫자 배열이라고 같은 전송 형식을 사용하지 않습니다.
구형 서버가 native VECTOR를 지원하는 것으로 가정하지 마십시오.

| 항목 | 계약 |
|---|---|
| 입력 | VECTOR 대상의 Vector와 number[], Float32Array, Float64Array |
| 조회 | callback, Promise, prepared API에서 Vector, SQL NULL은 null |
| 배열 복사 | Vector 생성 시 입력을 복사하고 toArray()는 독립 Float32Array 반환 |
| 값 검증 | 빈 벡터, NULL 요소, 차원 초과, NaN/Infinity 거부 |

고정 차원의 짧은 비어 있지 않은 입력은 0으로 채웁니다.
`{type:'vector',value:...}` 명시 바인딩에도 서버의 VECTOR 대상 메타데이터가 필요합니다.
`SELECT ?`와 scalar 대상은 벡터를 거부합니다. APPEND에서도 차원을 검증합니다.
SDK가 native VECTOR를 자동으로 JSON 변환 경로로 대체하지는 않습니다.

native VECTOR를 지원하지 않는 클라이언트에서는 숫자 JSON을 `TO_VECTOR(?,n)`으로 변환하고
`VECTOR_TO_JSON(V)`로 읽는 명시적 경로를 사용할 수 있습니다. 이 방법도 VECTOR를 지원하는
서버가 필요합니다.

[언어별 실행 예제](/kr/dbms/ai-search/application-integration/)와
[VECTOR 타입](/kr/dbms/sql/types/vector/)을 함께 참고하십시오.

## 타입, 실행 취소와 진단

{{< dbms_since "v9.0.0" >}}

왼쪽부터 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE 순서입니다.

| 작업 | API 및 값 |
|---|---|
| 타입 | `boolean, YYYY-MM-DD, HH:mm:ss.fffffffff, localTimestamp` |
| 나노초 확인 | `timeNanoseconds(t)` |
| 입력 타입과 NULL | `stmt.getParameters(), {type: 'date', value: null}` |
| 취소 | `await stmt.cancel(), await conn.cancel()` |
| 오류 진단 | `e.sqlState, e.errno, e.position, e.columnNumber, e.parameterNumber` |

[취소 결과와 연결 재사용](/kr/dbms/connect/concepts-common/#cancel90) · [오류 위치](/kr/dbms/reference/error-codes/#sqlstate)

시계열 SQL은 실행과 행 수신 중 모두 동률 오류가 발생할 수 있습니다. 다음 요청 전에 `errno`, `sqlState` 진단을 확인하세요. 오류 번호 2391은 동률
충돌이며 SQLSTATE `21000`은 다른 오류에도 쓰입니다. [이전 서버와의 호환성](/kr/dbms/reference/error-codes/#tie-conflict)

## 기간과 페이지 수량 바인드 {#paging90}

**결과 수신 중 오류**도 처리하세요. 첫 응답이 성공해도 후속 FETCH가 실패할 수 있습니다. 조회가 끝날 때까지 `await`와 결과 처리를 `try...catch` 안에 두세요.
예를 들어 1,000행을 받은 뒤 실패했다면 그 수를 전체 건수로 보고하지 마세요. 오류 코드와 메시지를 기록하고, 재시도 전 이미 처리한 키를 확인해 중복 반영을 막으세요.

행 수는 정수로 전달하세요. 실수 바인드 `2.5`와 `1.5`는 모두 2가 됩니다. [반올림과 범위 오류](/kr/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[실습 데이터 준비](/kr/dbms/connect/concepts-common/#paging90)

열린 연결 conn에서 실행합니다. 첫 결과는 2와 3입니다.

```javascript
const page = await conn.prepare(
    "SELECT ID FROM MB90_Q45S ORDER BY ID OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
);
try {
    const [rows] = await page.execute([1, 2]);
    console.log(rows.map(row => row.ID));
} finally {
    await page.close();
}

const span = await conn.prepare("SELECT ? * INTERVAL '1 minute' AS D");
try {
    const [rows] = await span.execute([90]);
    console.log(rows[0].D);
} finally {
    await span.close();
}
```

나머지 결과 · `01:30:00`

## 실행 중인 조회 취소 {#cancel-example}

{{< dbms_since "v9.0.0" >}}

실습 전용 연결에서 실행 시간이 긴 조회문을 sql에 전달하세요. 이 예제는 200밀리초 뒤에 취소를 요청합니다. 정상 완료와 취소는 원래 실행 결과로 구별합니다. 취소된 경우
오류 3027을 확인한 뒤 같은 연결에서 SELECT 1을 실행합니다.

```javascript
async function run(conn, sql) {
    const stmt = await conn.prepare(sql);
    try {
        const result = stmt.execute([]).then(() => null, err => err);
        await new Promise(resolve => setTimeout(resolve, 200));
        try {
            await stmt.cancel();
        } finally {
            const err = await result;
            if (err && !String(err.message).includes("3027")) throw err;
            if (err) console.log(err.message);
        }
    } finally {
        await stmt.close();
    }
    const [rows] = await conn.query("SELECT 1 AS ok");
    console.log(rows[0]);
}
```

Promise와 콜백을 모두 사용할 수 있습니다. 연결 전체에서 현재 실행 중인 요청을 취소하려면 `conn.cancel()`을 사용합니다.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[실습 ZIP과 접속 설정](/kr/dbms/connect/stage-transfer/#run) · [node/transfer.js](/assets/dbms/stage/transfer/node/transfer.js)

`@machbase/ts-client`의 연결에서 async 함수로 실행합니다. 반환값은 bigint입니다. 바이너리 스트림은 Buffer를 전달하며, 전송 취소는 `conn.cancel()`을 사용합니다. [TypeScript 콜백 예제](/assets/dbms/stage/transfer/node/transfer.ts)는 `conn.putFile(local, remote, callback)`을 사용합니다.

```js
const db = conn.promise();
const sent = await db.putFile("sensor.csv", "@~/node.csv");
const received = await db.getFile("@~/node.csv", "node-copy.csv");
await db.putStream(input, "@~/node.bin");
await db.getStream("@~/node.bin", output);
```

ZIP을 푼 폴더에서 다음 명령으로 전체 예제를 실행합니다.

```bash
node node/transfer.js
npx tsc --target ES2020 --module commonjs --strict --skipLibCheck --outDir compiled node/transfer.ts
node compiled/transfer.js
```

[전송 실패와 복구](/kr/dbms/stage/transfer-errors/)
