---
title: SQL エディター
type: docs
weight: 16
toc: true
---

構文と関数は [DBMS 統合版の SQL リファレンス](/ja/dbms/sql/)を参照してください。ここでは Neo の Web UI でクエリを実行し、結果をグラフに表示して CSV で保存する方法を説明します。

## エディターを開いて実行する {#run}

[Web UI](/ja/neo/getting-started/webui/) にログインし、新しいタブで **SQL** カードを選びます。

{{< figure src="/images/web-sql-pick.png" alt="新しいタブの SQL カード" width="600" >}}

1. エディター上部の接続先を確認します。下の画面では `MACHBASEDB` を選択しています。
2. 左側のエディターにセミコロンで終わる SQL 文を入力します。
3. 左上の <img src="/images/neo/sql-editor/sql_run_icon.png" alt="実行" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> ボタンをクリックするか、`Ctrl+Enter`（macOS では `Cmd+Enter`）を押します。
4. 右側の **RESULT** タブに結果が表示されます。実行ログとエラーは下部のコンソールで確認できます。

{{< figure src="/images/web-select.png" alt="SQL エディターと検索結果" >}}

## Named Args で入力値を変更する {#named-args}

エディターでは `-- env:` コメントで名前付き引数に値を設定します。この例は `EXAMPLE` テーブルで `my-car` タグを選びます。[CSV のインポート例](/ja/neo/import-export/#例)のデータを使う場合は、`my-car` を `name-0` に変更してください。

各例では `-- env:` から `-- env: reset` までの**コードブロック全体を選択**して、
`Ctrl+Enter`（macOS では `Cmd+Enter`）を押します。何も選択せず最後の `reset` 行に
カーソルを置いて実行すると、検索結果が表示されないことがあります。
複数のクエリをまとめて実行すると、**RESULT** に最後の結果が表示されます。

```sql
-- env: named.name='my-car'
SELECT * FROM example WHERE name = :name;
-- env: reset
```

値は後続の文でも有効です。別の引数を追加しても前の値は残るため、使い終わったら `-- env: reset` で初期化してください。

### 名前付き引数の型を指定する {#named-arg-types}

`-- env:` で型を省略すると、`007` のように数値に見える値も文字列として渡されます。
関数に整数を渡すときや、日時を `DATETIME` 列と比較するときは、`型(値)` で指定します。

```sql
-- env: named.epoch=long(1793577127279628041)
SELECT FROM_TIMESTAMP(:epoch);

-- env: tz=Asia/Seoul named.since=datetime('2026-11-02 10:32:07.197719833')
SELECT name, time, value FROM example
WHERE time >= :since ORDER BY time LIMIT 5;
-- env: reset
```

- `long(...)` は Unix エポックからの経過時間をナノ秒単位の 64 ビット整数で渡します。
  最初のクエリでは `FROM_TIMESTAMP` でこの値を日時に変換します。
- `datetime(...)` は日時を直接渡します。2 番目のクエリでは、ソウル時間で指定した
  日時以降の測定値を古い順に 5 件取得します。
- 日付と時刻の間に空白がある場合は、括弧内の値を引用符で囲みます。オフセットを省略すると、
  引数を宣言した時点の `tz` が使われます。`tz` が未設定の場合は UTC になります。
  `datetime(2026-11-02T10:32:07+09:00)` のようにオフセットを明示すると、その指定が優先されます。

| 型 | 別名 | 値 |
|---|---|---|
| `short` | `int16` | 16 ビット符号付き整数 |
| `ushort` | `uint16` | 16 ビット符号なし整数 |
| `int` | `integer`、`int32` | 32 ビット符号付き整数 |
| `uinteger` | `uint32` | `0` ～ `4294967294` |
| `long` | `int64` | 64 ビット符号付き整数 |
| `ulong` | `uint64` | `0` ～ `18446744073709551614` |
| `float` | `float32` | 単精度浮動小数点数 |
| `double` | `float64` | 倍精度浮動小数点数 |
| `datetime` | — | 日時 |
| `string` | — | 引用符で囲んだ文字列 |

Machbase では `uinteger` の `4294967295` と `ulong` の `18446744073709551615` を
`NULL` を表す値として予約しています。これらを数値として指定した場合や、
`short(32768)` のように型の範囲を超えた場合はエラーになります。

`long(123)` を文字列として渡すには、`named.label="long(123)"` のように値全体を引用符で囲むか、
`named.label=string('long(123)')` を使います。[TQL の `named()`](/ja/neo/tql/src/#named)
でも同じ型を指定できます。

## 同じ引数で 1 行を更新して削除する {#modify-data}

テスト用データベースの [EXAMPLE テーブル](/ja/neo/api-http/create-drop/#create-table)を使います。
[TAG テーブルの時系列データの更新](/ja/dbms/tables/tag/tag-data-update-correction/)には
Machbase **Standard Edition** が必要です。すべての文で同じ `:name` と `:time` を使います。
`int64(...)` で時刻をナノ秒単位の整数として正確に渡します。

**1. タグと時刻を確認する**

件数が `0` であることを確認します。該当する行がある場合は、以下の 3 つのコードブロックで
`my-car` を未使用のタグ名に変更し、もう一度確認してください。

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
SELECT COUNT(*) AS matches FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**2. 1 行を追加して値を更新する**

同じタグと時刻を指定し、`value` を `1.50` から `1.61` に変更します。
追加した行をすぐに更新できるように、[`TABLE_FLUSH`](/ja/dbms/sql/syntax/execute-procedure-syntax/#table_flush)
でテーブルの入力バッファーをフラッシュします。本番環境で 1 行ごとに実行する必要はありません。

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
INSERT INTO example (name, time, value)
VALUES (:name, :time, 1.50);
EXEC TABLE_FLUSH(example);

UPDATE example SET value = 1.61
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**3. 結果を確認してテストデータを削除する**

直前の `SELECT` で追加した 1 行だけが返り、`value` が `1.61` になったことを確認します。
`DELETE` を実行する前に、`WHERE` 句が同じタグと時刻を指定していることを確認してください。

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
DELETE FROM example
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

削除後は最後の `SELECT` で該当する行が 0 件になります。`-- env: reset` で引数を初期化します。

## 結果をグラフで見る {#chart}

結果パネルの **CHART** タブを選ぶと、1 列目が X 軸、2 列目が Y 軸になります。列の順序が異なるときは **X Axis** で時刻の列、**Y Axis** で測定値の列を選び、▶ ボタンを押します。

{{< figure src="/images/web-select-chart.jpg" alt="折れ線グラフと軸の選択" width="560" >}}

## CSV のダウンロード {#csv}

結果パネル右上の <img src="/images/neo/sql-editor/sql_download_icon.png" alt="CSV をダウンロード" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> ボタンを押します。画面は 50 行ずつ表示しますが、CSV にはヘッダーとクエリが返した全行が含まれます。時刻の書式とタイムゾーンはエディターの設定に従います。

{{< figure src="/images/neo/sql-editor/web-select-download.png" alt="CSV ダウンロードボタンの位置" width="570" >}}

## エディターのショートカットコマンド {#commands}

次のコマンドは Neo の SQL エディターで使用できます。他のクライアントでは各ツールのコマンドを確認してください。

### テーブル一覧 {#show-tables}

```text
show tables;
```

{{< figure src="/images/neo/sql-editor/web-show-tables.png" alt="テーブル一覧" >}}

### 列とインデックス {#desc}

```text
desc example;
```

{{< figure src="/images/neo/sql-editor/web-desc-table.png" alt="列とインデックス" >}}

### TAG テーブルのタグ一覧 {#show-tags}

```text
show tags example;
```

{{< figure src="/images/neo/sql-editor/web-show-tags.png" alt="TAG テーブルのタグ一覧" >}}

## DBMS 統合版の関連ページ {#dbms}

- [TAG テーブル](/ja/dbms/tables/tag/)
- [タグごとの統計](/ja/dbms/tables/tag/query-analysis/#per-tag-statistics-in-v-table-stat)
- [ROLLUP による集計](/ja/dbms/tables/rollup/)
- [重複の自動排除](/ja/dbms/tables/tag/operations-lifecycle/#automatic-deduplication)
- [LSL と USL で範囲外の入力を拒否](/ja/dbms/tables/tag/table-structure-schema/#design-lsl-and-usl-limits)
- [データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/)
- [バックアップ・復元・マウント](/ja/dbms/operations/admin/backup-restore-mount/)
