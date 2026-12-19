---
type: dbms
title: ROWID と業務上の識別子
weight: 60
toc: true
description: 内部行識別子とテーブルで宣言した主キーを比較し、それぞれを使える範囲を確認します。
aliases:
  - /dbms/reference/sql/rowid/
  - /dbms/application-integration/rowid-generated-id/
  - /dbms/development-tools-integration/rowid-generated-id/
  - /dbms-9.0/reference/sql/rowid/
  - /dbms-9.0/application-integration/rowid-generated-id/
  - /dbms-9.0/development-tools-integration/rowid-generated-id/
---

複数の装置から同じ時刻の測定値が届くことがあります。[同順位を解決するキー](/ja/dbms/troubleshooting/tie-conflict/)や別のサーバーでも維持する業務上の識別子は、元の装置番号と連番で別に管理してください。

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から利用できます

`ROWID` はテーブル内の 1 行を再び見つけるための 64 ビット識別子です。ここでは SQL での意味、テーブルごとの検索条件、INSERT の実行結果と有効期間を説明します。SDK 別の取得 API とコードは[SDK の機能別対応状況](/ja/dbms/connect/sdk-support-scope/)と各言語のページを参照してください。

この機能は Standard Edition でサポートします。サーバーと SDK を ROWID に対応するバージョンへ一緒に更新してください。Cluster Edition では使用できません。

## ROWID と業務キーの区別 {#rowid-and-business-keys}

ROWID は現在のテーブルの保存行の位置を示す識別子であり、注文番号や機器 ID などの永続的な業務キーではありません。

- 通常の列ではないため `SELECT *` には含まれません。必要な場合は明示的に選択してください。
- 他のテーブルの ROWID と比較したり、他のテーブルの参照に使用したりしないでください。
- ROWID 値を分解したり算術演算に使用したりしないでください。
- 数値の大小はテーブル全体の取り込み順序を意味しません。
- 新規テーブルには `ROWID` という実列を定義できません。
- 旧バージョンで実際の `ROWID` 列を作成したテーブルでは、その列を優先します。ROWID 疑似列を使用するには既存列の名前を変更してください。

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE name = 'TAG-01';
```

例の `sensor_tag` はタグ名、時刻、測定値を持つ TAG テーブルです。上のクエリで取得した番号を使って**同じテーブルの 1 行**を再取得できます。下の SQL の `?` は[プリペアドステートメント](/ja/dbms/connect/jdbc/prepared-types/)で番号をバインドする位置です。空の DB で実行する場合は[業務キーとの比較例](#rowid-lab)から始めてください。

## テーブル別のサポート範囲 {#support-by-table-type}

| テーブル | ROWID の意味 | 参照条件 | 単一行 INSERT の結果 |
|--------|--------------|-----------|------------------|
| LOG | 保存されたログ行の識別子 | `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY` | 生成された ROWID を返す |
| TAG | 保存された元の TAG 行の識別子 | 最上位の `AND` 条件に含まれる単一の `ROWID = 値` | 生成された ROWID を返す |
| TRANSACTION | 単一の `LONG`/`INT64` PRIMARY KEY 値 | 既存 PK がサポートする条件 | PK 値を ROWID として返す |
| LOOKUP | 単一の `LONG`/`INT64` PRIMARY KEY 値 | 既存 PK がサポートする条件 | PK 値を ROWID として返す |
| VOLATILE | 単一の `LONG`/`INT64` PRIMARY KEY 値 | 既存 PK がサポートする条件 | PK 値を ROWID として返す |

TRANSACTION、LOOKUP、VOLATILE では、`AUTO_INCREMENT` の使用に関係なく、値が `0` 以上の単一
`LONG`/`INT64` PRIMARY KEY を ROWID として使用します。アプリケーションが PK 値を指定した場合はその値を、
`AUTO_INCREMENT` PK を省略または NULL にした場合はサーバーが生成した値を返します。負数の PK は ROWID として使用できません。

LOG と TAG の ROWID の範囲は `0..UINT64_MAX-1`、主キーを基にする 3 種類のテーブルでは `0..INT64_MAX` です。`0` は有効な値で、`UINT64_MAX` は ROWID として使用できません。

### LOG の参照 {#log-queries}

LOG の ROWID は範囲参照とソートに使用できます。`_ARRIVAL_TIME` は複数行で同じ値になる場合があるため、特定行の再検索には ROWID を使用します。

```sql
SELECT ROWID, message
  FROM app_log
 WHERE ROWID >= ?
   AND ROWID < ?
 ORDER BY ROWID;
