---
title: HTTP Write
type: docs
weight: 20
params:
    tabs:
        sync: true
---

The Write API endpoint is `/db/write/{TABLE}`, where `{TABLE}` is the name of the table you want to write to.

Token authentication is enabled by default. For the examples below, obtain an API token
as described in [API Security](/neo/security/) and replace `<API_TOKEN>` with your token.

Although the `query` API can also execute an `INSERT` statement, it is not an efficient way to write data,
since clients must build a static SQL text in the `q` parameter for every request.
The proper way to write data is the `write` API, which is equivalent to the `INSERT` statement.
Another benefit of `write` is that a client application can insert multiple records in a single `write` request.

<a id="request-endpoint-and-parameters"></a>
## Parameters

**Write Parameters**

| param       | default | description                     |
|:----------- |---------|:------------------------------- |
| timeformat  | `ns`     | Time unit: `s`, `ms`, `us`, `ns` |
| tz          | `UTC`    | Time zone: `UTC`, `Local`, or a location name |
| method      | `insert` | Writing method: `insert`, `append`  |
| db          | `MACHBASEDB` | Target database name for multiple-database environments. {{< neo_since ver="8.7.0" />}} |

**INSERT vs. APPEND**

By default, the `/db/write` API uses the `INSERT INTO...` statement to write data. For a small number of records, this method performs similarly to the `append` method.

When writing a large amount of data (e.g., more than several hundred thousand records), use the `method=append` parameter. This tells Machbase Neo to use the `append` method instead of the default `INSERT INTO...` statement, which is implicitly specified as `method=insert`.

**Multiple-Database**

When the server hosts more than one named database, use the `db` query parameter to select the target database for the write, for both `method=insert` and `method=append`. For a JSON body request, the same target can be given as a top-level `"db"` field instead of (or together with) the query parameter; the query parameter takes precedence when both are given.

If `db` is omitted or empty, the write targets the default database `MACHBASEDB`. An invalid database name responds with `400 Bad Request`, and a database that does not exist (or that the connected user cannot access) responds with an error.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?db=OTHERDB
Authorization: Bearer <API_TOKEN>
Content-Type: application/json

{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", 1670380342000000000, 1.0001 ]
        ]
    }
}
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST 'http://127.0.0.1:5654/db/write/EXAMPLE?db=OTHERDB' \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/json" \
  --data-binary @- << 'EOF'
{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", 1670380342000000000, 1.0001 ]
        ]
    }
}
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

payload = {
  "data": {
    "columns": ["name", "time", "value"],
    "rows": [
        ["json-data", 1670380342000000000, 1.0001],
    ],
  }
}

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  headers={"Authorization": "Bearer <API_TOKEN>"},
  params={"db": "OTHERDB"},
  json=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeToDatabase() {
  const payload = {
    data: {
      columns: ["name", "time", "value"],
      rows: [
        ["json-data", 1670380342000000000, 1.0001],
      ],
    },
  };

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE?db=OTHERDB", {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  console.log(await response.text());
}

writeToDatabase();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Net.Http.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var response = await client.PostAsJsonAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?db=OTHERDB",
  new
  {
    data = new
    {
      columns = new[] { "name", "time", "value" },
      rows = new object[]
      {
        new object[] { "json-data", 1670380342000000000L, 1.0001 },
      },
    },
  }
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**Content-Type Header**

The machbase-neo server recognizes the format of the incoming data stream by the `Content-Type` header.
For example, use `Content-Type: application/json` for JSON data, `Content-Type: text/csv` for CSV data, and `Content-Type: application/x-ndjson` for newline-delimited JSON data.

**Content-Encoding Header**

If a client sends a gzip-compressed stream, it should set the `Content-Encoding: gzip` header
to tell machbase-neo that the incoming data stream is encoded in gzip.

## Inputs

### JSON

This request message has the same structure as the SQL statement `INSERT INTO {table} (columns...) VALUES (values...)`.

| name         | type       |  description                        |
|:------------ |:-----------|:------------------------------------|
| data         | object           | Data body                     |
| data.columns | array of strings | List of columns               |
| data.rows    | array of tuples  | Array of record values        |

