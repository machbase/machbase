---
type: docs
title: '20.6.9 Server and SDK Compatibility'
weight: 90
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-xma-protocol/
---

{{< dbms_since >}}

When Machbase server and SDK versions differ, basic connections may work while newer authentication,
metadata, and named bind parameter features remain limited. This section describes support by
server/SDK version combination and upgrade order.

## Server and SDK Compatibility Matrix

| Server Version | 8.5 Client Driver | 8.7.0 Client Driver |
|-----------|:---------------------:|:---------------------:|
| **8.7.0 server** | Limited compatibility | Full compatibility |
| **8.5 server** | Full compatibility | Backward compatible; 8.7.0 named APIs unavailable |

- **Full compatibility**: Matching versions. Actual feature availability depends on edition, table
  type, SDK support, and use of a build containing the feature.
- **Limited compatibility**: Basic connections work, but new 8.7.0 features such as AUTH KEY extensions may be unavailable.
- **Backward compatible**: Only features within the 8.5 server's scope are available.

## Main Changes in the Machbase 8.7.0 SDKs

{{< dbms_since "v8.7.0" >}}

### AUTH KEY Authentication Extensions

8.7.0 extends AUTH KEY challenge authentication.

- Supported signature schemes: `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS`
- Drivers at 8.5 or earlier may not support the new `RSA_PSS` signature scheme.
- Update drivers to 8.7.0 when using AUTH KEY authentication.

```text
-- Register an AUTH KEY on the server
ALTER USER app_user ADD AUTH KEY (
    KEY='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    VALID_BEFORE='2047-12-31'
);
```

### Connection String Compatibility

AUTH KEY parameters for Machbase SQLCLI and ODBC:

```ini
AUTH_MODE=CHALLENGE;
AUTH_KEY_FILE=./private_key.pem;
AUTH_SIG_SCHEME=ECDSA;
```

8.5 drivers may ignore `AUTH_SIG_SCHEME`.

### Nullable Metadata

For APIs that report whether result columns allow NULL and constraints by server/SDK combination,
see
[Nullable Metadata Support](/dbms/development-tools-integration/sdk-support-scope/#support-scope-sdk-nullable-metadata).
Record both server and client versions when checking compatibility.

### Named Bind Parameter

Whether named parameters are sent to a server-prepared statement, bound positionally,
or converted into SQL text on the client depends on the SDK.
Check the client's behavior in
[SDK Feature Support](/dbms/development-tools-integration/sdk-support-scope/#support-scope-sdk-transaction-prepare-bind).

### ARRAY and Selected-column Append

Numeric ARRAY and selected-column APPEND are available from 8.7. For 9.0 see [support by Native version](#array-extension-negotiation).

SQL ARRAY element positions and Machbase-specific SDK positions are 0-based. Decrement positions
in legacy 1-based SQL, sparse objects, and indexed Append targets by one. Stored data and dense
ARRAY element order are unchanged. Positions defined as 1-based by standard APIs, such as JDBC
parameter ordinals or `java.sql.Array` slices, are unaffected.

In Cluster Edition, configure the coordinators, brokers, and warehouses all on the same
ARRAY-capable DBMS build. Do not start ARRAY DDL or operations using ARRAY data while versions are
mixed.


For SQL and SDK requirements, see
[Numeric ARRAY Types](/dbms/reference/sql/types/array/) and
[Sparse ARRAY and Selected-column Append APIs](/dbms/development-tools-integration/data-input-load-export/array-append/).


## Checking SDK Versions

JDBC:

```java
Connection conn = DriverManager.getConnection(url, props);
DatabaseMetaData meta = conn.getMetaData();
System.out.println("Driver: " + meta.getDriverVersion());
```

Machbase SQLCLI:

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

ODBC:

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

## Upgrade Recommendations

1. Upgrade the server and SDKs together to the same version (8.7.0).
2. During a phased SDK upgrade, remember that 8.5 SDK connections to 8.7.0 servers have limited compatibility.
3. When using AUTH KEY authentication, upgrade SDKs first.
4. If application logic depends on nullable metadata, upgrade both the server and SDKs
   to 8.7.0.
5. If using SDK APIs that bind parameters by name, upgrade both the server and SDKs
   to 8.7.0.
6. If using ARRAY or selected-column Append, upgrade the server to Machbase DBMS 8.7.0 and
   clients to SDK builds containing those features. In Cluster Edition, align
   all nodes.

<a id="transmitting-genuinely-empty-values"></a>

## Transmitting Genuinely Empty Values

{{< dbms_since "v9.0.0" >}}

| Input | Meaning |
|---|---|
| The SQL literal `''` | SQL NULL, as before |
| SQLCLI with an explicit length of 0 | A genuinely empty input on a combination supporting protocol 4.0.5 |
| SQLCLI SQL_NULL_DATA | SQL NULL |
| An empty string sent with SQLCLI SQL_NTS | The existing NULL policy is kept |
| JDBC setString("") / setText("") | The existing NULL policy is kept |
| A JDBC zero-length stream or empty byte array | A genuinely empty input on a combination supporting protocol 4.0.5 |

The server and the driver must both support protocol 4.0.5. A new driver that cannot send a
genuinely empty bind to an old server returns an unsupported error rather than substituting NULL.
The NULL bind semantics of existing drivers are kept. The package version and the communication
protocol number are different values.

Read a genuinely empty result produced by UTF-8 boundary truncation or by an encoding function as
distinct from SQL NULL.
Even when a query or conversion preserves an empty value, the INSERT is an error if the storage
format of the existing table or column cannot preserve it. Build a Cluster from the same version
that supports the related functions.

See [SQLCLI binding](/dbms/development-tools-integration/cli-odbc/#genuinely-empty-and-null-binding)
and [the JDBC example](/dbms/development-tools-integration/jdbc/prepared-types/#binding-empty-encoding-input-explicitly).

## Numeric ARRAY and Native versions in 9.0 {#array-extension-negotiation}

{{< dbms_since "v9.0.0" >}}

When both endpoints support Native 4.0.5 or later, variable lengths and large ARRAY metadata are automatic. No separate feature flag is required. Clients on 8.7 (4.0.4) accept full-length dense values and whole-array NULL up to a declared limit of 1,024. Shorter values, empty arrays and metadata for larger declarations cause a compatibility error.

| Value | Dense length header |
|---|---|
| 1 to 1,024 elements | The existing 16-bit length |
| An empty array | The 16-bit value `0xFFFE` |
| 1,025 to 65,536 elements | The 16-bit value `0xFFFF` followed by a 32-bit length |

Lengths are big-endian, followed by the bitmap and the elements. Sparse input from SQLCLI, JDBC,
and Python can be sent from 1,025 elements upward as extended dense that preserves element NULLs.
In Native 4.0.5 APPEND, the 32-bit position format is used from array position 1,024 onward.

## Refresh type metadata in Native drivers

{{< dbms_since "v9.0.0" >}}

Versions 4.0.5 or later in both connection request and response enable zone rules, new types and
dynamic inputs. The server sends transitions for the selected zone in string field `0x45`.

| Stage | Driver behavior |
|---|---|
| Prepare | `CMD_UNKNOWN_TYPE` (184) describes an unresolved type with zero length and scale. Never send it as a value |
| NULL | Use `CMD_NUL_TYPE` (24) for untyped NULL. For typed NULL set bit `0x80` in the input direction, send the scalar type and set both lengths to zero |
| `""` | Leave the bit clear with allocation length 1 and value length 0 |
| Execute | Replace result metadata on `CMI_P_COLUMNS_ID` before reading rows, even for an empty batch. Preserve input descriptions and names |
