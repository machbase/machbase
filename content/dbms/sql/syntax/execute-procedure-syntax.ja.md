---
type: dbms
title: EXEC による入力・インデックス・ロールアップの制御
weight: 240
toc: true
description: バッファーのフラッシュ、インデックスの待機、過去の集計の再計算について、使うコマンドと確認箇所を区別します。
aliases:
  - /dbms/reference/sql/syntax/execute-procedure-syntax/
  - /dbms-9.0/reference/sql/syntax/execute-procedure-syntax/
---

{{< dbms_since >}}

収集直後に期待した結果が見えない場合は、どの処理が完了を待っているかを確認します。入力、インデックスの構築、ロールアップの完了時刻は異なる場合があります。

| 確認する作業 | コマンド | 完了後の照合 |
|---|---|---|
| 入力バッファーをストレージへ反映 | [TABLE_FLUSH](#table-flush) | 対象テーブルの行数と直近の入力 |
| インデックスの構築を待つ | [INDEX_FLUSH](#index-flush) | 同じインデックス条件での検索結果 |
| LOOKUP の更新と TAG メタデータの復旧 | [TABLE_REFRESH](#table-refresh) | 代表キーの値と行数 |
| ロールアップが最新の入力に追いつくまで待つ | [ROLLUP_FORCE](#rollup-force) | [SHOW ROLLUPGAP](#show-rollupgap)の段階ごとの差 |
| 過去の誤った測定値を補正 | [ROLLUP_REBUILD](#rollup-rebuild) | 補正区間の元データと保存済みの集計 |

## 共通の EXEC 形式 {#common-exec-form}

{{< sql_syntax name="execute" >}}

```text
execute_procedure_stmt ::=
    'EXEC' procedure_name [ '(' argument_list ')' ]
```

プロシージャごとに許容する引数の数が異なります。引数がなければ括弧も省略します。名前がない場合、引数の数や型が違う場合、対象オブジェクトが存在しない場合はエラーになります。

<a id="table-flush"></a>

## TABLE_FLUSH {#table_flush}

```text
EXEC TABLE_FLUSH(table_name);
```

| 項目 | 仕様 |
|---|---|
| 引数 | テーブル名 1 つ |
| Edition | Standard, Cluster |
| 動作 | 保留中の保存・入力バッファーをフラッシュ |
| 戻り値 | 結果セットは返さず、成功またはエラーのみ |
| エラー | 対象テーブルなし、アクセス不可、バッファーの反映失敗 |

バッファーを明示的にフラッシュする必要があるときに使います。トランザクションの確定には `COMMIT` を使い、他のセッションからの可視性は別途確認します。行ごとに実行すると保存処理が繰り返されます。

<a id="index-flush"></a>

## INDEX_FLUSH {#index_flush}

```text
EXEC INDEX_FLUSH(table_name);
EXEC INDEX_FLUSH(table_name, index_name);
```

テーブル名だけを指定すると全インデックスの構築完了を待ちます。インデックス名を追加するとそのインデックスだけを待ち、他のテーブルのインデックスを指定するとエラーになります。結果セットは返しません。TRANSACTION の検索インデックスには[ALTER INDEX ... WAIT](/ja/dbms/sql/syntax/index-syntax/#create-an-index-and-check-completion)を使います。

<a id="table-refresh"></a>

## TABLE_REFRESH {#table_refresh}

```text
EXEC TABLE_REFRESH(table_name);
```

| 項目 | 仕様 |
|---|---|
| 引数 | LOOKUP テーブル名 1 つ。Standard の TAG 復旧時にはエラーに示されたメタテーブル名 |
| Edition | Standard, Cluster |
| 動作 | ディスク上の LOOKUP の内容をメモリテーブルに反映し直す |
| 名前の範囲 | 現在のデータベースのテーブル。`所有者.テーブル` も使用可能 |
| 権限 | テーブル所有者または権限を付与された管理ユーザー |
| 書き込み制限 | READ ONLY のデータベースでは実行不可 |
| 戻り値 | 結果セットは返さず、成功またはエラーのみ |
| エラー | 非対応のテーブル、対象なし、書き込み制限 |

実行前に進行中の LOOKUP の変更と検索への影響を確認し、完了後に行数と代表的なキーを再度検索します。

### 再読み込み失敗後のテーブル復旧 {#refresh-recovery}

Standard では LOOKUP の列追加、TAG メタデータ変更、再読み込みの失敗後にアクセスが止まる場合があります。既に変更が反映されていることがあるため、DDL を繰り返す前にエラーを確認します。

| 診断 | 対処 |
|---|---|
| `ERR-02317` + `run EXEC TABLE_REFRESH(...)` | メモリ不足やタイムアウトの原因を解消し、表示された名前で実行 |
| `ERR-02031` | 競合する処理の終了後に再試行 |
| TAG スキーマ復旧時の `ERR-02366` | 索引復旧のため再起動し、保存行と索引検索の結果を照合 |

`SENSOR` のメッセージに `_SENSOR_META` と表示された場合に限り次を実行します。

```sql
EXEC TABLE_REFRESH(_SENSOR_META);
```

成功すると TAG とメタテーブルの両方が利用可能になります。`DESC` と代表キーの検索で確認します。再読み込みに失敗すると制限は残ります。

<a id="freeze-tag-index"></a>

## FREEZE_TAG_INDEX と UNFREEZE_TAG_INDEX {#freeze-tag-index-and-unfreeze-tag-index}

```text
EXEC FREEZE_TAG_INDEX(tag_table_name);
EXEC UNFREEZE_TAG_INDEX(tag_table_name);
```

TAG インデックスのメンテナンス処理を一時停止し、再び許可します。各プロシージャは TAG テーブル名を 1 つだけ受け取り、結果セットを返さずに成功またはエラーを通知します。通常の入力には不要です。メンテナンス中にエラーが発生したら `UNFREEZE_TAG_INDEX` を実行し、停止が解除されたことを確認してください。

<a id="rollup-start-stop"></a>

## ROLLUP_START と ROLLUP_STOP {#rollup-start-and-rollup-stop}

```text
EXEC ROLLUP_START;
EXEC ROLLUP_START(rollup_name);

EXEC ROLLUP_STOP;
EXEC ROLLUP_STOP(rollup_name);
```

次の 4 つの例のうち 1 つだけを使います。名前を指定するとその ROLLUP だけを、省略すると現在のユーザーの範囲の ROLLUP を制御します。SYS が名前を省略すると他のユーザーの作業にも影響する場合があるので、特定の作業だけを制御する場合は実際の名前を指定します。

存在しない ROLLUP、開始済みの対象への START、停止済みの対象への STOP はエラーです。
`V$ROLLUP.RUN_STATE` で変更結果を確認します。

<a id="rollup-force"></a>

## ROLLUP_FORCE {#rollup_force}

```text
EXEC ROLLUP_FORCE;
EXEC ROLLUP_FORCE(rollup_name);
```

引数なしの形式では、現在のユーザーの範囲にある既定の SEC→MIN→HOUR 階層を処理します。名前を指定すると、その ROLLUP が元データの現在の `END_RID` まで処理するのを待ちます。停止中の ROLLUP は先に起動して状態を確認します。

完了後は `V$ROLLUP` と `SHOW ROLLUPGAP` で、関連するすべてのソース段階の gap を確認します。

<a id="rollup-rebuild"></a>

## ROLLUP_REBUILD {#rollup_rebuild}

元の TAG テーブル、タグ名、開始時刻、終了時刻を受け取る Standard 専用のプロシージャです。[ROLLUP_REBUILD の範囲例](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)で開始と終了が別の分に属する場合に両方の区間が再計算される理由を確認してください。

## SHOW ROLLUPGAP {#show-rollupgap}

```sql
SHOW ROLLUPGAP;
```

`SHOW ROLLUPGAP` は**machsql 専用のコマンド**です。JDBC、ODBC や各 SDK の通常の SQL 実行 API に同じ文字列を送らないでください。

Standard では元テーブルと ROLLUP テーブル、それぞれの END_RID、`GAP`、状態、起動時刻が表示されます。Cluster では `HOSTNAME` が加わり、ノードごとの状態を確認できます。`GAP = SRC_END_RID - ROLLUP_END_RID` です。階層全体が追いついたと判断する前に、元テーブルから ROLLUP への各行の差がすべて 0 かを確認してください。例えば秒→分が 0 でも分→時が 12 なら、時間集計に未反映の入力が残っています。`GAP` が 0 でも、集計済みの過去データの補正まで反映されたとは限りません。

## 関連文書 {#related-documentation}

- [ROLLUP の運用と状態](/ja/dbms/tables/rollup/ingestion-control-rollup/)
- [V$ROLLUP リファレンス](/ja/dbms/reference/system-catalog/vrollup/)
- [machsql コマンド](/ja/dbms/reference/command-line-tools/machsql/)