> Starting with **v8.9.0**, Neo processes JSON writes as a stream. The order of the fields matters.
>
> - `data` must be the last top-level field. If a body `db` is supplied, place it
>   before `data`. If you omit `db`, Neo uses the query parameter or the default database.
> - `data.columns` must be a non-empty array before `data.rows`, and `data.rows`
>   must be the last field in `data`.
>
> Requests that omit `columns` or use a different order must be updated. An
> invalid request returns an error, but rows already inserted or accepted for
> append are not rolled back. Neo may write accepted append rows later.
>
> Resending the entire request can create duplicates. Check which rows have been written
> and which appends are pending before retrying.

**JSON**

```json
{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", 1670380342000000000, 1.0001 ],
            [ "json-data", 1670380343000000000, 2.0002 ]
        ]
    }
}
```

Set the `Content-Type` header to `application/json`.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
Authorization: Bearer <API_TOKEN>
Content-Type: application/json

{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", 1670380342000000000, 1.0001 ],
            [ "json-data", 1670380343000000000, 2.0002 ]
        ]
    }
}
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/json" \
  --data-binary @- << 'EOF'
{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", 1670380342000000000, 1.0001 ],
            [ "json-data", 1670380343000000000, 2.0002 ]
        ]
    }
}
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

payload = {
  "data": {
    "columns": ["name", "time", "value"],
    "rows": [
        ["json-data", 1670380342000000000, 1.0001],
        ["json-data", 1670380343000000000, 2.0002],
    ],
  }
}

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  headers={"Authorization": "Bearer <API_TOKEN>"},
  json=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeJson() {
  const payload = {
    data: {
      columns: ["name", "time", "value"],
      rows: [
        ["json-data", 1670380342000000000, 1.0001],
        ["json-data", 1670380343000000000, 2.0002],
      ],
    },
  };

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE", {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  console.log(await response.text());
}

writeJson();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Net.Http.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var response = await client.PostAsJsonAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  new
  {
    data = new
    {
      columns = new[] { "name", "time", "value" },
      rows = new object[]
      {
        new object[] { "json-data", 1670380342000000000L, 1.0001 },
        new object[] { "json-data", 1670380343000000000L, 2.0002 },
      },
    },
  }
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**Compressed JSON**

If the incoming stream is gzip-compressed, set the `Content-Encoding: gzip` header to tell machbase-neo.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
Authorization: Bearer <API_TOKEN>
Content-Type: application/json
Content-Encoding: gzip

< /csv/post-data.json.gz
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/json" \
  -H "Content-Encoding: gzip" \
  --data-binary "@post-data.json.gz"
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import gzip
import json

import requests

payload = {
  "data": {
    "columns": ["name", "time", "value"],
    "rows": [
        ["json-data", 1670380342000000000, 1.0001],
        ["json-data", 1670380343000000000, 2.0002],
    ],
  }
}

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  headers={
    "Authorization": "Bearer <API_TOKEN>",
    "Content-Type": "application/json",
    "Content-Encoding": "gzip",
  },
  data=gzip.compress(json.dumps(payload).encode("utf-8")),
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeCompressedJson() {
  const payload = {
    data: {
      columns: ["name", "time", "value"],
      rows: [
        ["json-data", 1670380342000000000, 1.0001],
        ["json-data", 1670380343000000000, 2.0002],
      ],
    },
  };

  const stream = new Blob([JSON.stringify(payload)])
  .stream()
  .pipeThrough(new CompressionStream("gzip"));
  const compressedBody = await new Response(stream).blob();

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE", {
    method: "POST",
    headers: {
      "Authorization": "Bearer <API_TOKEN>",
      "Content-Type": "application/json",
      "Content-Encoding": "gzip",
    },
    body: compressedBody,
  });

  console.log(await response.text());
}

writeCompressedJson();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.IO.Compression;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var payload = new
{
  data = new
  {
    columns = new[] { "name", "time", "value" },
    rows = new object[]
    {
      new object[] { "json-data", 1670380342000000000L, 1.0001 },
      new object[] { "json-data", 1670380343000000000L, 2.0002 },
    },
  },
};

