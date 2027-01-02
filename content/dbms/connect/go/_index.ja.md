---
type: dbms
title: Go の database/sql ドライバー
weight: 90
toc: true
description: Go からの接続を確認し、セッションを維持しながらクエリ、入力、トランザクション、Appender の結果を処理します。
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/go/
  - /dbms/reference/sdk-api/go/
  - /dbms-9.0/development-tools-integration/go/
  - /dbms-9.0/reference/sdk-api/go/
---

{{< dbms_since >}}

`database/sql` は各種データベースを共通の方法で操作する Go の標準パッケージです。Machbase ドライバーが呼び出しを要求に変換し、アプリは結果の列を Go の変数に読み込みます。

`sql.DB` は複数の接続を管理します。検索結果を画面に表示するには `QueryContext` から始めます。1 つの要求でデータベースを変更したり直前の入力エラーを確認したりする場合は、[接続を 1 つ確保](#session)します。大量のデータを取り込む場合は[Appender](#appender)を閉じた結果まで確認します。

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルで[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。以下は `database/sql` を使った**接続確認用の独立したプロジェクト**です。空のフォルダーにサンプルファイルを保存し、次の 2 つのコマンドでモジュールを準備してください。

```bash
go mod init example.com/checkserver
go get github.com/machbase/neo-client@v1.8.5
```

既存のプロジェクトに 9.0 サーバーに対応する v2 ドライバーがあれば、以下のインポート先を `github.com/machbase/neo-client/v2` に変更してください。1 つのプログラムで両方のドライバーを同時に登録しないでください。

**check_server.go**

```go
package main

import (
    "context"
    "database/sql"
    "fmt"
    "log"
    "net"
    "net/url"
    "os"
    "time"

    _ "github.com/machbase/neo-client"
)

func check() error {
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
    if err != nil {
        return err
    }
    defer db.Close()
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    var edition string
    if err := db.QueryRowContext(ctx, "SELECT EDITION FROM V$VERSION").Scan(&edition); err != nil {
        return err
    }
    fmt.Println(edition)
    return nil
}

func main() {
    if err := check(); err != nil {
        log.Fatal(err)
    }
}
```

```bash
go run check_server.go
```

Standard サーバーでは `STANDARD` が 1 行表示されます。`sql.Open` は接続プールを準備します。`QueryRowContext` と `Scan` の両方が成功すると、実際の接続と SQL 結果を確認できます。

| 症状 | 最初に確認する箇所 |
|---|---|
| `unknown driver "machbase"` | `main` でドライバーをインポートしているか確認します。|
| `sql: Register called twice` | プログラムと依存パッケージを合わせて v1 と v2 の両方をインポートしていないか確認します。|
| `driver: bad connection` | 同じアドレス、ポート、アカウントで[接続を確認](/ja/dbms/operations/install/validation-checklist/)し、実際にビルドしたモジュールのバージョンとサーバーの対応範囲を比較します。|
| `sql: no rows in result set` | クエリの条件と現在のデータベースを確認します。空の結果と接続失敗を区別してください。|

ここからは**v2 ドライバー**について説明します。v1 と v2 では拡張 API が異なります。

## neo-client の概要 {#neo-client-overview}

`neo-client` は Machbase DBMS および Machbase Neo のネイティブポートに接続する Go モジュールです。v2 では標準の `database/sql` ドライバーを中心に再構成され、v1 で提供していたネイティブの `machgo` パッケージは含まれません。v1 のコードは v2 と互換性がないため、`machgo.Config` や `mdb.Connect()` を使う既存のコードは以下を参考に `database/sql` へ移行してください。

`neo-client` は次のパッケージを提供します。

- `client` はモジュールルートです。`github.com/machbase/neo-client/v2` をインポートすると、標準の `database/sql` ドライバー、`Appender`、構造体へのスキャン、名前付きパラメーターのヘルパーを利用できます。
- `api` は Machbase 専用のデータ型とオプションを定義します。
- `machnet` は `client` が内部で使う低レベルのプロトコルと通信処理を実装します。アプリケーションから直接インポートする必要はほとんどありません。

### 前提条件 {#prerequisites}

- 稼働中の **Machbase サーバー**（DBMS または Neo）のネイティブポート（デフォルト `5656`）にアクセスできるようにします。
- **Go 1.22 以降**
- 有効な **Machbase アカウント**（ローカル開発環境では `sys` / `manager` など）を用意します。

## はじめに {#getting-started}

### インストール {#installation}

最初の接続確認に使った v1 の例とは別のプロジェクトで始めます。以下は新しいモジュールを作成する例です。既存のプロジェクトでは初期化を省略してください。サーバーと一緒に v2 のバージョンが指定されている場合は、`go get` のモジュールパスの末尾に `@` とバージョンを加えます。

```sh
go mod init example.com/sensorapp
go get github.com/machbase/neo-client/v2
go list -m github.com/machbase/neo-client/v2
```

最後のコマンドで表示されたバージョンを確認してください。拡張機能はサーバーとクライアントの両方が対応している必要があります。ビルド済みプログラムの依存モジュールは、`go version -m ./sensorapp` のように実行ファイルのパスを指定して確認します。

### Import {#import}

ドライバーパッケージはブランク識別子でインポートします。ドライバー名 `machbase` で自動登録されるため、別途 `sql.Register()` を呼び出す必要はありません。

```go
import (
    "context"
    "database/sql"
    "fmt"

    _ "github.com/machbase/neo-client/v2"
)
```

## 接続 {#connections}

### DSN 形式 {#dsn-formats}

`neo-client` は次の DSN 形式をサポートします。

- サーバーの指定だけなら `host` または `host:port` を使います。
- URL 形式では `tcp://user:password@host:port/database?as=proxy&fetch_rows=100` のように接続オプションを含められます。
- `key=value` の形式では `key=value;key=value;...` のようにセミコロンで区切ります。例として `user=sys;password=manager;server=127.0.0.1:5656` を使えます。

`key=value` 形式は次の規則に従います。

- 値は `"..."` または `'...'` で引用できます。
- 引用された値内の `;` はリテラル文字として扱います。
- 引用された値内ではバックスラッシュエスケープを使用できます。二重引用符の値では `\"`、単一引用符の値では `\'`、および `\\` を使用できます。
- 引用符が閉じていない、または対応しない場合は解析エラーになります。

**例**

```text
user="sys as demo";password="12;34";server=127.0.0.1:5656;
password="a\"b";server=127.0.0.1:5656;
```

サポートする DSN キーは次のとおりです。

| キー | 説明 |
|----|------|
| `server` | `tcp://user:password@127.0.0.1:5656` 形式のサーバー URL |
| `host`, `port` | サーバーのホストとポートを個別に指定します。デフォルトポートは `5656` です。|
| `user`, `uid` | ログインユーザー |
| `password`, `pwd` | ログインパスワード |
| `database`, `db` | 初期データベース |
| `auth_mode` | 認証方式は `password` または `challenge` です。|
| `auth_key_file`, `auth_key_pem` | `auth_mode=challenge` の秘密鍵ファイルパスまたはインライン PEM |
| `auth_sig_scheme` | チャレンジ認証の署名方式 |
| `fetch_rows`, `fetchrows` | 1 回のフェッチで取得する最大行数（既定値 `1000`） |
| `statement_cache`, `statementcache` | ステートメントキャッシュを `auto`（デフォルト）、`on`、`off` のいずれかに設定します。|
| `io_metrics`, `iometrics` | I/O メトリクスを有効にするには `true`、無効にするには `false` を指定します。|
| `alternative_servers` | `127.0.0.2:5656,backup.example.com:5657` のようなカンマ区切りの代替サーバー一覧 |

`auth_key_file` または `auth_key_pem` を指定し、`auth_mode` を省略するとチャレンジ認証になります。
URL クエリパラメーターも同じオプション名を使用します。

```text
tcp://sys:manager@127.0.0.1:5656/DATABASE_A?statement_cache=on&io_metrics=true
```

不明なキーは `key=value` の DSN ではエラーですが、URL クエリ文字列では無視されます。
URL パスは初期データベースも指定します（`tcp://sys:manager@127.0.0.1:5656/DATABASE_A`）。物理接続ごとに指定データベースが選択され、アプリケーションが直接 `USE` を実行した場合は、その接続がプールで再利用される前に指定データベースへ復元されます。

## 同じ接続で続けて処理する {#session}

`db.QueryContext` を続けて呼び出すと物理接続が変わる場合があります。`db.Conn(ctx)` で 1 つ確保し、同じ `conn` を各処理に渡してください。次の関数は最初の例の `ctx` と `db` を受け取り、現在のデータベース名を調べます。

```go
func currentDatabase(ctx context.Context, db *sql.DB) (string, error) {
    conn, err := db.Conn(ctx)
    if err != nil {
        return "", err
    }
    defer conn.Close()

    var name string
    if err := conn.QueryRowContext(ctx, "SELECT CURRENT_DATABASE()").Scan(&name); err != nil {
        return "", err
    }
    return name, nil
}
```

1 つの要求で[ファイルの検証と入力診断](/ja/dbms/files/read/clients/#validate-client)を行うには、関数内で同じ `conn` を使用します。先に受け取った `rows` を読み、`rows.Err()` と `rows.Close()` を確認してから診断情報を取得します。`conn.Close()` は接続をプールに返します。

## 検索例 {#query-example}

次の例では標準の `database/sql` パッケージでシステムテーブル `M$SYS_TABLES` を検索します。各行にテーブル名、ID、型番号を出力します。`Next()` が終了したら、受信中にエラーが発生しなかったか `rows.Err()` で確認してください。この例と次の例は別ファイルで実行します。

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"net"
	"net/url"
	"os"

	_ "github.com/machbase/neo-client/v2"
)

func main() {
	endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
	if err != nil {
		panic(err)
	}
	defer db.Close()

	ctx := context.Background()
	rows, err := db.QueryContext(ctx, `SELECT NAME, ID, TYPE FROM M$SYS_TABLES ORDER BY NAME`)
	if err != nil {
		panic(err)
	}
	defer rows.Close()

	for rows.Next() {
		var (
			name string
			id   int64
			typ  int
		)
		if err := rows.Scan(&name, &id, &typ); err != nil {
			panic(err)
		}
		fmt.Println(name, id, typ)
	}

	if err := rows.Err(); err != nil {
		panic(err)
	}
}
```

## テーブルの作成と入力 {#create-a-table-and-insert-data}

タグ `example-client` の測定値 10 件を、時刻が 1 秒ずつ離れるように挿入します。以下の SQL は Go プログラムで作成するテーブルの定義です。手動での実行は不要です。`IF NOT EXISTS` は既存のテーブルを再利用するため、`EXAMPLE` がない実習用 DB で始めてください。

```sql
CREATE TAG TABLE IF NOT EXISTS example (
    name VARCHAR(100) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
);
```

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"net"
	"net/url"
	"os"
	"time"

	_ "github.com/machbase/neo-client/v2"
)

func main() {
	endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
	if err != nil {
		panic(err)
	}
	defer db.Close()

	ctx := context.Background()

	_, err = db.ExecContext(ctx, `CREATE TAG TABLE IF NOT EXISTS EXAMPLE (
		NAME   VARCHAR(100)  PRIMARY KEY,
		TIME   DATETIME      BASETIME,
		VALUE  DOUBLE
	)`)
	if err != nil {
		panic(err)
	}

	ts := time.Now()
	for i := 0; i < 10; i++ {
		rec := []any{
			"example-client",
			ts.Add(time.Duration(i) * time.Second),
			3.14 * float64(i),
		}
		result, err := db.ExecContext(ctx, `INSERT INTO EXAMPLE VALUES (?, ?, ?)`, rec...)
		if err != nil {
			panic(err)
		}
		affected, err := result.RowsAffected()
		if err != nil {
			panic(err)
		}
		fmt.Println("Rows affected:", affected)
	}
}
```

正常に実行すると `Rows affected: 1` が 10 回表示されます。同じプログラムを繰り返すと行が追加されます。実習で作ったテーブルは後の Appender の例が終わってから削除してください。

ROWID 対応の Standard Edition で単一の `INSERT ... VALUES` が成功すると、`Result.LastInsertId()` で入力行の ROWID を確認できます。戻り値の型は `int64` のため、ROWID の 64 ビット値を保持するには `uint64` に変換します。バッチ、Appender、`INSERT ... SELECT`、UPSERT は ROWID を返しません。詳細な条件は
[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

## トランザクション {#transaction}

トランザクションは Standard Edition の TRANSACTION テーブルで使います。DBMS 9.0 では `CREATE TABLE` の既定の種類が TRANSACTION です。LOG や TAG の入力とまとめて確定することはできません。以前の組み合わせで `MACHCLI-ERR-2362` と報告された未対応の書き込みは、9.0 では LOG のエラー 2387、TAG などのエラー 2388 に分かれる場合があります。[適用範囲](/ja/dbms/tables/transaction/transaction/)を確認してください。

`EXAMPLE_TX` は名前、時刻、値を受け取る TRANSACTION テーブルとします。前の TAG テーブル `EXAMPLE` と区別してください。`db.BeginTx` でトランザクションを開始してから、同じ `tx` で実行します。

```go
tx, err := db.BeginTx(ctx, nil)
if err != nil {
	panic(err)
}
if _, err := tx.ExecContext(ctx, `INSERT INTO EXAMPLE_TX VALUES (?, ?, ?)`, name, ts, value); err != nil {
	tx.Rollback()
	panic(err)
}
if err := tx.Commit(); err != nil {
	panic(err)
}
```

繰り返す準備コードを減らすには `client.Tx`/`client.TxConn` のクロージャーヘルパーを使用します。関数が `nil` を返すとコミットし、エラーを返すとロールバックしてそのエラーをそのまま返します。
panic が発生するとロールバック後に再度 panic します。

```go
import client "github.com/machbase/neo-client/v2"

err := client.Tx(ctx, db, func(tx *sql.Tx) error {
	if _, err := tx.ExecContext(ctx, `INSERT INTO EXAMPLE_TX VALUES (?, ?, ?)`, name, ts, value); err != nil {
		return err // 自動ROLLBACK
	}
	return nil // 自動COMMIT
})

// TxConnはdb.Conn(ctx)で取得した特定の接続でトランザクションを実行します。
if err != nil {
    panic(err)
}
conn, err := db.Conn(ctx)
if err != nil {
    panic(err)
}
defer conn.Close()
err = client.TxConn(ctx, conn, func(tx *sql.Tx) error {
    // 同じ接続で実行するSQLをここに記述します。
    return nil
})
if err != nil {
    panic(err)
}
```

クロージャーのエラーはそのまま返されるため、`errors.Is`/`errors.As` を引き続き使用できます。強制ロールバックにはセンチネルエラーを返す方法が一般的です。Machbase はトランザクションオプション
（分離レベル、読み取り専用）をサポートしないため、ドライバーが拒否します。

## Appender を使って 1 セッションで複数行を入力する {#appender}

`client.Appender` はクライアントのバッファーにレコードを集め、専用チャネルで送信します。測定値を 1 件送った時点と、サーバーから最終的な成功件数を受け取る時点は異なります。`Append` 中のエラーと `Close` で受け取った成功・失敗件数を個別に確認します。`dsn` には前の例の `endpoint.String()` を使い、`records` には名前、時刻、測定値の順で行を用意します。

```go
import client "github.com/machbase/neo-client/v2"

appender := &client.Appender{}
// 列の一部を指定。以下のAppend()はこの3値だけを送信し、残りの列にはNULLが入ります。
if err := appender.Connect(ctx, dsn, "EXAMPLE", "NAME", "TIME", "VALUE"); err != nil {
	panic(err)
}
defer func() {
	successCount, failCount, err := appender.Close() // 残りのバッファをフラッシュ
	if err != nil {
		panic(err)
	}
	fmt.Println("Append finished. Success:", successCount, "Fail:", failCount)
}()

for _, rec := range records {
	// Connectに渡した列と同じ順序で1つずつ値を渡します。
	if err := appender.Append(rec.Name, rec.Time, rec.Value); err != nil {
		panic(err)
	}
}
```

**主なポイント**

- **対象列を選ぶ**には `Connect` または `WithInputColumns` に列リストを渡します。各 `Append` 呼び出しではその列の値を指定順に渡してください。リストにない列には NULL が入ります。
- **列リストを省略**すると（例 `appender.Connect(ctx, dsn, "EXAMPLE")`）、Appender はテーブルの
  **全列**を対象とし、各 `Append` は `nil` を含めて全列の値を提供する必要があります。そうしないと値の数のエラーになります。
- `Append` は行をバッファリングします。即時送信は `Flush()` を呼び出します。`Close()` はフラッシュとともにセッション単位の成功・失敗件数を返します。
- バッファリングは `WithBatchMaxRows`、`WithBatchMaxBytes`、`WithBatchMaxDelay` で調整できます。
  - `WithBatchMaxRows(rows)` のデフォルトは `512` 行、最小値は `1` 行です。
  - `WithBatchMaxBytes(bytes)` のデフォルトは `512KB`、最小値は `4KB` です。
  - `WithBatchMaxDelay(duration)` のデフォルトは `5ms`、最小値は `1ms` です。`0` を指定すると時間によるしきい値を無効にします。
- Appender は TAG、LOG、TRANSACTION テーブルで動作しますが、SQL を迂回するため、Append はいずれのトランザクションにも含まれません。

```go
appender := &client.Appender{}
if err := appender.Connect(ctx, dsn, "EXAMPLE", "NAME", "TIME", "VALUE"); err != nil {
	panic(err)
}
defer appender.Close()

appender.
	WithBatchMaxBytes(1024 * 1024).           // 1 MBの閾値
	WithBatchMaxRows(2000).                   // 行数の閾値
	WithBatchMaxDelay(500 * time.Millisecond) // 最大遅延の閾値
```

{{< callout type="warning" >}}
有効な Appender を使用する接続で通常のクエリを併用しないでください。
Append のワークロードには別接続を使用してください。
{{< /callout >}}

### ARRAY と選択列 Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

通常の `appender.Connect(ctx, dsn, table)` で列引数を省略し、ARRAY 列の値に `api.NewSparseArray()` で作成したオブジェクトを渡せます。固定要素の選択とは異なります。

```go
if err := appender.Connect(ctx, dsn, "ARRAY_APPEND_FULL_EXAMPLE"); err != nil {
    return err
}
```

`ID LONG, A INT32[4]` テーブルの入力順序、スパース値の構成、エラー時の Close、検索確認は
[通常 Connect の例](/ja/dbms/connect/data-input-load-export/array-append/#go-full-open)を参照してください。

```go
func appendSelected(ctx context.Context, dsn string) error {
    appender := &client.Appender{}
    if err := appender.Connect(
        ctx,
        dsn,
        "ARRAY_APPEND_EXAMPLE",
        "ID",
        "A[0]",
        "A[3]",
    ); err != nil {
        return err
    }
    if err := appender.Append(int64(1), int32(10), int32(40)); err != nil {
        _, _, _ = appender.Close()
        return err
    }
    success, failed, err := appender.Close()
    if err != nil {
        return err
    }
    if failed != 0 {
        return fmt.Errorf(
            "append result: success=%d failed=%d",
            success,
            failed,
        )
    }
    return nil
}
```

上記は `context`、`fmt`、`client "github.com/machbase/neo-client/v2"` のインポートを前提とします。

行ごとに異なる位置を入力する場合は `api.NewSparseArray()` を使用します。`Array.Set()`、`Get()`、
`Entries()`、および要素位置を指定した Append 対象の位置は 0 始まりです。
API とバージョン制限は
[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

## 結果を構造体にスキャン {#scan-results-into-structs}

列順に全対象を列挙する代わりに、`db` タグで列を構造体フィールドにマッピングできます。ヘルパーは取得済みの `*sql.Rows` をそのまま受け取るため、標準 `database/sql` API と併用できます。

```go
import client "github.com/machbase/neo-client/v2"

type TagRecord struct {
	Name  string    `db:"NAME"`
	Time  time.Time `db:"TIME"`
	Value float64   `db:"VALUE"`

	cached string // 非公開またはタグなしのフィールドは無視
}

records, err := client.Select[TagRecord](ctx, db,
	`SELECT NAME, TIME, VALUE FROM EXAMPLE WHERE NAME = ? ORDER BY TIME LIMIT 100`, "sensor-1")
```

**利用できるヘルパー**

| 関数 | 用途 |
| --- | --- |
| `Select[T](ctx, q, query, args...)` | クエリを実行し、全行を `[]T` にスキャン |
| `Get[T](ctx, q, query, args...)` | クエリを実行し、最初の行をスキャン。結果がなければ `sql.ErrNoRows` |
| `ScanAll[T](rows)` / `ScanOne[T](rows)` | 呼び出し側がすでに開いた rows に同じ操作を実行 |
| `ScanEach[T](rows, fn)` | メモリ使用量を一定に保ちながら 1 行ずつストリーミング |
| `NewCursor[T](rows)` | 明示的な `Next`/`Value`/`Err` イテレーター |
| `ScanStruct(rows, &dest)` | `rows.Next()` を呼ばずに現在の行をスキャン |
| `ScanRow(rows, &dest)` / `ScanRows(rows, &slice)` | ジェネリクスを使用しない形式 |

`T` は構造体、構造体ポインター、単一列クエリのスカラー、`map[string]any` のいずれかです。

**マッピング規則**

- タグキーは `db` で、既存 DTO をそのまま使用できるように `json` タグを代替として使用します。
- 列名は大文字・小文字を区別せずに一致するため、`db:"id"` は `ID` 列と一致します。
- `db:"-"` はフィールドを除外し、**タグなしフィールドも除外**されます。タグなしフィールドを名前でマッピングするには `WithNameMapper(client.NameMapperIdentity())` を呼び出してください。
- 埋め込み構造体は平坦化され、名前のあるネスト構造体は `parent.child` で指定します。
- NULL 列は `nil` になる `*T` フィールド、または `sql.Null[T]` で受け取れます。

デフォルトのマッピングは厳密です。一致するフィールドがない列と、一致する列がないフィールドはどちらもエラーとなり、変更された `SELECT *` が値を黙って欠落させることを防ぎます。呼び出しごとに `WithLaxColumns()` または `WithLaxFields()` で緩和できます。

DATETIME 列を `string`、`int64`、`time.Time` フィールドにスキャンする際は、machbase-neo HTTP API の
`timeformat`/`tz` クエリパラメーターと名前を合わせた追加の `db` タグオプションを使用できます。

```go
type Row struct {
	Time  string    `db:"TIME,timeformat=2006-01-02 15:04:05,tz=Local"` // カスタムレイアウト + 表示タイムゾーン
	Epoch int64     `db:"TIME,timeformat=ms"`                           // ミリ秒単位のエポック
	At    time.Time `db:"TIME,tz=UTC"`                                  // フィールド別にタイムゾーンを上書き
}
```

- `timeformat=<Go time layout>` は `string` と `*string` フィールドの Go 時刻レイアウトを指定します。エポックを数値文字列で表すときは `ns`、`us`、`ms`、`s` を使います。
- `timeformat=ns|us|ms|s` は `int64` と `*int64` フィールドのエポックの単位を指定します。
- `tz=<IANA name>|Local|UTC` は `string`、`time.Time` およびそのポインター型のフィールドのタイムゾーンを指定します。

このオプションはタグがなくても適用されます。DATETIME 列に一致する `string`、`int64`、`time.Time` のフィールドは、デフォルトとして `WithDateTime(timeformat, tz)` を使用します。`WithDateTime` も未設定なら
`timeformat="2006-01-02 15:04:05.999"` と `tz="Local"` を使用します。フィールド自体のタグは常に `WithDateTime` より優先されます。

`Select`、`ScanAll`、`ScanRows` は結果全体をメモリに読み込むため、`WithMaxRows`（デフォルト 1000）を超えると `ErrScanTooManyRows` で中断します。`WithMaxRows(n)` で上限を増やすか、`WithMaxRows(0)` で制限を解除できます。制限のない `ScanEach` や `NewCursor` でストリーミングすることもできます。

```go
rows, err := db.QueryContext(ctx, `SELECT NAME, TIME, VALUE FROM EXAMPLE`)
if err != nil {
	panic(err)
}
defer rows.Close() // ヘルパーは受け取ったrowsを閉じない

var total float64
err = client.ScanEach(rows, func(rec TagRecord) error {
	total += rec.Value
	return nil
})
```

## 名前付きパラメーター {#named-parameters}

`NamedArgs` は構造体または `map[string]any` を、同じ `db` タグで `sql.Named` 引数に変換します。
SQL テキストを検査・書き換えず、`:name` プレースホルダーはサーバーが直接解釈します。

```go
type condition struct {
	Name string    `db:"name"`
	From time.Time `db:"from"`
	To   time.Time `db:"to"`
}

args, err := client.NamedArgs(condition{Name: "sensor-1", From: begin, To: end})
if err != nil {
	panic(err)
}

records, err := client.Select[TagRecord](ctx, db, `
	SELECT NAME, TIME, VALUE FROM EXAMPLE
	 WHERE NAME = :name AND TIME BETWEEN :from AND :to`, args...)
```

名前付きパラメーターには、パラメーター名メタデータを報告するサーバー（Machbase v8.7.0 以降）が必要です。`client.SupportsNamedParameters(ctx, db)` で確認します。未対応の場合、クエリは
`client.ErrNamedParamsUnsupported` で失敗するため、位置指定プレースホルダー `?` を使用する必要があります。一般的な SQL 機能と SDK 別の違いは
[名前付きバインドパラメーターの構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。


## Machbase 8.7 の DECIMAL と名前付きパラメーター {#decimal-and-named-parameters-in-machbase-8-7}

Machbase 8.7 は正確な DECIMAL 値、NULL 許容列情報、名前付きパラメーターを提供します。

```go
import "database/sql"
import client "github.com/machbase/neo-client/v2"

amount, err := client.ParseDecimal("1234567890.125", 30, 3)
if err != nil {
	panic(err)
}
result, err := conn.ExecContext(ctx,
	"INSERT INTO payments(id, amount) VALUES (:id, :amount)",
	sql.Named("id", int32(1)),
	sql.Named("amount", amount),
)
if err != nil {
	panic(err)
}
```

`database/sql` ドライバーは `sql.Named` を受け取り、取得した DECIMAL 値を正確な文字列で返します。パラメーター名は大文字と小文字を区別せずに照合します。同じプレースホルダーのすべての出現位置に一度渡した値が適用されます。名前指定と位置指定の引数は併用できません。`client.NamedArgs` は構造体または map から `sql.Named` のリストを作ります。

Machbase 8.5 系に接続する場合は、そのサーバーバージョンがサポートするテーブル・データ型と、位置指定パラメーター `?` を使用してください。名前付きパラメーターと Machbase 8.7 のデータ型は使用できず、
NULL 許容列情報が不明な場合（`ColumnType.Nullable()` が `ok=false` を返す場合）があります。

### プリペアドステートメントと文キャッシュ {#prepared-statements-and-statement-cache}

`db.PrepareContext` で作成した文は繰り返し実行できます。
ドライバーは接続ごとにステートメントをキャッシュします。DSN の `statement_cache=auto|on|off` で設定します。
テーブルを削除して再作成したときや結果列の型を変更したときは、キャッシュされたメタデータを更新するため、ステートメントを再度準備してください。`USE` でセッションのデータベースを切り替えた後も、切り替え先でステートメントを準備し直し、カーソルを開き直します。

## 付属サンプルの実行 {#run-the-included-examples}

neo-client のソースプロジェクトの `_example/` に実行可能な例があります。以下は専用のローカル実習環境で実行する例です。入力サンプルはコードを確認してから使用し、実際のアカウントのパスワードをコマンドラインやシェル履歴に残さないでください。

```sh
go run ./_example/query.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/append.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/insert.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/scanbytag.go -s 127.0.0.1:5656 -u sys -p manager
```

## 補足と制限事項 {#notes-and-limitations}

- 位置指定と名前付きのプレースホルダーを使用できますが、1 つの文で両方を混在させることはできません。名前付き API では `sql.Named()` を使います。共通の SQL 機能と SDK ごとの違いは[名前付きバインドパラメーターの構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。
- `database/sql` の接続プールは通常の `sql.DB` の方式で動作します。DSN に `database`/`db` を指定すると、物理接続ごとに指定データベースを選択します。アプリケーションが直接 `USE` を実行したセッションは、プールへの返却前に設定済みデータベースへ復元されます。
- ROWID 対応の Standard Edition では、単一 INSERT 結果で `Result.LastInsertId()` を呼び出せます。返された `int64` を `uint64` に変換して ROWID のビットパターンを保持します。詳細は
  [ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。
- 使用後の `Rows`、`Stmt`、`sql.Conn`、`sql.DB` は必ず閉じてください。構造体スキャンヘルパーは受け取った rows を閉じません。
- `Appender.Close()` は Append セッションの成功・失敗件数を返します。
- パラメーター型はドライバーの実装に依存します。一般的な SQL 型、`time.Time`、`[]byte`、`net.IP`、`api.Decimal` を使えます。この v2 の `database/sql` ドライバーはバインド値の検査で Go の `bool` 引数を拒否します。SQL の[BOOLEAN 型](/ja/dbms/sql/types/boolean/)とドライバーが受け付ける Go の型を区別してください。

## VECTOR の値とバインディング {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

VECTOR の native バインディングには、DBMS 9.0 Standard サーバーと CMI 4.0.5 をサポートする SDK が必要です。
SQL ARRAY と VECTOR は別の型であり、同じ数値配列だからといって同じ転送形式を使うわけではありません。旧来のサーバーが native VECTOR をサポートしていると想定しないでください。

`database/sql` の例題の VECTOR の値は、DBMS 9.0 をサポートする neo-client/v2 SDK でバインドします。サーバーと SDK を併せて更新し、実際の対象列が VECTOR であるかを確認します。
JSON 変換の経路を使う場合も、サーバーに VECTOR の SQL 機能が必要です。数値配列を既存の ARRAY の引数として送ることと、VECTOR の引数として送ることは区別します。

native VECTOR をサポートしないクライアントでは、数値 JSON を `TO_VECTOR(?,n)` で変換し
`VECTOR_TO_JSON(V)` で読む明示的な経路を使用できます。この方法でも VECTOR をサポートするサーバーが必要です。

[言語別の実行例](/ja/dbms/ai-search/application-integration/)と
[VECTOR 型](/ja/dbms/sql/types/vector/)を併せて参照してください。

## 実行の取り消し {#cancel-execution}

{{< dbms_since "v9.0.0" >}}

machnet の `conn.SupportsCancel()` で確認し `stmt.Cancel(ctx)` または `conn.Cancel(ctx)` を呼びます。旧サーバーでは
Context の取り消しで接続が閉じる場合があります。

[接続の再利用](/ja/dbms/connect/concepts-common/#cancel90)

## 実行中の検索の取り消し {#cancel-example}

{{< dbms_since "v9.0.0" >}}

実習専用接続で時間のかかる検索文を sql として渡します。200 ミリ秒後に取り消しを要求し、元の実行結果で完了と取り消しを区別します。3027 を確認後に同じ接続で SELECT 1 を実行します。
c は machnet 接続です。先に実行が完了すればその結果を返します。

```go
package example

import (
	"context"
	"fmt"
	"github.com/machbase/neo-client/v2/machnet"
	"time"
)

func run(c *machnet.ConnHandle, sql string) error {
	if !c.SupportsCancel() {
		return machnet.ErrCancelNotSupported
	}
	s, err := c.AllocStmt()
	if err != nil {
		return err
	}
	defer s.Free()
	ctx, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	done := make(chan error, 1)
	go func() { done <- s.ExecDirect(ctx, sql) }()
	select {
	case err := <-done:
		return err
	case <-time.After(200 * time.Millisecond):
		cancelErr := s.Cancel(ctx)
		err = <-done
		if cancelErr != nil {
			return cancelErr
		}
	}
	code, _ := s.Error()
	if err != nil && code != 3027 {
		return err
	}
	if err = s.ExecDirect(ctx, "SELECT 1"); err != nil {
		return err
	}
	row, err := s.Fetch(ctx)
	fmt.Println(code, row)
	return err
}
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [go/main.go](/assets/dbms/stage/transfer/go/main.go)

`github.com/machbase/neo-client/v2` を client としてインポートし、machnet を使う *sql.DB から専用の *sql.Conn を取得します。error を返す関数で io.Reader と io.Writer を渡し、コンテキストで中断します。NEO_CLIENT に対応モジュールのソースの絶対パスを指定します。

```go
conn, err := db.Conn(ctx)
if err != nil { return err }
defer conn.Close()
if _, err = client.PutFile(ctx, conn, "sensor.csv", "@~/go.csv"); err != nil {
    return err
}
if _, err = client.GetFile(ctx, conn, "@~/go.csv", "go-copy.csv"); err != nil {
    return err
}
if _, err = client.PutStream(ctx, conn, input, "@~/go.bin"); err != nil {
    return err
}
_, err = client.GetStream(ctx, conn, "@~/go.bin", output)
return err
```

展開先のフォルダーで実行します。

```bash
(cd go && go mod init stage.demo &&
 go mod edit -replace "github.com/machbase/neo-client/v2=$NEO_CLIENT" &&
 go get github.com/machbase/neo-client/v2 && go build -o stage-go .)
./go/stage-go
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
