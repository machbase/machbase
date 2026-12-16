---
type: docs
title: '20.2.4 タイムゾーン設定辞典'
weight: 50
toc: true
aliases:
  - /dbms-9.0/reference/configuration/configuration-timezone/
---

{{< dbms_since "v8.5.0" >}}

Machbaseでは、クライアントの接続オプションでタイムゾーンを指定できます。datetime値は内部で
ナノ秒値として処理され、タイムゾーンオプションは文字列の入出力変換に影響します。

## 地域のタイムゾーン設定 {#zone90}

{{< dbms_since "v9.0.0" >}}

Standard と Cluster で接続時または接続後に UTC、固定時差、IANA 地域名を指定できます。machsql と machloader の `-z` に `Asia/Seoul`
などを指定します。地域名は季節による時差の変化を反映します。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

この接続での表示と時差のない入力の解釈に適用します。保存済みの瞬間は変わらずコミットも発生しません。無効な地域はエラー3044となり以前の設定を維持します。[計算結果](../../../time-series-sql/date-arithmetic/)

## サポートするタイムゾーン形式

| 形式 | 例 | 説明 |
|------|------|------|
| UTCオフセット | `+0900`, `-0530` | UTCからの時・分のオフセット |

8.5 と 8.7 では固定時差を指定します。

## クライアント別のタイムゾーン設定

### machsql

`-z`でセッションのタイムゾーンを指定します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

### machloader

`-z`でインポート/エクスポート時のdatetime変換に使用するタイムゾーンを指定します。

```bash
machloader -i -d data.csv -t table_name -z +0900
machloader -o -d data.csv -t table_name -z +0900
```

### JDBC

JDBCでタイムゾーンを指定する場合は、ドライバーのドキュメントで接続オプションを確認します。
このページでは`machsql`/`machloader`の`+-HHMM`オフセット形式を説明します。

## タイムゾーンの優先順位

クライアントで`-z +0900`のように明示すると、該当セッションの入出力変換に適用されます。

## タイムゾーン変換の例

`+0900`タイムゾーンを使用する場合は、次のように接続します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## 接続と実行のタイミング

接続要求で地域を省略するとサーバーの既定時差を使います。ツールが時差を送る場合もあります。UTC、GMT、Z と固定時差には季節変化がありません。`TIMEZONE_OFFSET`
は照会時の秒単位の時差なので過去のデータに直接加算しないでください。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

ニューヨークの夏の正午は UTC 16時です。準備文は次回実行から新しい地域を使用します。開いたカーソルの残りの行は開始時の地域を維持します。結果構造が変われば再準備します。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
```

同じ瞬間でもニューヨークは2023-12-31、UTC は2024-01-01です。変更してもトランザクションの基準時刻と保存済み DATE、TIME は維持されます。

| SDK | 設定 |
|---|---|
| Native, JDBC, .NET 40 | `TIMEZONE=America/New_York` |
| Python | `connect(timezone='Asia/Seoul', …)` |
| Node.js | `createConnection({timezone: 'Asia/Seoul', …})` |
| [Embedded](../../../development-tools-integration/concepts-common/embedded/) | `MachConnectWithTimezone` |

Python の地域なし datetime と .NET の Unspecified は DATETIME 変換にセッション地域を使います。瞬間を指定するには UTC
または時差を明示します。Node.js の DATETIME は UTC ナノ秒です。

### インストール済み地域の確認

```bash
cat "$MACHBASE_HOME/share/zoneinfo/tzdata.version"
find "$MACHBASE_HOME/share/zoneinfo" \( -type f -o -type l \) \
  ! -name LICENSE ! -name tzdata.version -printf '%P\n' | sort
```

Native 4.0.5 は接続時と地域変更時に規則を渡します。4.0.4 以前のクライアントは接続時に5文字の時差だけを受け取ります。季節や地域の変更には SDK 更新またはサーバーの
TO_DATE、TO_CHAR で対応します。旧サーバーは地域名に未対応です。Cluster は Broker と実行ノードの tzdata
を揃え、更新後に全ノードを再起動します。不一致は分散実行の準備に失敗します。

9.0 の tzdata 2026f は別名を含め597件です。サーバーはインストール先のデータを使います。[全地域名](/dbms/timezones-2026f.txt)とインストール版を照合します。

Standard の SAMPLE BY で ALIGN TO CALENDAR の地域を省略するとセッションの暦を使います。TIME ZONE 'UTC'
はその集計境界だけに作用します。任意の時差文字列は指定できず、WITH OFFSET は境界の移動に使います。