var json = JsonSerializer.Serialize(payload);
using var buffer = new MemoryStream();
using (var gzip = new GZipStream(buffer, CompressionMode.Compress, leaveOpen: true))
using (var writer = new StreamWriter(gzip, Encoding.UTF8))
{
  writer.Write(json);
}

using var content = new ByteArrayContent(buffer.ToArray());
content.Headers.ContentType = new MediaTypeHeaderValue("application/json");
content.Headers.ContentEncoding.Add("gzip");

var response = await client.PostAsync("http://127.0.0.1:5654/db/write/EXAMPLE", content);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**JSON with timeformat**

If the time fields are strings instead of UNIX epoch values, add the `timeformat` and `tz` parameters.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=DEFAULT
    &tz=Asia/Seoul
Authorization: Bearer <API_TOKEN>
Content-Type: application/json

{
    "data": {
        "columns":["name", "time", "value"],
        "rows": [
            [ "json-data", "2022-12-07 02:32:22", 1.0001 ],
            [ "json-data", "2022-12-07 02:32:23", 2.0002 ]
        ]
    }
}
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST 'http://127.0.0.1:5654/db/write/EXAMPLE?'\
'timeformat=DEFAULT&'\
'tz=Asia/Seoul' \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/json" \
  --data-binary @- << 'EOF'
{
  "data": {
    "columns":["name", "time", "value"],
    "rows": [
        [ "json-data", "2022-12-07 02:32:22", 1.0001 ],
        [ "json-data", "2022-12-07 02:32:23", 2.0002 ]
    ]
  }
}
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

payload = {
  "data": {
    "columns": ["name", "time", "value"],
    "rows": [
        ["json-data", "2022-12-07 02:32:22", 1.0001],
        ["json-data", "2022-12-07 02:32:23", 2.0002],
    ],
  }
}

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  headers={"Authorization": "Bearer <API_TOKEN>"},
  params={"timeformat": "DEFAULT", "tz": "Asia/Seoul"},
  json=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeJson() {
  const payload = {
    data: {
      columns: ["name", "time", "value"],
      rows: [
        ["json-data", "2022-12-07 02:32:22", 1.0001],
        ["json-data", "2022-12-07 02:32:23", 2.0002],
      ],
    },
  };

  const params = new URLSearchParams({
    timeformat: "DEFAULT",
    tz: "Asia/Seoul",
  });

  const response = await fetch(`http://127.0.0.1:5654/db/write/EXAMPLE?${params}`, {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  console.log(await response.text());
}

writeJson();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Net.Http.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var response = await client.PostAsJsonAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?timeformat=DEFAULT&tz=Asia/Seoul",
  new
  {
    data = new
    {
      columns = new[] { "name", "time", "value" },
      rows = new object[]
      {
        new object[] { "json-data", "2022-12-07 02:32:22", 1.0001 },
        new object[] { "json-data", "2022-12-07 02:32:23", 2.0002 },
      },
    },
  }
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

### NDJSON

NDJSON (Newline Delimited JSON) is a format for streaming JSON data where each line is a valid JSON object. This is useful for processing large datasets or streaming data.

This request message has the same structure as the SQL statement `INSERT INTO {table} (columns...) VALUES (values...)`.

**NDJSON**

```json
{"NAME":"ndjson-data", "TIME":1670380342000000000, "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":1670380343000000000, "VALUE":2.002}
```

Set the `Content-Type` header to `application/x-ndjson`.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
Authorization: Bearer <API_TOKEN>
Content-Type: application/x-ndjson

{"NAME":"ndjson-data", "TIME":1670380342000000000, "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":1670380343000000000, "VALUE":2.002}
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary @- << 'EOF'
{"NAME":"ndjson-data", "TIME":1670380342000000000, "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":1670380343000000000, "VALUE":2.002}
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import json

import requests

rows = [
  {"NAME": "ndjson-data", "TIME": 1670380342000000000, "VALUE": 1.001},
  {"NAME": "ndjson-data", "TIME": 1670380343000000000, "VALUE": 2.002},
]
payload = "\n".join(json.dumps(row) for row in rows)

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  headers={"Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/x-ndjson"},
  data=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeNdjson() {
  const payload = [
    JSON.stringify({ NAME: "ndjson-data", TIME: 1670380342000000000, VALUE: 1.001 }),
    JSON.stringify({ NAME: "ndjson-data", TIME: 1670380343000000000, VALUE: 2.002 }),
  ].join("\n");

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE", {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/x-ndjson" },
    body: payload,
  });

  console.log(await response.text());
}