```

`ROWID IN (...)` はサポートしません。

### TAG の参照 {#tag-queries}

TAG は単一 ROWID の等値参照のみをサポートします。タグ名、時刻、値の条件を `AND` で併用でき、すべての条件を満たす行だけを返します。

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE ROWID = ?
   AND name = 'TAG-01'
   AND time >= TO_DATE('2026-08-10 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

次の表で X の条件は TAG の ROWID には使用できません。対応しているのは単一の ROWID との等価比較です。

| 使用方法 | サポート |
|--------|:---------:|
| `ROWID = ?` | O |
| `ROWID > ?`、`BETWEEN` などの範囲条件 | X |
| `ROWID IN (...)` | X |
| `ROWID = ? OR ...` | X |
| `ORDER BY ROWID` | X |
| `DELETE ... WHERE ROWID = ?` | X |
| ロールアップ、カスタムロールアップ、統計の結果との組み合わせ | X |

### TRANSACTION、LOOKUP、VOLATILE の比較 {#comparing-transaction-lookup-and-volatile}

<a id="rowid-lab"></a>

以下の 3 つのテーブルはいずれも `AUTO_INCREMENT` を使います。同名のオブジェクトがない実習用 DB で、明示的に番号を入れて主キーと ROWID を比較します。

```sql
CREATE TRANSACTION TABLE V2R_ORDERS (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100), customer VARCHAR(32)
);

CREATE LOOKUP TABLE V2R_LOOKUP_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE V2R_VOLATILE_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

```sql
INSERT INTO V2R_ORDERS VALUES (41, 'motor', 'LINE-A');
INSERT INTO V2R_LOOKUP_ORDERS VALUES (41, 'motor');
INSERT INTO V2R_VOLATILE_ORDERS VALUES (41, 'motor');

SELECT ROWID, id, item FROM V2R_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_LOOKUP_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_VOLATILE_ORDERS WHERE id = 41;
```

