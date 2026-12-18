---
type: dbms-v2
title: "タイムゾーン名と時刻の解釈"
weight: 50
toc: true
original: /ja/dbms/reference/configuration/configuration-timezone/
description: "セッションのタイムゾーンと時差を調べ、ニューヨークの暦日、経過時間の 24 時間、UTC の日付が異なる場合を確認します。"
nextstep: query/time-zones
---

同じ装置のアラームが、ソウルでは 1 月 1 日、ニューヨークでは前日の記録として表示されることがあります。入力文字列に `Z` や UTC からの時差が含まれるかを先に調べ、照会した接続のタイムゾーンを確認してください。[同じ瞬間を別の地域で表示する](/ja/dbms-v2/query/time-zones/)実習にも日付が変わる例があります。

{{< dbms_since "v8.5.0" >}}

`DATETIME` はナノ秒単位の時点を格納します。タイムゾーンは、時差がない入力を解釈するときや、同じ時点を文字列で表示するときに使います。

### 接続が使用するタイムゾーン {#session-zone}

9.0 サーバーで次の読み取り専用 SQL を実行し、装置が使用している接続の ID とデータベース名を照合してください。

```sql
SELECT id, current_db_name, timezone, timezone_offset
FROM v$session
WHERE closed = 0 ORDER BY id;
```

たとえば `TIMEZONE` が `+0900` で `TIMEZONE_OFFSET` が 32400 なら、UTC より 9 時間進んでいます。`TIMEZONE_OFFSET` の単位は秒です。地域名を使う接続では、照会時点と過去の測定日の時差が異なる場合があります。表示された数値を過去の値に一律に加えないでください。`V$PROPERTY` で `TIMEZONE` を探して 0 行しか返らなくても、上記の検索で接続のタイムゾーンを確認できます。

## 地域のタイムゾーン設定 {#zone90}

{{< dbms_since "v9.0.0" >}}

Standard と Cluster では、接続時または接続後に UTC、固定の時差、IANA 地域名を指定できます。`machsql` と `machloader` の `-z` に `Asia/Seoul` などを指定します。地域名を使うと季節による時差の変化が反映されます。

以下のタイムゾーン変更の実習は別の接続で行ってください。開始前のタイムゾーンを記録し、終了後は元の値に戻すか、実習用の接続を閉じます。特に接続プールには変更した設定を残さないでください。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

| 式 | ニューヨークでの表示結果 | 理由 |
|---|---|---|
| `1 day` | 2024 年 3 月 10 日 12 時 | 暦上の翌日の同じ時刻 |
| `24 hours` | 2024 年 3 月 10 日 13 時 | 途中で時計が 1 時間進み、実際に 24 時間が経過 |

タイムゾーンを変えても格納済みの時点は変わらず、トランザクションはコミットされません。無効な地域名は `ERR-03044` で拒否され、以前の設定が維持されます。[暦の単位と経過時間](/ja/dbms-v2/query/date-arithmetic/)で秋の例も確認してください。

## サポートするタイムゾーン形式 {#supported-time-zone-format}

| 形式 | 例 | 説明 |
|------|------|------|
| UTC オフセット | `+0900`, `-0530` | UTC を基準とする時・分の時差。季節による変動なし |
| UTC の指定 | `UTC`, `GMT`, `Z` | 9.0 のタイムゾーン名。UTC との時差なし |
| 地域名 | `Asia/Seoul`, `America/New_York` | 9.0 で日付に応じた地域別ルールを適用 |

8.5 と 8.7 では固定時差を指定します。

## クライアント別のタイムゾーン設定 {#client-time-zone-settings}

### machsql {#machsql}

`-z` でセッションのタイムゾーンを指定します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

### machloader {#machloader}

`-z` でインポート/エクスポート時の datetime 変換に使用するタイムゾーンを指定します。

```bash
machloader -i -d data.csv -t table_name -z +0900
machloader -o -d data.csv -t table_name -z +0900
```

### JDBC {#jdbc}

9.0 に対応する JDBC ドライバーでは、接続オプションに `TIMEZONE=Asia/Seoul` のように地域を指定できます。接続後に [V$SESSION](#session-zone) で適用された地域を確認してください。旧クライアントの制限は[接続と実行のタイミング](#connection-and-execution-time)を参照してください。

## タイムゾーンの優先順位 {#time-zone-precedence}

1. 入力に `Z` または時差を明記した場合は、その時差で時点を解釈します。
2. 時差のない入力には現在の接続のタイムゾーンを使います。接続時には `-z +0900` のように指定し、接続後は `ALTER SESSION` で変更できます。
3. 接続要求にタイムゾーン情報がなければ、サーバーの既定の時差を使います。ツールが独自にタイムゾーンを送信するか確認してください。

## タイムゾーン変換の例 {#time-zone-conversion-example}

`+0900` タイムゾーンを使用する場合は、次のように接続します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## 接続と実行のタイミング {#connection-and-execution-time}

同じ時点をニューヨークと UTC で表示します。以下の `NS` は最初の検索が返すナノ秒の値で、次の検索にそのまま使用します。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

最初の検索の `NS` は 1721059200000000000 で、次の検索結果は `2024-07-15 16:00:00` です。プリペアドステートメントでは変更後の次の実行から新しい設定を使います。すでに開いているカーソルの残りの行は、開いた時点の地域で読みます。結果の構造が変わったら、文を準備し直してください。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
```

同じ瞬間でもニューヨークは 2023-12-31、UTC は 2024-01-01 です。変更してもトランザクションの基準時刻と保存済み DATE、TIME は維持されます。

| SDK | 設定 |
|---|---|
| Native, JDBC, .NET 40 | `TIMEZONE=America/New_York` |
| Python | `connect(timezone='Asia/Seoul', …)` |
| Node.js | `createConnection({timezone: 'Asia/Seoul', …})` |
| [Embedded](/ja/dbms-v2/connect/concepts-common/embedded/) | `MachConnectWithTimezone` |

Python の地域なし datetime と .NET の Unspecified は DATETIME 変換にセッション地域を使います。瞬間を指定するには UTC または時差を明示します。Node.js の DATETIME は UTC ナノ秒です。

### インストール済み地域の確認 {#list-installed-regions}

以下は GNU find を使用できる Linux の例です。サーバーを起動したインストールホームを基準に確認します。

```bash
cat "$MACHBASE_HOME/share/zoneinfo/tzdata.version"
find "$MACHBASE_HOME/share/zoneinfo" \( -type f -o -type l \) \
  ! -name LICENSE ! -name tzdata.version -printf '%P\n' | sort
```

Native 4.0.5 では、接続時とタイムゾーン変更時に地域の規則を渡します。4.0.4 以前のクライアントは接続時に 5 文字の時差だけを受け取ります。季節による変化や変更後の地域を反映するには、SDK を更新するか、サーバーの TO_DATE と TO_CHAR で変換してください。旧サーバーは地域名に対応していません。Cluster では Broker と実行ノードの tzdata をそろえ、更新後はすべて再起動します。バージョンが異なると分散実行の準備に失敗します。

9.0 の tzdata 2026f は別名を含め 597 件です。サーバーはインストール先のデータを使います。[全地域名](/dbms/timezones-2026f.txt)とインストール版を照合します。

Standard の SAMPLE BY で ALIGN TO CALENDAR の地域を省略するとセッションの暦を使います。TIME ZONE 'UTC' はその集計境界だけに作用します。任意の時差文字列は指定できず、WITH OFFSET は境界の移動に使います。