writeNdjson();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Text;
using System.Text.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var lines = new[]
{
  JsonSerializer.Serialize(new { NAME = "ndjson-data", TIME = 1670380342000000000L, VALUE = 1.001 }),
  JsonSerializer.Serialize(new { NAME = "ndjson-data", TIME = 1670380343000000000L, VALUE = 2.002 }),
};

using var content = new StringContent(string.Join("\n", lines), Encoding.UTF8, "application/x-ndjson");
var response = await client.PostAsync("http://127.0.0.1:5654/db/write/EXAMPLE", content);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**NDJSON with timeformat**

If the time fields are strings instead of UNIX epoch values, write them as follows.

```json
{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:22", "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:23", "VALUE":2.002}
```

Add the `timeformat` and `tz` parameters.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=DEFAULT
    &tz=Local
Authorization: Bearer <API_TOKEN>
Content-Type: application/x-ndjson

{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:22", "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:23", "VALUE":2.002}
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST 'http://127.0.0.1:5654/db/write/EXAMPLE?timeformat=Default&tz=Local' \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary @- << 'EOF'
{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:22", "VALUE":1.001}
{"NAME":"ndjson-data", "TIME":"2022-12-07 02:33:23", "VALUE":2.002}
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import json

import requests

rows = [
  {"NAME": "ndjson-data", "TIME": "2022-12-07 02:33:22", "VALUE": 1.001},
  {"NAME": "ndjson-data", "TIME": "2022-12-07 02:33:23", "VALUE": 2.002},
]
payload = "\n".join(json.dumps(row) for row in rows)

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  params={"timeformat": "Default", "tz": "Local"},
  headers={"Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/x-ndjson"},
  data=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeNdjson() {
  const payload = [
    JSON.stringify({ NAME: "ndjson-data", TIME: "2022-12-07 02:33:22", VALUE: 1.001 }),
    JSON.stringify({ NAME: "ndjson-data", TIME: "2022-12-07 02:33:23", VALUE: 2.002 }),
  ].join("\n");

  const params = new URLSearchParams({
    timeformat: "Default",
    tz: "Local",
  });

  const response = await fetch(`http://127.0.0.1:5654/db/write/EXAMPLE?${params}`, {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "application/x-ndjson" },
    body: payload,
  });

  console.log(await response.text());
}

writeNdjson();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Text;
using System.Text.Json;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var lines = new[]
{
  JsonSerializer.Serialize(new { NAME = "ndjson-data", TIME = "2022-12-07 02:33:22", VALUE = 1.001 }),
  JsonSerializer.Serialize(new { NAME = "ndjson-data", TIME = "2022-12-07 02:33:23", VALUE = 2.002 }),
};

using var content = new StringContent(string.Join("\n", lines), Encoding.UTF8, "application/x-ndjson");
var response = await client.PostAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?timeformat=Default&tz=Local",
  content
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

### CSV

These options are only applicable when the content body is in CSV format.

| param         | default | description                     |
|:------------- |---------|:------------------------------- |
| header        |         | `skip`: skip the first line<br/>`columns`: the header line fields match the table column names. |
| delimiter     | ,       | Field delimiter |

If the CSV data includes a header line, set the `header=skip` query parameter so that machbase-neo ignores the first line.

If the CSV header line specifies the columns to write, use `header=columns`. The header must match the column names of the table, and the header line is used as the *columns* part of the SQL statement `INSERT INTO TABLE(columns...) VALUES(...)`.

If the header line is not included and the `header` option is omitted, the fields of each line must match all the columns of the table in order, because the data is written as the SQL statement `INSERT INTO TABLE VALUES(...)`.

**header=skip**

If you set `header=skip`, the server ignores the first line, and the data must be in the same order as the columns of the table.

```csv
NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
```

The `Content-Type` header should be `text/csv`.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?header=skip
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE?header=skip \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: text/csv" \
  --data-binary @- << 'EOF'
NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

payload = """NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
"""

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  params={"header": "skip"},
  headers={"Authorization": "Bearer <API_TOKEN>", "Content-Type": "text/csv"},
  data=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeCsv() {
  const payload = `NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002`;

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE?header=skip", {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "text/csv" },
    body: payload,
  });

  console.log(await response.text());
}