各クエリの出力は `41, 41, motor` です。`LONG` の主キーが 41 なので 3 テーブルすべての ROWID も 41 です。別のテーブルの 41 番の行が同一の注文を指すとは限りません。[再起動後の自動採番の違い](/ja/dbms/sql/syntax/auto-increment-syntax/#differences-by-table-type)も確認してください。

| 項目 | TRANSACTION | LOOKUP | VOLATILE |
|------|-------------|--------|----------|
| 再起動後に行と次の自動値を保持 | O | O | X |
| 明示的トランザクション | O | X | X |
| `INSERT ... SELECT` で自動値を生成 | O | X | X |
| AUTO_INCREMENT テーブルの UPSERT | O (ROWID 返却は X) | X | X |
| 単一行 `INSERT ... VALUES` の結果 ROWID | O | O | O |

LOOKUP の `PROPERTY(SEQUENCE)` と `NEXTVAL()` は `AUTO_INCREMENT` とは別の機能です。同じ列に両方式を指定しないでください。

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0 では対象 DDL の実行前に保留中の変更が確定します。

[コミット結果の確認](/ja/dbms/tables/transaction/transaction/#ddl90)

以下は**8.7 系**の TRANSACTION テーブルの制限です。明示的トランザクションの実行中は TRANSACTION テーブルの DDL を実行できません。`CREATE TRANSACTION TABLE` が `ERR-02362` で失敗した場合は、先に `COMMIT` または `ROLLBACK` を実行してから再試行してください。

### JOIN、集約、View {#join-aggregation-and-views}

注文 41 に商品を 2 つ関連付けます。JOIN 結果全体を表す単一の ROWID はないので、元のテーブルの別名を使ってそれぞれの ROWID を取得します。

```sql
CREATE TRANSACTION TABLE V2R_ORDER_ITEMS (
    line_no LONG PRIMARY KEY, order_id LONG, item VARCHAR(100)
);
INSERT INTO V2R_ORDER_ITEMS VALUES (501, 41, 'motor');
INSERT INTO V2R_ORDER_ITEMS VALUES (502, 41, 'bearing');

SELECT a.ROWID AS order_rowid,
       b.ROWID AS item_rowid,
       a.customer, b.item
  FROM V2R_ORDERS a JOIN V2R_ORDER_ITEMS b ON a.id = b.order_id
 ORDER BY b.line_no;
```

| 参照形式 | ROWID の処理 |
|-----------|------------|
| JOIN | 必要なソーステーブルの別名ごとに `alias.ROWID` を指定 |
| 集約、`GROUP BY`、`DISTINCT`、集合演算 | 結果行に新しい ROWID を生成しない |
| ビュー、CTE、インラインビュー | 内側の SELECT で ROWID を明示的に選択した場合だけ引き継ぐ |

2 つの商品で注文側の番号 41 は繰り返され、商品側の番号だけが異なります。

| order_rowid | item_rowid | customer | item |
|---:|---:|---|---|
| 41 | 501 | LINE-A | motor |
| 41 | 502 | LINE-A | bearing |

実習が終わったら、上で自分が作成したオブジェクトだけを削除します。

```sql
DROP TABLE V2R_ORDER_ITEMS;
DROP TABLE V2R_ORDERS;
DROP TABLE V2R_LOOKUP_ORDERS;
DROP TABLE V2R_VOLATILE_ORDERS;
```

## INSERT 結果で ROWID を受け取る条件 {#when-insert-returns-a-rowid}

`INSERT ... RETURNING ROWID` 構文は使用しません。対応する SDK は、成功した単一行の
`INSERT ... VALUES` の実行結果に ROWID も含めて返します。

| 入力方法 | generated ROWID | 説明 |
|-----------|:---------------:|------|
| 単一の直接実行の `INSERT ... VALUES` | O | 1 行が正常に作成された場合 |
| 単一行のプリペアド INSERT | O | 実行ごとに現在の結果を返す |
| `INSERT ... SELECT` | X | 複数行を作成する可能性があるため単一値を返さない |
| execute-array, batch, `executemany()` | X | 内部の最終行を代表値として公開しない |
| Append API、Append のバッチ入力 | X | 高速取り込み時には返さない |
| loader | X | ファイル取り込み経路では返さない |
| UPSERT | X | INSERT または UPDATE の結果を単一 ROWID で代表しない |
| 失敗した INSERT | X | 前回の実行の ROWID も消去 |

生成された ROWID はステートメントごとの結果です。接続全体の最新値を参照する SQL 関数は提供しません。

## 参照結果とエラーの区別 {#distinguish-query-results-from-errors}

形式が正しい ROWID が現在のテーブルになければ、エラーではなく 0 行を返します。削除済みの行や追加条件を満たさない行も同様です。一方、NULL、負数の PK、`UINT64_MAX`、数値へ変換できない値、TAG で非対応の範囲・IN・OR・ソート条件はエラーです。

## 有効期間と再試行 {#lifetime-and-retries}

ROWID を長期保存する業務キーとして使用しないでください。

| 状況 | 既存の ROWID |
|------|------------|
| 正常な再起動 | 保持された行では維持 |
| ROWID の保持に対応する製品のバックアップ/復元 | 保持された行では維持 |
| 行の DELETE | 無効 |
| transaction ROLLBACK | 該当 INSERT の ROWID は無効 |
| スナップショット復旧で破棄された行 | 無効 |
| LOG TRUNCATE | 以前の値が再利用される場合がある |
| テーブルの DROP 後の再作成 | 以前の値が別の行を指す場合がある |
| エクスポート/インポートまたは行の再挿入 | 保持しない |

INSERT が成功してもネットワーク応答が失われると、アプリケーションが ROWID を受け取れない場合があります。同じ INSERT を自動再試行すると重複行が生じる可能性があるため、業務キーや別途の冪等性ポリシーで実際の反映状態を先に確認してください。

## 関連ドキュメント {#related-documentation}

- [SDK 機能のサポート範囲](/ja/dbms/connect/sdk-support-scope/)
- [AUTO_INCREMENT](/ja/dbms/sql/syntax/auto-increment-syntax/)
- [LOG データの取り込み](/ja/dbms/tables/log/data-input-mutation/)
- [TAG データの取り込み](/ja/dbms/tables/tag/data-input-mutation/)
