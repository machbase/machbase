---
type: dbms
title: Unified .NET connector and ADO.NET
weight: 80
toc: true
description: Run a read-only connection test on .NET 8. Choose the protocol for prepared statements, transactions, and the Append API.
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/net-connector/
  - /dbms/reference/sdk-api/net-connector/
  - /dbms-9.0/development-tools-integration/net-connector/
  - /dbms-9.0/reference/sdk-api/net-connector/
---

{{< dbms_since >}}

**ADO.NET** provides common interfaces for database connections, commands and result readers in
.NET. The Machbase connector implements them as a data provider. To display a list of devices,
open a connection, execute a command and read the rows in sequence with a data reader.

Choose a connector that matches the runtime of your ingestion service and the DBMS features you need. `UniMachNetConnector` uses the connection string's `PROTOCOL` value to select the provider. Check the .NET runtime, connector release, and DBMS version separately.

| Task | What to select and check |
|---|---|
| First connection and query | [Install a DLL for your framework](#install) and run the [first query](#first-query) with `4.0-full` |
| Run an existing app unchanged | Compare project dependencies with the [earlier NuGet example](#nuget-unified-connector) |
| Pass values to SQL | Check [parameter binding](#parameter-binding) and [statement preparation](#machparametercollection) |
| Commit related changes together | Use `4.0-full` with [explicit transactions](#transaction) and 9.0 Standard |
| Send multiple rows continuously | Check success and failure counts after closing [Append](#append) |

## Test the connection without changing data {#first-query}

In the shell that runs the program, set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD`. Replace `Program.cs` in a .NET 8 console project that references the [unified connector](#install) with the code below. If a connection string value contains a semicolon, check the installed provider's quoting rules first.

**Program.cs**

```csharp
using System;
using Mach.Data.MachClient;

var host = Environment.GetEnvironmentVariable("MACH_HOST") ?? "127.0.0.1";
var port = Environment.GetEnvironmentVariable("MACH_PORT") ?? "5656";
var user = Environment.GetEnvironmentVariable("MACH_USER")
    ?? throw new InvalidOperationException("MACH_USER is required");
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var dsn = $"SERVER={host};PORT_NO={port};UID={user};PWD={password};PROTOCOL=4.0-full";
using var conn = new MachConnection(dsn);
conn.Open();
using var cmd = new MachCommand("SELECT EDITION FROM V$VERSION", conn);
using var rows = cmd.ExecuteReader();
if (!rows.Read()) throw new InvalidOperationException("V$VERSION returned no rows");
Console.WriteLine(rows.GetString(0));
```

```bash
dotnet run
```

On a Standard server, one line displays `STANDARD`. If the connection does not open, check the target runtime and DLL, server protocol, and `PROTOCOL` value. This example specifies `4.0-full`.

<a id="index"></a>

## Contents {#contents}

* [Overview](#overview)
* [Installation](#install)
* [NuGet (Unified 8.0.55)](#nuget-unified-connector)
* [Connection String Reference](#connection-string-reference)
* [API Reference](#api-reference)
* [Usage and Examples](#usage-and-examples)
* [Protocol 4.0-full APIs](#full-provider-apis-protocol-40-full)

<a id="overview"></a>

## Overview {#overview-2}

Machbase provides **UniMachNetConnector**, a universal ADO.NET provider for wire protocols 2.1–4.0. The earlier `UniMachNetConnector` 8.0.55 package targeted `net452`, `net5.0`, `net6.0`, `net7.0`, and `net8.0`. To use newer features, check the targets and capabilities of your installed package for 9.0. Automatic negotiation runs only when you specify `PROTOCOL=auto` or `auto-full` in the connection string.

<a id="install"></a>

## Installation {#installation}

On the application host, run `dotnet --list-sdks` to see available SDKs. If your Machbase package includes DLLs, look in `lib` under the installation directory.

```bash
dotnet --list-sdks
ls "$MACHBASE_HOME"/lib/*NetConnector*.dll
```

For example, an earlier Linux package may include `UniMachNetConnector-net50-8.0.55.dll` and `machNetConnector-40-net50-3.2.2.dll`. The `net50` build targets .NET 5. If the framework differs or the files are missing, obtain the appropriate files from the connector distribution.

- **UniMachNetConnector** provides a framework-independent entry point. Source builds use
  the filename pattern `UniMachNetConnector-net{452|50|60|70|80}-<version>.dll`.
  Choose a file that matches the framework you deploy to.
- **Legacy protocol connectors** are separate assemblies for each protocol, such as `machNetConnector-XX-net{40|50|60|70|80}-<version>.dll`. UniMachNetConnector loads them when needed.

### Reference a local DLL in a .NET 8 project {#reference-a-local-dll-in-a-net-8-project}

Create a console project in an empty practice directory.

```bash
dotnet new console --framework net8.0 --name CheckServer
cd CheckServer
mkdir -p lib
```

Put the unified DLL for .NET 8 in the project's `lib` directory. Add this item just before the final `</Project>` in `CheckServer.csproj`. Replace `HintPath` with the actual filename and path.

```xml
<ItemGroup>
  <Reference Include="UniMachNetConnector">
    <HintPath>lib/UniMachNetConnector-net80-VERSION.dll</HintPath>
  </Reference>
</ItemGroup>
```

If separate protocol DLLs are provided, place the required files alongside the executable as directed in the distribution notes. Save `Program.cs` from the [first query](#first-query) and run `dotnet run`. If the project already references the connector through NuGet, avoid adding a second copy of the DLL.

| Symptom | What to check first |
|---|---|
| `CS0246` reports that `Mach` cannot be found | `HintPath` in the `.csproj` file, the target framework, and package restore |
| DLL fails to load at run time | Dependent DLLs in the executable directory and the selected provider |
| The connection opens but `NotSupportedException` occurs | Check that `PROTOCOL` and the server both support the requested API |

## Multiple databases {#multiple-databases}

MachConnector 4.0 can select the initial database with `DATABASE` or `DB_NAME` in the connection string.

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_A;PWD=secret;DATABASE=FACTORY_A
```

The standard `Database` property and `ChangeDatabase()` are not guaranteed current
catalog switching APIs. Use SQL `USE` and `CURRENT_DATABASE()`. Do not assume automatic
catalog reset on return to a connection pool. See the
[Multi-Database Operations Guide](/dbms/operations/admin/multi-database/#97-net)
for limitations.

<a id="nuget-unified-connector"></a>

## Install the earlier unified connector 8.0.55 with NuGet {#install-the-earlier-unified-connector-8-0-55-with-nuget}

The unified connector's package ID is `UniMachNetConnector`. The following **8.0.55 installation example is for existing projects**. If you need 9.0 features, check which distribution and package source match your server first. When changing package versions, update the command and the project's `Version` together.

- Supported target framework monikers (TFMs) are net452, net5.0, net6.0, net7.0, and net8.0.
- net5.0 and later builds are self-contained. The net452 source build restores
  `System.ValueTuple` 4.5.0.

### Command-Line quick start {#command-line-quick-start}

```bash
# Run in the project directory
dotnet add package UniMachNetConnector --version 8.0.55
dotnet build
```

To control the source feed explicitly, add the reference first and restore separately.

```bash
dotnet add package UniMachNetConnector --version 8.0.55 --no-restore

# Force a refresh of nuget.org metadata
dotnet nuget locals http-cache --clear
dotnet restore --no-cache --source https://api.nuget.org/v3/index.json
```

### Visual studio {#visual-studio}

- Right-click the project → Manage NuGet Packages → Browse → search for
  “UniMachNetConnector” → select 8.0.55 → Install.

### Project file example {#project-file-example}

```xml
<ItemGroup>
  <PackageReference Include="UniMachNetConnector" Version="8.0.55" />
  <!-- No additional Machbase packages required -->
  <!-- Target frameworks: net452|net5.0|net6.0|net7.0|net8.0 -->
</ItemGroup>
```

### Use a local or internal feed (optional) {#use-a-local-or-internal-feed-optional}

For an internal registry or folder feed, add the source and restore as follows. For a
folder feed, place `UniMachNetConnector.8.0.55.nupkg` in that directory.

```bash
# One-time setup
dotnet nuget add source /path/to/local-nuget -n mach-local

# Restore using both the local feed and nuget.org
dotnet restore --no-cache \
  --source /path/to/local-nuget \
  --source https://api.nuget.org/v3/index.json
```

In environments with restricted permissions, set an absolute package cache path.

```bash
PKG_DIR="$(pwd)/.nuget-packages"; mkdir -p "$PKG_DIR"
NUGET_PACKAGES="$PKG_DIR" dotnet restore --no-cache --source /path/to/local-nuget
NUGET_PACKAGES="$PKG_DIR" dotnet run --no-restore
```

> If NU1102 (version not found) or “incompatible with 'all' frameworks” appears just after publication, check indexing and the cache. Run `dotnet nuget locals http-cache --clear` and restore with `--no-cache`. The package supports net452 and net5.0 through net8.0.

### Minimal example {#minimal-example}

```csharp
using System;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var cs = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var conn = new MachConnection(cs);
conn.Open();

using var cmd = new MachCommand("SELECT COUNT(*) FROM V$TABLES", conn);
var count = Convert.ToInt64(cmd.ExecuteScalar());
Console.WriteLine($"Tables: {count}");
```

<a id="connection-string-reference"></a>

## Connection string reference {#connection-string-reference-2}

Separate entries with semicolons (`;`). Keywords listed in the same table row are equivalent.

| Keywords | Description | Example | Default |
|----------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|--------------------------------------------------|---------|
| `DSN`, `SERVER`, `HOST`                                        | Host name or IP address | `SERVER=127.0.0.1`                               | None |
| `PORT`, `PORT_NO`                                              | Listener port | `PORT=5656`                                     | `5656`  |
| `USERID`, `USERNAME`, `USER`, `UID`                            | User name | `UID=SYS`                                        | `SYS`   |
| `PASSWORD`, `PWD`                                              | Password | `PWD=manager`                                    | None |
| `CONNECT_TIMEOUT`, `ConnectionTimeout`, `connectTimeout`       | Connection timeout (ms) | `CONNECT_TIMEOUT=10000`                          | `60000` |
| `COMMAND_TIMEOUT`, `CommandTimeout`, `commandTimeout`          | Per-command timeout (ms) | `COMMAND_TIMEOUT=50000`                          | `60000` |
| `PROTOCOL`, `ProtocolVersion`, `MachProtocol` | Choose a protocol such as `2.1`, `3.0`, `4.0`, `4.0-full`, `auto`, or `auto-full`. Omitting it selects `4.0`. | `PROTOCOL=auto` | `4.0` |

Use the same `host`, `port`, `user`, and `password` values as in the [first connection test](#first-query).

```csharp
var connectionString = string.Format(
    "SERVER={0};PORT_NO={1};UID={2};PWD={3};COMMAND_TIMEOUT=50000;PROTOCOL=4.0-full",
    host, port, user, password);
```

### Automatic protocol detection (`PROTOCOL=auto`) {#automatic-protocol-detection-protocol-auto}

With mixed server versions, set `PROTOCOL=auto` to let UniMachNetConnector negotiate
a suitable legacy protocol at runtime.

- `PROTOCOL=auto` tries the handshake in the order 4.0 → 3.0 → 2.2 → 2.1. It reads the host, port, user, password, database, and `CONNECT_TIMEOUT` from the connection string.
- `PROTOCOL=auto-full` selects the registered `4.0-full` descriptor when the server
  major version is 4. Only builds without that descriptor select limited 4.0. A failed
  full connection does not automatically retry with limited.
- Multiple hosts, such as `SERVER=hostA:5700,hostB:6000`, are tried sequentially. Failure
  messages include each host/protocol combination to aid diagnosis.
- Credentials are uppercased as in legacy drivers. Specify `DATABASE=` when not using
  the default database (`data`).
- `CONNECT_TIMEOUT` applies to each detection round trip. If the exception says
  `Protocol probe received an invalid response`, check the port, firewall, and TLS configuration.

If the server version is known, specify `PROTOCOL=2.1`, `3.0`, `4.0`, or `4.0-full`
to skip automatic detection.

<a id="api-reference"></a>

## API reference {#api-reference-2}

{{< callout type="warning" >}}
Features not listed below may be unimplemented or may not work correctly.<br>
Even declared APIs may throw `NotImplementedException` or `NotSupportedException` for
unimplemented or unsupported features. Check that the installed provider supports the
APIs you require.
{{< /callout >}}

### MachConnection {#machconnection}

```cs
public sealed class MachConnection : DbConnection
```

Manages Machbase connections. Like `DbConnection`, it implements `IDisposable`. Release it safely with `Dispose()` or a `using` statement.

#### Constructors {#constructors}

```
MachConnection(string aConnectionString)
```

Creates a `MachConnection` from a connection string.

#### Open {#open}

```cs
void Open()
```

Establishes the connection using the connection string.

#### Close {#close}

```cs
void Close()
```

Closes the open connection.

#### SetConnectAppendFlush {#setconnectappendflush}

```cs
void SetConnectAppendFlush(bool activeFlush)
```

Sets whether Append flushes automatically.

#### Fields {#fields}

| Name | Description |
|--|--|
| `State` | `System.Data.ConnectionState` value |
| `StatusString` | Internal log string for the `MachCommand` used by this connection. Avoid relying on it to determine query status. |

### MachCommand {#machcommand}

```cs
public sealed class MachCommand : DbCommand
```

Executes SQL or Append operations through a `MachConnection`. Like `DbCommand`,
it implements `IDisposable`.

#### Constructors {#constructors-2}

```cs
MachCommand(string aQueryString, MachConnection aConn)
```

Creates an instance with the SQL to execute and a connection.

```cs
MachCommand(MachConnection aConn)
```

Creates an Append-only command without a query.

#### CreateParameter {#createparameter}

```cs
MachParameter CreateParameter()
```

Creates a new `MachParameter`.

#### AppendOpen {#appendopen}

```cs
MachAppendWriter AppendOpen(
    string aTableName,
    int aErrorCheckCount = 0,
    MachAppendOption option = MachAppendOption.None)
```

Opens an Append session and returns a `MachAppendWriter`.

* `aTableName` specifies the target table name.
* `aErrorCheckCount` sets the interval for automatic `APPEND-FLUSH`. The writer sends data and checks for failures after the specified number of records.
* Set `option` to `None` or `MicroSecTruncated`.

#### AppendData {#appenddata}

```cs
void AppendData(MachAppendWriter writer, List<object> dataList)
```

Loads list values into the Append buffer in order. Types must match the table columns. Too few or too many values raise an exception.

> **Note** When you set `_arrival_time` directly as a `ulong`, supply the number of nanoseconds since 1970-01-01 UTC that Machbase expects.

```cs
void AppendDataWithTime(
    MachAppendWriter writer,
    List<object> dataList,
    DateTime arrivalTime)
```

Specifies `_arrival_time` explicitly as `DateTime`.

```cs
void AppendDataWithTime(
    MachAppendWriter writer,
    List<object> dataList,
    ulong arrivalTime)
```

Specifies `_arrival_time` as `ulong` nanoseconds.

#### AppendFlush {#appendflush}

```cs
void AppendFlush(MachAppendWriter writer)
```

Sends buffered data to the server. More frequent calls reduce client-buffered data and
transmission delay but may increase communication overhead. A successful call alone
does not establish disk durability. Also check server processing results and the
target table durability policy.

#### AppendClose {#appendclose}

```cs
void AppendClose(MachAppendWriter writer)
```

Closes the Append session. Internally calls `AppendFlush()` before completing the protocol.

#### ExecuteNonQuery {#executenonquery}

```cs
int ExecuteNonQuery()
```

Executes a query and returns the affected-record count. Mainly used for `INSERT`,
`UPDATE`, `DELETE`, and DDL.

#### RowId {#rowid}

```cs
UInt64? RowId
```

After a successful single `INSERT ... VALUES` in Standard Edition, retrieve the
inserted row's ROWID after `ExecuteNonQuery()` in MachConnector 4.0/4.0-full and Universal .NET.

```cs
using (var command = new MachCommand(
    "INSERT INTO orders(item) VALUES('pump')", connection))
{
    command.ExecuteNonQuery();
    ulong? rowId = command.RowId;
}
```

Returns `null` if no ROWID is available. Read the 64-bit `RowId`, not the legacy
32-bit `LastInsertedId`. See [ROWID and INSERT Result IDs](/dbms/sql/rowid/)
for differences in batches and Append.

#### ExecuteScalar {#executescalar}

```cs
object ExecuteScalar()
```

Executes a query and returns the first column value.

#### ExecuteDbDataReader {#executedbdatareader}

```cs
DbDataReader ExecuteDbDataReader(CommandBehavior behavior)
```

Executes a query and returns a `DbDataReader` for sequential result access.

#### Fields {#fields-2}

| Name | Description |
|--|--|
| `Connection` / `DbConnection` | Current `MachConnection` |
| `ParameterCollection` / `DbParameterCollection` | Parameter collection for binding |
| `CommandText` | SQL string to execute |
| `CommandTimeout` | Maximum server response wait in milliseconds, inherited from `MachConnection` and read-only here |
| `FetchSize` | Records fetched per server request (default 3000) |
| `IsAppendOpened` | Whether an Append session is open |
| `RowId` | 64-bit ROWID of a successful single INSERT, or `null` if unavailable |

### MachDataReader {#machdatareader}

```cs
public sealed class MachDataReader : DbDataReader
```

Reads fetched results sequentially. Use only objects obtained from
`MachCommand.ExecuteDbDataReader()`.

#### GetName {#getname}

```cs
string GetName(int ordinal)
```

Returns the column name at the specified index.

#### GetDataTypeName {#getdatatypename}

```cs
string GetDataTypeName(int ordinal)
```

Returns the Machbase column type name.

#### GetFieldType {#getfieldtype}

```cs
Type GetFieldType(int ordinal)
```

Returns the mapped .NET type.

#### GetOrdinal {#getordinal}

```cs
int GetOrdinal(string name)
```

Returns the index for a column name.

#### GetValue {#getvalue}

```cs
object GetValue(int ordinal)
```

Returns the current record value as `object`.

#### IsDBNull {#isdbnull}

```cs
bool IsDBNull(int ordinal)
```

Checks whether the column value is `NULL`.

#### GetValues {#getvalues}

```cs
int GetValues(object[] values)
```

Fills an array with current record values and returns the number of entries written.

#### GetSchemaTable {#getschematable}

```cs
DataTable GetSchemaTable()
```

Returns schema metadata for SELECT result columns. Check `AllowDBNull` for nullability.
This behavior applies to both MachConnector40 and MachConnector40-full-API.

```csharp
using var reader = command.ExecuteReader();
DataTable schema = reader.GetSchemaTable();

foreach (DataRow row in schema.Rows)
{
    string columnName = Convert.ToString(row["ColumnName"]);
    object allowDBNull = row["AllowDBNull"];

    if (allowDBNull is bool value && !value)
    {
        Console.WriteLine($"{columnName}: NO_NULLS");
    }
    else
    {
        // true or DBNull.Value: NULL handling required
        Console.WriteLine($"Column {columnName} requires NULL handling");
    }
}
```

| `AllowDBNull` | Meaning |
|---------------|------|
| `false` | Cannot be NULL |
| `true` | Can be NULL |
| `DBNull.Value` | Unknown |

`DBNull.Value` does not mean `NOT NULL`. Handle it as potentially nullable. See
[Nullable Metadata Support](/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)
for SQL result rules.

Machbase SQL treats `''` as SQL `NULL`, so `AllowDBNull` in `GetSchemaTable()` is `true` and `IsDBNull()` is `true` for that row. The literal `''''` represents a single quote character. It returns a non-NULL string with `AllowDBNull=false`.

`GetSchemaTable()` returns `ColumnName`, `ColumnOrdinal`, `ColumnSize`, `NumericPrecision`, `NumericScale`, `DataType`, `ProviderType`, `IsLong`, `AllowDBNull`, and `IsKey`. For a direct column in a SELECT result, `IsKey` is `true` when it belongs to the primary key. It is `false` for expressions and aggregates.

Older servers or SDKs may return `false` for `IsKey`.

Nullability metadata does not change DECIMAL precision (`1–65`), scale (`0–30`), or the value. .NET returns DECIMAL as `System.Decimal` for precision up to 29 and scale up to 28. For values outside those limits it uses `System.String` to avoid precision loss. In this case `GetSchemaTable().DataType`, `GetFieldType()`, and the runtime CLR type of the row value are all `System.String`.

#### Get*XXXX* {#getxxxx}

```cs
bool GetBoolean(int ordinal)
byte GetByte(int ordinal)
char GetChar(int ordinal)
short GetInt16(int ordinal)
int GetInt32(int ordinal)
long GetInt64(int ordinal)
DateTime GetDateTime(int ordinal)
string GetString(int ordinal)
decimal GetDecimal(int ordinal)
double GetDouble(int ordinal)
float GetFloat(int ordinal)
```

Returns the column value as the specified type.

#### Read {#read}

```cs
bool Read()
```

Reads the next record. Returns `false` when there are no more results.

#### Fields {#fields-3}

| Name | Description |
|--|--|
| `FetchSize` | Records fetched per request (default 3000, read-only here) |
| `FieldCount` | Number of result columns |
| `this[int ordinal]` | Equivalent to `GetValue(int ordinal)` |
| `this[string name]` | Equivalent to `GetValue(GetOrdinal(name))` |
| `HasRows` | Whether results exist |
| `RecordsAffected` | Number of fetched records |

### MachParameterCollection {#machparametercollection}

```cs
public sealed class MachParameterCollection :
    DbParameterCollection,
    IEnumerable<MachParameter>
```

Manages parameters bound to a `MachCommand`.

When repeating the same SQL, distinguish setting parameter values, preparing the statement, and executing it.

| Provider and capability | How it works |
|---|---|
| Compatibility path in earlier versions | Values are rendered as typed SQL literals and sent through `ExecDirect`. This path uses neither server-side prepared statements nor parameter metadata. |
| 4.0 and 4.0-full with protocol 4.0.5 support on 9.0 | Open the connection and add parameters, then use `Prepare()` to check the SQL input types. See the [interval and pagination examples](#paging90). |

Adding arguments to `MachParameterCollection` alone does not guarantee plan cache reuse. Check the binding method supported by your server and provider.

#### Add {#add}

```cs
MachParameter Add(string parameterName, DbType dbType)
```

Adds a `MachParameter` with the specified name and type, and returns it.

```cs
int Add(object value)
```

Adds a value and returns its index.

```cs
void AddRange(Array values)
```

Adds an array of plain values in one call.

```cs
MachParameter AddWithValue(string parameterName, object value)
```

Adds a parameter name and value, and returns the created `MachParameter`.

#### Contains {#contains}

```cs
bool Contains(object value)
```

Checks whether the value has already been added.

```cs
bool Contains(string parameterName)
```

Checks whether the specified parameter name exists.

#### Clear {#clear}

```cs
void Clear()
```

Removes all parameters.

#### IndexOf {#indexof}

```cs
int IndexOf(object value)
```

Returns the index of the value.

```cs
int IndexOf(string parameterName)
```

Returns the index of the parameter name.

#### Insert {#insert}

```cs
void Insert(int index, object value)
```

Inserts a value at the specified position.

#### Remove {#remove}

```cs
void Remove(object value)
```

Removes the parameter containing the value.

```cs
void RemoveAt(int index)
```

Removes the parameter at the index.

```cs
void RemoveAt(string parameterName)
```

Removes the parameter with the specified name.

#### Fields {#fields-4}

| Name | Description |
|--|--|
| `Count` | Parameter count |
| `this[int index]` | `MachParameter` at the index |
| `this[string name]` | `MachParameter` matching the name |

### MachParameter {#machparameter}

```cs
public sealed class MachParameter : DbParameter
```

Stores binding information for one parameter.

#### Fields {#fields-5}

| Name | Description |
|--|--|
| `ParameterName` | Parameter name |
| `Value` | Value to send |
| `Size` | Value length |
| `Direction` | `ParameterDirection` (default `Input`) |
| `DbType` | .NET database type |
| `MachDbType` | Machbase-specific type |
| `IsNullable` | Whether `NULL` is allowed |
| `HasSetDbType` | Whether `DbType` is set |

### MachException {#machexception}

```cs
public class MachException : DbException
```

Exception class for Machbase errors.

#### Fields {#fields-6}

| Name | Description |
|--|--|
| `MachErrorCode` | Machbase error code when available. The Universal provider may return `0` for translated legacy exceptions. |

### MachAppendWriter {#machappendwriter}

```cs
public sealed class MachAppendWriter
```

Helper class for the Append protocol. Obtain an instance by calling `MachCommand.AppendOpen()`.

#### SetErrorDelegator {#seterrordelegator}

```cs
void SetErrorDelegator(ErrorDelegateFuncType callback)

void ErrorDelegateFuncType(MachAppendException e);
```

Registers a delegate called on Append errors.

#### Fields {#fields-7}

| Name | Description |
|--|--|
| `SuccessCount` | Number of records stored successfully, available after `AppendClose()` |
| `FailureCount` | Number of records that failed, set after `AppendClose()` |
| `Option` | `MachAppendOption` supplied to `AppendOpen()` |

### MachAppendException {#machappendexception}

```cs
public sealed class MachAppendException : MachException
```

Exception with additional Append error information. Preserves the server error message
and exposes the failed record as a string.

#### GetRowBuffer {#getrowbuffer}

```cs
string GetRowBuffer()
```

Returns the original failed record as a string.

<a id="usage-and-examples"></a>

## Usage and examples {#usage-and-examples-2}

### Connect {#connect}

This example creates a LOG table in a practice database where your account has the necessary privileges and inserts one row. It prints `ID : 1` and `NAME : pump`. Cleanup runs only if the example created `NET_QUERY_DEMO`. Each block is a separate console example. Run the blocks in separate `Program.cs` files.

```csharp
using System;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();
const string tableName = "NET_QUERY_DEMO";

using (var create = new MachCommand(
    $"CREATE LOG TABLE {tableName} (id INTEGER, name VARCHAR(40))", connection))
{
    create.ExecuteNonQuery();
}
try
{
    using (var insert = new MachCommand(
        $"INSERT INTO {tableName} VALUES (1, 'pump')", connection))
    {
        insert.ExecuteNonQuery();
    }
    using var query = new MachCommand($"SELECT id, name FROM {tableName}", connection);
    using var reader = query.ExecuteReader();
    while (reader.Read())
    {
        for (var column = 0; column < reader.FieldCount; column++)
        {
            Console.WriteLine($"{reader.GetName(column)} : {reader.GetValue(column)}");
        }
    }
}
finally
{
    using var drop = new MachCommand($"DROP TABLE {tableName}", connection);
    drop.ExecuteNonQuery();
}
```

### Parameter binding {#parameter-binding}

`MachParameterCollection` supports `:name`, `@name`, and `?name` placeholders. Prefer
`:name`, which matches common SQL syntax. Name lookup is case-insensitive. A repeated
name applies one value to all matching positions.

Use `:name` with Machbase 8.7.0 servers. Older servers raise `MachException`.
`@name` and `?name` are legacy provider compatibility formats.

```csharp
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

const string sql = @"
    SELECT NAME
      FROM V$TABLES
     WHERE NAME = :table_name OR NAME = :table_name";

using var command = new MachCommand(sql, connection);

command.Parameters.AddWithValue(":table_name", "V$TABLES");

using var reader = command.ExecuteReader();
while (reader.Read())
{
    Console.WriteLine($"{reader.GetName(0)} : {reader.GetValue(0)}");
}
```

Pass NULL as `DBNull.Value`. See
[Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/)
for shared name syntax.

### Append {#append}

This example creates `NET_APPEND_DEMO`, inserts 100,000 rows, and drops the table. It checks responses with `AppendFlush` every 1,000 rows and reads cumulative counts after `AppendClose`. Expect 100,000 successes and 0 failures. Keep raw row contents out of production logs.

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

const string tableName = "NET_APPEND_DEMO";
using (var create = new MachCommand(
    $"CREATE LOG TABLE {tableName} (ID INTEGER, NAME VARCHAR(40))", connection))
{
    create.ExecuteNonQuery();
}

try
{
    using var appendCommand = new MachCommand(connection);
    var writer = appendCommand.AppendOpen(tableName);
    writer.SetErrorDelegator(error =>
        Console.Error.WriteLine($"Append row error: {error.Message}\n{error.GetRowBuffer()}"));

    try
    {
        for (var i = 1; i <= 100000; i++)
        {
            appendCommand.AppendData(writer, new List<object> { i, $"NAME_{i % 100}" });
            if (i % 1000 == 0) appendCommand.AppendFlush(writer);
        }
    }
    finally
    {
        if (appendCommand.IsAppendOpened) appendCommand.AppendClose(writer);
    }

    Console.WriteLine($"Success Count : {writer.SuccessCount}");
    Console.WriteLine($"Failure Count : {writer.FailureCount}");
    if (writer.FailureCount != 0)
        throw new InvalidOperationException($"Append failed rows: {writer.FailureCount}");
}
finally
{
    if (connection.State == System.Data.ConnectionState.Open)
    {
        try
        {
            using var drop = new MachCommand($"DROP TABLE {tableName}", connection);
            drop.ExecuteNonQuery();
        }
        catch (Exception cleanupError)
        {
            Console.Error.WriteLine($"cleanup failed: {cleanupError.Message}");
        }
    }
}
```

### ARRAY and selected-column Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 full/legacy providers return ARRAY as `object[]`. Element NULL is
`null` within the array. Use `IsDBNull()` to identify whole-array NULL.

Standard `AppendOpen(table)` can also accept `MachSparseArray` as an ARRAY column value.

```csharp
var writer = append.AppendOpen("ARRAY_APPEND_FULL_EXAMPLE");
```

Input rows follow table column order. The
[standard Open example](/dbms/connect/data-input-load-export/array-append/#dotnet-full-open) inserts
sparse values, empty sparse arrays, and whole NULL into `ID LONG, A INT32[4]`, covering
`AppendData()`, Close, and result checks.

The `IList<string>` overload of `AppendOpen()` accepts ordinary columns or
`ARRAY_COLUMN[position]`. To vary positions by row, pass `MachSparseArray` to a
whole-array target. Element targets and `MachSparseArray.Set()` positions are 0-based.

```csharp
using var append = new MachCommand(connection);
var writer = append.AppendOpen(
    "ARRAY_APPEND_EXAMPLE",
    new List<string> { "ID", "A" });
var sparse = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
    .Set(1, 200)
    .Set(3, 400);

try
{
    append.AppendData(writer, new List<object> { 2L, sparse });
}
finally
{
    if (append.IsAppendOpened)
        append.AppendClose(writer);
}
```

An empty `MachSparseArray` means an ARRAY with all NULL elements. `DBNull.Value` means
whole-array NULL. See [Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for overloads and complete validation examples.

### Configure the error delegator {#configure-the-error-delegator}

Register the delegate immediately after opening the writer to receive row errors as
in the example above. Check success/failure counts after close.

### Configure automatic AppendFlush {#configure-automatic-appendflush}

AppendOpen starts an automatic flush thread. To disable it, call
`connection.SetConnectAppendFlush(false)` on an already open writer. Automatic thread
errors may not immediately surface as public exceptions. Retain explicit flush/close
and callback/count checks.

<a id="full-provider-apis-protocol-40-full"></a>

## Protocol 4.0-full APIs {#protocol-4-0-full-apis}

Set `PROTOCOL=4.0-full` to use the extended ADO.NET APIs. In the earlier 8.0.55 package, the limited 4.0 connector was 3.1.3 and the 4.0-full connector was 3.2.2. Some Linux packages contain only the net50 build under `$MACHBASE_HOME/lib/`. For other target frameworks, build from source or use the assemblies restored by NuGet.

- `UniMachNetConnector-net50-8.0.55.dll` – Universal entry point commonly installed
  with the DBMS Standard Linux package
- `machNetConnector-40-net50-3.1.3.dll` – Protocol 4.0 limited connector
- `machNetConnector-40-net50-3.2.2.dll` – Protocol 4.0-full connector

### Main types added in 4.0-full {#main-types-added-in-4-0-full}

- `MachDbProviderFactory` registers and creates the provider with the invariant name `Mach.Data`.
- `MachConnectionStringBuilder` builds connection strings and helps prevent keyword typos.
- `MachDataAdapter`, `MachRowUpdating`, and `MachRowUpdated` support `DataTable` and `DataSet` operations.
- `MachCommandBuilder` generates INSERT and DELETE statements from SELECT. It can also generate UPDATE statements under certain conditions. Before running generated SQL, check that the target table allows those DML operations.

### Enable the full API {#enable-the-full-api}

```csharp
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();
```

For UPDATE/DELETE, check both table-specific requirements and driver SQL generation
capabilities. LOG does not support UPDATE. TAG UPDATE in Machbase DBMS 8.7.0 Standard
Edition requires NAME and BASETIME predicates. Use commands and bindings that follow
[TAG UPDATE Syntax](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
instead of relying on generic CommandBuilder output.

### Use the connection string builder {#use-the-connection-string-builder}

To specify the protocol in an app that references only the unified connector, use `System.Data.Common.DbConnectionStringBuilder`. Read connection settings from the same environment variables as the [first query](#first-query).

```csharp
using System;
using Mach.Data.MachClient;

var builder = new System.Data.Common.DbConnectionStringBuilder
{
    ["SERVER"] = Environment.GetEnvironmentVariable("MACH_HOST") ?? "127.0.0.1",
    ["PORT_NO"] = Environment.GetEnvironmentVariable("MACH_PORT") ?? "5656",
    ["UID"] = Environment.GetEnvironmentVariable("MACH_USER")
        ?? throw new InvalidOperationException("MACH_USER is required"),
    ["PWD"] = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
        ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required"),
    ["PROTOCOL"] = "4.0-full"
};

using var connection = new MachConnection(builder.ConnectionString);
connection.Open();
```

Apps using the older provider's `MachConnectionStringBuilder` must also reference the assembly that provides the base type `Mach.Core.ConnectionStringBuilder`. This builder accepts only keys recognized by that provider. Append the unified connector's `PROTOCOL` key to the final string passed to it, outside the builder's properties.

```csharp
var builder = new MachConnectionStringBuilder
{
    Server = "127.0.0.1",
    Port = 5656,
    UserID = "SYS",
    Password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
        ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required")
};
string dsn = builder.ConnectionString + ";PROTOCOL=4.0-full";
```

### Insert rows with MachDataAdapter {#insert-rows-with-machdataadapter}

Load a LOOKUP table into a `DataTable` and add a row. The command builder executes an
ordinary SQL INSERT. This path does not use the Append protocol.

```csharp
using Mach.Data.MachClient;
using System;
using System.Data;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

using (var create = new MachCommand(
    "CREATE LOOKUP TABLE dotnet_lookup_demo (id INTEGER PRIMARY KEY, name VARCHAR(80))",
    connection))
{
    create.ExecuteNonQuery();
}

using var adapter = new MachDataAdapter(
    "SELECT id, name FROM dotnet_lookup_demo ORDER BY id",
    connection);
using var builder = new MachCommandBuilder { DataAdapter = adapter };

using var table = new DataTable();
adapter.Fill(table);

var newRow = table.NewRow();
newRow["id"] = 2001;
newRow["name"] = "Inserted from MachDataAdapter";
table.Rows.Add(newRow);

adapter.MachRowUpdating += (sender, args) =>
{
    Console.WriteLine(
        $"About to run {args.StatementType} with SQL: {args.Command?.CommandText}");
};

adapter.Update(table);

using var drop = new MachCommand("DROP TABLE dotnet_lookup_demo", connection);
drop.ExecuteNonQuery();
```

Subscribe to the event before calling `Update()` to inspect the SQL that will be sent. If an exception interrupts the example, check whether the practice table exists and remove only objects you created.

### Use DbProviderFactory {#use-dbproviderfactory}

`MachDbProviderFactory.Instance` connects Machbase to provider-neutral configurations
such as `DbProviderFactories` and Dapper.

```csharp
using System;
using System.Data.Common;
using Mach.Data.MachClient;

DbProviderFactory factory = MachDbProviderFactory.Instance;

using DbConnection connection = factory.CreateConnection()!;
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
connection.ConnectionString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
connection.Open();

using DbCommand command = connection.CreateCommand();
command.CommandText = "SELECT COUNT(*) FROM V$TABLES";
var count = (long)command.ExecuteScalar();

Console.WriteLine($"Visible tables: {count}");
```

For automatic factory discovery in configuration-based applications, call
`MachDbProviderFactory.Register()` once at startup so that
`DbProviderFactories.GetFactory("Mach.Data")` returns the same instance.

Protocol `4.0-full` requires Machbase 7.x or later. For older servers, use
`PROTOCOL=4.0` (limited features) or protocols 2.x/3.x.

## Explicit transactions and savepoints {#transaction}

{{< dbms_since "v9.0.0" >}}

For `BeginTransaction()` in .NET 8, use a **4.0-full** provider with transaction APIs and a Standard server supporting protocol 4.0.5. Omitting `PROTOCOL` selects `4.0`, the limited provider, which does not implement `BeginTransaction()`. Check that the following query returns `1` on your server.

```sql
SELECT TX_SAVEPOINTS FROM V$VERSION;
```

Start with an open connection that has no active transaction or open results. Use the default isolation level or specify `IsolationLevel.RepeatableRead`. Associate each participating command with the same `DbTransaction`. The function below accepts two predefined SQL statements that change a TRANSACTION table. It rolls back just the second change and commits the first.

```csharp
static void KeepFirstChange(MachConnection conn, string firstSql, string trialSql)
{
    using var tx = conn.BeginTransaction(System.Data.IsolationLevel.RepeatableRead);
    try
    {
        using var command = conn.CreateCommand();
        command.Transaction = tx;
        command.CommandText = firstSql;
        command.ExecuteNonQuery();
        tx.Save("before_trial");
        command.CommandText = trialSql;
        command.ExecuteNonQuery();
        tx.Rollback("before_trial");
        tx.Release("before_trial");
    }
    catch
    {
        tx.Rollback();
        throw;
    }
    tx.Commit();
}
```

Define SQL in the application and bind external values as parameters. A failure after the savepoint causes this function to roll back the entire transaction. If the commit response is lost, check stored values on a new connection first. See [Savepoint and DDL scope](/dbms/tables/transaction/transaction/#transaction-savepoints).

## VECTOR values and binding {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

Native binding of a VECTOR requires a DBMS 9.0 Standard server and an SDK that supports CMI 4.0.5.
SQL ARRAY and VECTOR are separate types. The same numeric array does not imply the same transport
format. Do not assume an older server supports native VECTOR.

Use the 4.0 and 4.0-full or Universal provider that supports VECTOR.
You can use `MachVector(float[]/double[])`, `MachDBType.VECTOR`, parameters, APPEND, and
`GetFieldValue<MachVector>()` and `GetFieldValue<float[]>()`.
The input and returned arrays are independent copies. Specify an explicit SQL NULL with
`MachDBType.VECTOR` and `DBNull.Value`.

Universal returns public Universal types from GetValue, GetValues, the indexer, and GetFieldType.
Do not depend on the assembly types of the internal provider. Passing a VECTOR to an older
provider is rejected with a NotSupportedException before transmission, and this boundary applies
to automatic protocol selection as well.

On a client without native VECTOR support, you can use the explicit path of converting numeric
JSON with `TO_VECTOR(?,n)` and reading it back with `VECTOR_TO_JSON(V)`. That approach also
requires a server that supports VECTOR.

See also [the runnable examples per language](/dbms/ai-search/application-integration/)
and [the VECTOR type](/dbms/sql/types/vector/).

## Types, cancellation and diagnostics {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `bool, DateOnly, TimeOnly, DateTimeKind.Unspecified` |
| Read nanoseconds | `GetTimeNanoseconds(i), GetString(i)` |
| Parameters and NULL | `GetParameterType(0), DbType.Date, DBNull.Value` |
| Cancellation | `command.Cancel()` |
| Diagnostics | `e.SqlState, e.MachErrorCode, e.Position, e.ColumnNumber, e.ParameterNumber` |

[Cancellation and connection reuse](/dbms/connect/concepts-common/#cancel90) · [Error
positions](/dbms/reference/error-codes/#sqlstate)

A time-series SQL query can report a tie error during execution or while fetching rows. Check `MachErrorCode`, `SqlState` before the next
request. Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](/dbms/reference/error-codes/#tie-conflict)

## Bind intervals and page sizes {#paging90}

Pass integer page sizes. Floating-point binds `2.5` and `1.5` both round to 2. [Rounding and range errors](/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[Prepare sample data](/dbms/connect/concepts-common/#paging90)

Run on an open connection conn. The first result contains 2 and 3.

```csharp
using var cmd = conn.CreateCommand();
cmd.CommandText = "SELECT id FROM MB90_Q45S ORDER BY id " +
                  "OFFSET @off ROWS FETCH NEXT @cnt ROWS ONLY";
foreach (var (name, value) in new[] { ("@off", 1L), ("@cnt", 2L) })
{
    var arg = cmd.CreateParameter();
    arg.ParameterName = name;
    arg.Value = value;
    cmd.Parameters.Add(arg);
}
cmd.Prepare();
using (var rows = cmd.ExecuteReader())
{
    while (rows.Read()) Console.WriteLine(rows.GetValue(0));
}

using var span = conn.CreateCommand();
span.CommandText = "SELECT CAST(@period AS INTERVAL)";
var period = span.CreateParameter();
period.ParameterName = "@period";
period.Value = "1 hour";
span.Parameters.Add(period);
span.Prepare();
Console.WriteLine(span.ExecuteScalar());
```

Remaining results · `01:00:00`

## Cancel a running query {#cancel-example}

{{< dbms_since "v9.0.0" >}}

Pass a long-running test query in `sql` on a dedicated connection. This example requests cancellation after 200 milliseconds. Use the outcome of the original call to distinguish completion from cancellation. If canceled, check for error 3027 and run `SELECT 1` on the same connection. Here `conn` is an open Machbase connection. Add `using System.Threading;` and `using System.Threading.Tasks;` at the start of the file. Run the example inside an `async` method or as top-level statements.

```csharp
using var cmd = conn.CreateCommand();
cmd.CommandText = sql;
using var stop = new CancellationTokenSource();
var timer = Task.Run(async () => {
    try { await Task.Delay(200, stop.Token); cmd.Cancel(); }
    catch (OperationCanceledException) { }
});
try { Console.WriteLine(cmd.ExecuteScalar()); }
catch (MachException e) when (e.MachErrorCode == 3027) {
    Console.WriteLine(e.Message);
}
finally { stop.Cancel(); await timer; }
cmd.CommandText = "SELECT 1";
Console.WriteLine(cmd.ExecuteScalar());
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [dotnet/Program.cs](/assets/dbms/stage/transfer/dotnet/Program.cs)

Use MachConnection with MachConnector40, MachConnector40-full-API or Universal. Choose Protocol=4.0 or 4.0-full. With auto or auto-full the selected provider must support transfers. Copy the Universal .NET 8 assembly to `dotnet/` and run the [project](/assets/dbms/stage/transfer/dotnet/Stage.csproj).

```csharp
long sent = conn.PutFile("sensor.csv", "@~/dotnet.csv");
long received = conn.GetFile("@~/dotnet.csv", "dotnet-copy.csv");
conn.PutStream(input, "@~/dotnet.bin");
conn.GetStream("@~/dotnet.bin", output);
```

Run the complete example from the extracted folder.

```bash
dotnet run --project dotnet/Stage.csproj
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