writeCsv();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Text;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var payload = """
NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
""";

using var content = new StringContent(payload, Encoding.UTF8, "text/csv");
var response = await client.PostAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?header=skip",
  content
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**header=columns**

If the CSV fields are in a different order or are a subset of the actual table columns, set `header=columns`. The server then treats the first line as the column names. The example below internally generates an SQL statement equivalent to `INSERT INTO EXAMPLE (TIME, NAME, VALUE) VALUES(?, ?, ?)`.

```csv
TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002
```

The `Content-Type` header should be `text/csv`.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?header=columns
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE?header=columns \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: text/csv" \
  --data-binary @- << 'EOF'
TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002
EOF
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

payload = """TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002
"""

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  params={"header": "columns"},
  headers={"Authorization": "Bearer <API_TOKEN>", "Content-Type": "text/csv"},
  data=payload,
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeCsv() {
  const payload = `TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002`;

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE?header=columns", {
    method: "POST",
    headers: { "Authorization": "Bearer <API_TOKEN>", "Content-Type": "text/csv" },
    body: payload,
  });

  console.log(await response.text());
}

writeCsv();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;
using System.Text;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var payload = """
TIME,NAME,VALUE
1670380342000000000,csv-data,1.0001
1670380343000000000,csv-data,2.0002
""";

using var content = new StringContent(payload, Encoding.UTF8, "text/csv");
var response = await client.PostAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?header=columns",
  content
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**Compressed CSV**

If the incoming stream is gzip-compressed, set the `Content-Encoding: gzip` header to tell machbase-neo.

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?header=skip
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv
Content-Encoding: gzip

< /csv/post-data.csv.gz
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -X POST http://127.0.0.1:5654/db/write/EXAMPLE?header=skip \
  -H "Authorization: Bearer <API_TOKEN>" \
  -H "Content-Type: text/csv" \
  -H "Content-Encoding: gzip" \
  --data-binary "@post-data.csv.gz"
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import gzip

import requests

payload = """NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
"""

