---
type: dbms-v2
title: "Server, driver, and Native protocol compatibility"
weight: 90
toc: true
original: /dbms/reference/support-scope-constraints/compatibility-xma-protocol/
description: "After connecting, check the types the driver actually returns and how it handles binding and cancellation."
---

Run the same SQL in the server console and your application. Compare time precision, NULL handling, array lengths and actual return types. Check the installed driver against [SDK selection and support](/dbms-v2/connect/sdk-support-scope/).

{{< dbms_since >}}

## Checks for applications moving to 9.0 {#checks-for-applications-moving-to-9-0}

{{< dbms_since "v9.0.0" >}}

After a successful login to the new server, verify that writes and queries still give the same results. The product version, the [driver version](#checking-sdk-versions) actually loaded by the application and the Native protocol version supported on both sides are separate values. Use the [META version](/dbms-v2/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta) to assess physical backup compatibility separately.

| Try this first | What to check in the application |
|---|---|
| Read dates and times | Check whether [fractional seconds in TIME](/dbms-v2/sql/types/time/) retain the digits you need. |
| Read measurement arrays of different lengths | Check [4.0.5 support](#array-extension-negotiation) and the actual array length in each row. |
| Send an empty string or zero bytes | Test [NULL and empty values with each input API](#transmitting-genuinely-empty-values) separately. |
| Execute the same prepared statement with different values | Verify how the application reads results when [return type metadata changes after execution](#refresh-type-metadata-in-native-drivers). |
| Cancel a long-running query | Check [cancellation support by SDK](/dbms-v2/connect/sdk-support-scope/) and whether the same connection remains usable. |

For example, successfully reading an array of length 3 with an 8.7 driver does not establish that the driver can also receive a length-2 array or an empty array. For new data types and variable-length arrays in 9.0, verify that **both** server and driver support Native 4.0.5.

## Server and SDK compatibility matrix {#server-and-sdk-compatibility-matrix}

The following table covers basic connectivity and features **between 8.5 and 8.7.0**. For new 9.0 types and ingestion features, use the checklist above.

| Server Version | 8.5 Client Driver | 8.7.0 Client Driver |
|-----------|:---------------------:|:---------------------:|
| **8.7.0 server** | Limited compatibility | Full compatibility |
| **8.5 server** | Full compatibility | Backward compatible. The 8.7.0 name-based APIs are unavailable. |

- **Full compatibility** describes a pairing of the same version. Edition, table and SDK restrictions still apply.
- **Limited compatibility** means that basic connections can work while newer server features such as binding by name may be unavailable.
- **Backward compatibility** limits you to features provided by the 8.5 server.

## Main changes in the Machbase 8.7.0 SDKs {#main-changes-in-the-machbase-8-7-0-sdks}

{{< dbms_since "v8.7.0" >}}

### AUTH KEY authentication extensions {#auth-key-authentication-extensions}

When migrating to 8.7.0, check that the installed client supports the signature scheme for the public key registered on the server. AUTH KEY is available from 8.5.0 in Cluster and 8.5.3 in Standard.

- Supported signature schemes are `ECDSA`, `RSA_PKCS1_V15` and `RSA_PSS`.
- Even within 8.5, support varies by patch and driver. For a move to 8.7.0, first test a new connection with a driver for that version that supports your authentication method.

The following form adds a key for an existing user. Replace the ellipsis with the actual **public key**, then specify an expiration date and description. Use [Key registration and rotation](/dbms-v2/operations/security/authentication-auth-key/) to check that the new key is active and works on a new connection before removing the old one.

```text
-- Register an AUTH KEY on the server
ALTER USER app_user ADD AUTH KEY (
    KEY='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    VALID_BEFORE='2047-12-31',
    COMMENT='app_user key'
);
```

### Connection string compatibility {#connection-string-compatibility}

Use the following options in Machbase SQLCLI and ODBC to select the authentication mode, key file and signature scheme.

```ini
AUTH_MODE=CHALLENGE;
AUTH_KEY_FILE=./private_key.pem;
AUTH_SIG_SCHEME=ECDSA;
```

Some 8.5 driver builds may ignore `AUTH_SIG_SCHEME`. After supplying the option, check the actual [signature scheme and client support](/dbms-v2/operations/security/authentication-auth-key/#auth-sig-scheme).

### Nullable metadata {#nullable-metadata}

For APIs that report whether result columns allow NULL and constraints by server/SDK combination, see [Nullable Metadata Support](/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata). Record both server and client versions when checking compatibility.

### Named Bind Parameter {#named-bind-parameter}

Whether named parameters are sent to a server-prepared statement, bound positionally, or converted into SQL text on the client depends on the SDK. Check the client's behavior in [SDK Feature Support](/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-transaction-prepare-bind).

### ARRAY and selected-column Append {#array-and-selected-column-append}

Numeric ARRAY and selected-column APPEND are available from 8.7. For 9.0 see [support by Native version](#array-extension-negotiation).

In SQL, `A[0]` is the first element. Sparse arrays and per-element Append targets in Machbase-specific SDKs also count from 0. Subtract 1 only in code that previously counted from 1. Preserve the stored element order, JDBC’s first parameter number of 1 and the starting positions used for partial reads with `java.sql.Array`.

In Cluster Edition, run the same ARRAY-capable DBMS build on all Coordinators, Brokers and Warehouses. Wait until the versions match before starting ARRAY DDL or operations involving ARRAY data.

For SQL and SDK requirements, see [Numeric ARRAY Types](/dbms-v2/sql/types/array/) and [Sparse ARRAY and Selected-column Append APIs](/dbms-v2/connect/data-input-load-export/array-append/).

## Checking SDK versions {#checking-sdk-versions}

The following code checks the driver version **inside a connected application**. Check the server separately in [V$VERSION](/dbms-v2/operations/install/validation-checklist/#version). A driver version string alone cannot establish the features used on a particular connection.

### JDBC {#jdbc}

```java
Connection conn = DriverManager.getConnection(url, props);
DatabaseMetaData meta = conn.getMetaData();
System.out.println("Driver: " + meta.getDriverVersion());
```

### Machbase SQLCLI {#machbase-sqlcli}

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

### ODBC {#odbc}

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

## Upgrade recommendations {#upgrade-recommendations}

**For a move to 9.0**, identify which data the old driver can read and which requires a new driver. Check [SQL changes by version](/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90) and actual results before deploying new column types.

**For a move from 8.5 to 8.7.0**, check the following.

1. Upgrade the server and SDKs together to the same version (8.7.0).
2. During a phased SDK upgrade, remember that 8.5 SDK connections to 8.7.0 servers have limited compatibility.
3. When using AUTH KEY authentication, upgrade SDKs first.
4. If application logic depends on nullable metadata, upgrade both the server and SDKs to 8.7.0.
5. If using SDK APIs that bind parameters by name, upgrade both the server and SDKs to 8.7.0.
6. If using ARRAY or selected-column Append, upgrade the server to Machbase DBMS 8.7.0 and clients to SDK builds containing those features. In Cluster Edition, align all nodes.

## Transmitting genuinely empty values {#transmitting-genuinely-empty-values}

{{< dbms_since "v9.0.0" >}}

An empty string can have different meanings depending on how you pass it. Find the call your application uses in the table.

| Ingestion | Meaning |
|---|---|
| The SQL literal `''` | SQL NULL, as before |
| SQLCLI with an explicit length of 0 | A genuinely empty input on a combination supporting protocol 4.0.5 |
| SQLCLI SQL_NULL_DATA | SQL NULL |
| An empty string sent with SQLCLI SQL_NTS | The existing NULL policy is kept |
| JDBC setString("") / setText("") | The existing NULL policy is kept |
| JDBC zero-length stream or empty byte array | A genuinely empty input on a combination supporting protocol 4.0.5 |

Both server and driver must support protocol 4.0.5. If a new driver cannot send a genuine empty bind value to an older server, it returns an unsupported-operation error and preserves the distinction from NULL. Existing driver semantics for NULL binds remain in effect. Package versions and communication protocol numbers are independent.

Distinguish genuine empty results produced by truncation at a UTF-8 boundary or by encoding functions from SQL NULL. Even if queries and conversions preserve empty values, INSERT fails when the storage format of an existing table or column cannot preserve them. In Cluster, all nodes must run the same version with the required function support.

See [SQLCLI binding](/dbms-v2/connect/cli-odbc/#bind-empty-values-and-null-separately) and the [JDBC example](/dbms-v2/connect/jdbc/prepared-types/#bind-an-empty-input-explicitly-for-encoding-conversion).

## Numeric ARRAY and Native versions in 9.0 {#array-extension-negotiation}

{{< dbms_since "v9.0.0" >}}

If both server and SDK support Native 4.0.5 or later, they automatically use metadata for variable-length and large ARRAYs. No feature flag is needed. Version 8.7 (4.0.4) supports dense values of exactly the declared length and whole-array NULLs for declared upper bounds up to 1,024. Shorter values, empty arrays and metadata requests for columns with bounds over 1,024 produce compatibility errors.

Compare four values of `A DOUBLE[3]`. In the application, compare the [ARRAY_LENGTH result](/dbms-v2/sql/types/array/#checking-an-array-s-length-and-nulls) from SQL with the length of the received array.

| Ingestion | Actual length | What to check with 4.0.4 |
|---|---:|---|
| `[10,NULL,30]` | 3 | Array matches the declared length. Only the middle element is NULL. |
| `[10,30]` | 2 | Shorter than the declared length. Requires 4.0.5. |
| `[]` | 0 | Empty array. Requires 4.0.5. |
| `NULL` | NULL | The entire array is NULL. |

### Wire formats for driver implementers {#wire-formats-for-driver-implementers}

| Value | Dense length header |
|---|---|
| 1 to 1,024 elements | The existing 16-bit length |
| An empty array | 16-bit `0xFFFE` |
| 1,025 to 65,536 elements | 16-bit `0xFFFF` followed by a 32-bit length |

Lengths are big-endian, followed by the bitmap and the elements. Sparse input from SQLCLI, JDBC, and Python can be sent from 1,025 elements upward as extended dense that preserves element NULLs. In Native 4.0.5 APPEND, the 32-bit position format is used from array position 1,024 onward.

## Refresh type metadata in Native drivers {#refresh-type-metadata-in-native-drivers}

{{< dbms_since "v9.0.0" >}}

Versions 4.0.5 or later in both connection request and response enable zone rules, new types and dynamic inputs. The server sends transitions for the selected zone in string field `0x45`.

| Step | Driver behavior |
|---|---|
| Prepare | `CMD_UNKNOWN_TYPE` (184) is for description only, with length and scale both 0. |
| NULL | An untyped NULL uses `CMD_NUL_TYPE` (24). For a typed NULL, add `0x80` to the input direction and send the actual type followed by two zero lengths. |
| `""` | Leave the direction bit clear. Use an allocation length of 1 and a value length of 0. |
| Execute | When `CMI_P_COLUMNS_ID` is present, replace result metadata before the first row, even for an empty result. Preserve the parameter metadata and names. |