response = requests.post(
  "http://127.0.0.1:5654/db/write/EXAMPLE",
  params={"header": "skip"},
  headers={
    "Authorization": "Bearer <API_TOKEN>",
    "Content-Type": "text/csv",
    "Content-Encoding": "gzip",
  },
  data=gzip.compress(payload.encode("utf-8")),
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function writeCompressedCsv() {
  const payload = `NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002`;

  const stream = new Blob([payload])
  .stream()
  .pipeThrough(new CompressionStream("gzip"));
  const compressedBody = await new Response(stream).blob();

  const response = await fetch("http://127.0.0.1:5654/db/write/EXAMPLE?header=skip", {
    method: "POST",
    headers: {
      "Authorization": "Bearer <API_TOKEN>",
      "Content-Type": "text/csv",
      "Content-Encoding": "gzip",
    },
    body: compressedBody,
  });

  console.log(await response.text());
}

writeCompressedCsv();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.IO.Compression;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");

var payload = """
NAME,TIME,VALUE
csv-data,1670380342000000000,1.0001
csv-data,1670380343000000000,2.0002
""";

using var buffer = new MemoryStream();
using (var gzip = new GZipStream(buffer, CompressionMode.Compress, leaveOpen: true))
using (var writer = new StreamWriter(gzip, Encoding.UTF8))
{
  writer.Write(payload);
}

using var content = new ByteArrayContent(buffer.ToArray());
content.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
content.Headers.ContentEncoding.Add("gzip");

var response = await client.PostAsync(
  "http://127.0.0.1:5654/db/write/EXAMPLE?header=skip",
  content
);
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**CSV with timeformat**

Add the `timeformat` and `tz` query parameters.

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?header=skip
    &timeformat=Default
    &tz=Asia/Seoul
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

NAME,TIME,VALUE
csv-data,2022-12-07 11:39:32,1.0001
csv-data,2022-12-07 11:39:33,2.0002
```
~~~

## Examples

For details of the API, refer to [Request endpoint and parameters](/neo/api-http/write/#request-endpoint-and-parameters).

**Test Table**

{{< tabs >}}
{{< tab name="HTTP" >}}
~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=create tag table if not exists EXAMPLE (name varchar(40) primary key, time datetime basetime, value double)
Authorization: Bearer <API_TOKEN>
```
~~~
{{< /tab >}}
{{< tab name="cURL" >}}
```sh
curl -o - http://127.0.0.1:5654/db/query \
  -H "Authorization: Bearer <API_TOKEN>" \
  --data-urlencode \
  "q=create tag table EXAMPLE (name varchar(40) primary key, time datetime basetime, value double)"
```
{{< /tab >}}
{{< tab name="Python" >}}
```python
import requests

response = requests.get(
  "http://127.0.0.1:5654/db/query",
  headers={"Authorization": "Bearer <API_TOKEN>"},
  params={
    "q": (
        "create tag table EXAMPLE "
        "(name varchar(40) primary key, time datetime basetime, value double)"
    )
  },
)
print(response.text)
```
{{< /tab >}}
{{< tab name="Javascript" >}}
```javascript
async function createTable() {
  const params = new URLSearchParams({
    q: "create tag table EXAMPLE (name varchar(40) primary key, time datetime basetime, value double)",
  });

  const response = await fetch(`http://127.0.0.1:5654/db/query?${params}`, {
    headers: { "Authorization": "Bearer <API_TOKEN>" },
  });
  console.log(await response.text());
}

createTable();
```
{{< /tab >}}
{{< tab name="C#" >}}
```csharp
using System.Net.Http;

using var client = new HttpClient();
client.DefaultRequestHeaders.Add("Authorization", "Bearer <API_TOKEN>");
var sql = Uri.EscapeDataString(
  "create tag table EXAMPLE (name varchar(40) primary key, time datetime basetime, value double)"
);

var response = await client.GetAsync($"http://127.0.0.1:5654/db/query?q={sql}");
response.EnsureSuccessStatusCode();
Console.WriteLine(await response.Content.ReadAsStringAsync());
```
{{< /tab >}}
{{< /tabs >}}

**Time**

The time values in the sample files used in these examples are UNIX epoch values in seconds. Therefore, specify the `timeformat=s` option when loading the data. If the data is stored in a different resolution, change this option to match. Machbase Neo assumes nanoseconds (`ns`) as the default time resolution.

### JSON with epoch

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=s
Authorization: Bearer <API_TOKEN>
Content-Type: application/json

{
  "data":  {
    "columns":["NAME","TIME","VALUE"],
    "rows": [
        ["wave.sin",1676432361,0],
        ["wave.sin",1676432362,0.406736],
        ["wave.sin",1676432363,0.743144],
        ["wave.sin",1676432364,0.951056],
        ["wave.sin",1676432365,0.994522]
    ]
  }
}
```
~~~

**Select rows**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
Authorization: Bearer <API_TOKEN>
```
~~~

### CSV with epoch

If the CSV data has a header line like below, set the `header=skip` query parameter.

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=s
    &header=skip
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

NAME,TIME,VALUE
wave.sin,1676432361,0.000000
wave.cos,1676432361,1.000000
wave.sin,1676432362,0.406736
wave.cos,1676432362,0.913546
wave.sin,1676432363,0.743144

```
~~~

### CSV without header

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?timeformat=s
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,1676432361,0.000000
wave.cos,1676432361,1.000000
wave.sin,1676432362,0.406736
wave.cos,1676432362,0.913546
wave.sin,1676432363,0.743144
```
~~~

### CSV

**Insert**

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=Default
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,2023-02-15 03:39:21,0.111111
wave.sin,2023-02-15 03:39:22.111,0.222222
wave.sin,2023-02-15 03:39:23.222,0.333333
wave.sin,2023-02-15 03:39:24.333,0.444444
wave.sin,2023-02-15 03:39:25.444,0.555555
```
~~~

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
    &timeformat=Default
    &format=csv
Authorization: Bearer <API_TOKEN>
```
~~~

**Append**

When loading a large CSV file, the `append` method can write data several times faster than the `insert` method.

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE?timeformat=s&method=append
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,1676432361,0.000000
wave.cos,1676432361,1.000000
wave.sin,1676432362,0.406736
wave.cos,1676432362,0.913546
wave.sin,1676432363,0.743144
```
~~~

### CSV with time zone

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=Default
    &tz=Asia/Seoul
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,2023-02-15 12:39:21,0.111111
wave.sin,2023-02-15 12:39:22.111,0.222222
wave.sin,2023-02-15 12:39:23.222,0.333333
wave.sin,2023-02-15 12:39:24.333,0.444444
wave.sin,2023-02-15 12:39:25.444,0.555555
```
~~~

**Select rows in UTC**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
    &timeformat=Default
    &format=csv
Authorization: Bearer <API_TOKEN>
```
~~~

### `RFC3339`

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=RFC3339
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,2023-02-15T03:39:21Z,0.111111
wave.sin,2023-02-15T03:39:22Z,0.222222
wave.sin,2023-02-15T03:39:23Z,0.333333
wave.sin,2023-02-15T03:39:24Z,0.444444
wave.sin,2023-02-15T03:39:25Z,0.555555
```
~~~

**Select rows in UTC**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
    &format=csv
    &timeformat=RFC3339
Authorization: Bearer <API_TOKEN>
```
~~~

### `RFC3339Nano` in time zone

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=RFC3339Nano
    &tz=America/New_York
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,2023-02-14T22:39:21.000000000-05:00,0.111111
wave.sin,2023-02-14T22:39:22.111111111-05:00,0.222222
wave.sin,2023-02-14T22:39:23.222222222-05:00,0.333333
wave.sin,2023-02-14T22:39:24.333333333-05:00,0.444444
wave.sin,2023-02-14T22:39:25.444444444-05:00,0.555555
```
~~~

**Select rows in America/New_York**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
    &format=box
    &timeformat=RFC3339Nano
    &tz=America/New_York
Authorization: Bearer <API_TOKEN>
```
~~~

### Timeformat

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=Default
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,2023-02-15 03:39:21,0.111111
wave.sin,2023-02-15 03:39:22.111111111,0.222222
wave.sin,2023-02-15 03:39:23.222222222,0.333333
wave.sin,2023-02-15 03:39:24.333333333,0.444444
wave.sin,2023-02-15 03:39:25.444444444,0.555555
```
~~~

**Select rows in UTC**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 10
    &format=csv
    &timeformat=Default
Authorization: Bearer <API_TOKEN>

```
~~~

### Custom Timeformat

- `hour:min:sec-SPLIT-year-month-day` format in the New York time zone

~~~
```http
POST http://127.0.0.1:5654/db/write/EXAMPLE
    ?timeformat=03:04:05.999999999-SPLIT-2006-01-02
    &tz=America/New_York
Authorization: Bearer <API_TOKEN>
Content-Type: text/csv

wave.sin,10:39:21-SPLIT-2023-02-14 ,0.111111
wave.sin,10:39:22.111111111-SPLIT-2023-02-14 ,0.222222
wave.sin,10:39:23.222222222-SPLIT-2023-02-14 ,0.333333
wave.sin,10:39:24.333333333-SPLIT-2023-02-14 ,0.444444
wave.sin,10:39:25.444444444-SPLIT-2023-02-14 ,0.555555
```
~~~

**Select rows**

~~~
```http
GET http://127.0.0.1:5654/db/query
    ?q=select * from EXAMPLE limit 5
    &format=csv
    &timeformat=2006-01-02 03:04:05.999999999
    &tz=America/New_York
Authorization: Bearer <API_TOKEN>
```
~~~
