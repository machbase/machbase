---
type: dbms
title: "スキーマ変更前の確認と再試行"
weight: 70
toc: true
description: "エッジの収集アプリが書き込むテーブルで列を追加・削除する際の確認事項、ロック、失敗後の再開手順を説明します。"
aliases:
  - /dbms/operations-configuration-recovery/checklist-schema-alter/
  - /dbms-9.0/operations-configuration-recovery/checklist-schema-alter/
---

{{< dbms_since >}}

まず、同じテーブルを読み取るダッシュボードと書き込む収集アプリへの影響を確認します。例の `target_table`、`sensor_log`、`sensor_tag` はそれぞれ異なる対象です。以下は**作業別のチェックリスト**です。空のデータベースで全コマンドを順に実行しないでください。既存の対象がなければ、ここで変更するものはありません。

| 例で使う名前 | 実際の環境で最初に確認する条件 |
|---|---|
| `target_table`, `'TARGET_TABLE'` | 同じテーブルを指します。SQL のテーブル名とカタログ検索の名前条件を両方置き換えます。 |
| `sensor_log` | 変更する LOG テーブルが存在し、所有者と DB が正しいことを確認します。 |
| `new_col`, `old_col` | 追加する名前は未使用で、削除する列名は現在のスキーマにあることを確認します。二つは独立した作業です。 |
| `sensor_id`, `idx_new`, `idx_old` | 対象列が存在することを確認します。作成するインデックスと削除する既存インデックスの名前、対象をそれぞれ確認します。 |
| `sensor_tag`, `new_policy` | 既存の保持ジョブがあるテーブルと新しいポリシーの実際の名前を使います。 |

`DESC` と `SHOW INDEX` は `machsql` で実行します。SDK からは[テーブルとインデックスのメタデータ](/ja/dbms/reference/system-catalog/)を照会してください。

{{< dbms-path "変更手順" "スキーマとデータを保全" "依存関係を確認" "変更とエラーの確認" "アプリと DB を照合" >}}

## DDL と先行コミット {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

対象の DDL を実行する前に保留中の変更を `COMMIT` または `ROLLBACK` で処理します。セーブポイント、開いているカーソル、APPEND の状態を確認します。権限不足やオブジェクトの重複で DDL が失敗しても、その前の変更が確定済みの場合があります。再試行前に行とスキーマの両方を確認してください。

{{< dbms-lab "txn" "DDL 前後の書き込みと ROLLBACK の結果を比較" >}}

`INSERT A` の次に `CREATE TABLE` を選ぶと A が確定します。最後に `ROLLBACK` を選び、取り消される行と残るオブジェクトを確認します。

例えばテーブルの入れ替えで DROP、CREATE、INSERT を実行し、CREATE で失敗すると、先の DROP はすでに反映されている場合があります。復旧用のコピーを確保し、[コミットの結果](/ja/dbms/tables/transaction/transaction/#ddl90)と現在の定義を照合して未実施の手順だけを再開します。

## 変更前の確認 {#pre-change-checks}

### 1. テーブルタイプを確認 {#1-check-the-table-type}

```sql
SELECT NAME AS TABLE_NAME, TYPE AS TABLE_TYPE
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

結果が空なら、現在のデータベースとテーブル名を確認・修正してから再度照会してください。変更前後の `COUNT(*)` で `ERR-02025` が返る場合、対象が見つかっていません。データが 0 行のテーブルなら、エラーは出ず `0` を含む 1 行が返ります。

同名のテーブルが複数ある場合は、現在のデータベースと所有者を確かめて対象を決めます。ALTER TABLE の対応範囲はテーブルの種類で異なります。事前に[テーブル別の対応範囲](/ja/dbms/reference/support-scope-constraints/table-types-type/)を確認してください。

### 2. 現在のスキーマを確認 {#2-inspect-the-current-schema}

```sql
-- 列情報を確認
DESC target_table;

-- インデックスを確認
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

### 3. データ量を確認 {#3-check-data-volume}

```sql
SELECT COUNT(*) FROM target_table;
```

大規模テーブルのスキーマ変更には時間がかかる場合があります。テスト環境で所要時間とロックの影響を測定し、サービスのメンテナンス時間に実行してください。

### 4. Retention Policy の実行を確認 {#4-check-retention-policy-activity}

```sql
SELECT * FROM V$RETENTION_JOB WHERE TABLE_NAME = 'TARGET_TABLE';
```

保持ジョブの実行中は終了を待ってから変更します。上のクエリでポリシー名を確認したら、[保持期間と次回実行時刻](/ja/dbms/operations/admin/policy-data-retention/#execution-status-check-state-retention)も記録します。

### 5. DDL 競合ポリシーを設定 {#5-configure-the-ddl-conflict-policy}

Standard Edition は異なるオブジェクトの DDL を同時実行できます。同じオブジェクトや直接関連するオブジェクトの DDL は競合するため、運用デプロイセッションで許容する待機時間を先に設定します。

```sql
-- 競合する DDL ロックを最大10秒待機
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;

-- セッション別の設定値を確認
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

| 同時実行対象 | 判定 |
|----------------|------|
| 名前の異なる独立したテーブル | 並列実行可能 |
| 同一オブジェクトまたは同一名 | 競合 |
| テーブル変更・削除 DDL とそのテーブルのインデックス DDL | 競合 |
| ビュー DDL と元テーブルの変更・削除 DDL | 競合 |
| TAG テーブル変更・削除 DDL と関連 Rollup・Retention DDL | 競合 |

Cluster Edition には `DDL_LOCK_TIMEOUT` がなく、従来の DDL 直列化ポリシーを使います。詳細は [DDL の同時実行とロック](/ja/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)を参照してください。

---

## 列追加チェックリスト {#checklist-for-adding-columns}

- [ ] 追加する列の型は対象テーブルタイプでサポートされるか。
- [ ] 既存の行で新しい列に何が表示されるかを確認しましたか。DEFAULT を指定した列と省略した列を区別します。
- [ ] 位置順の入力、`SELECT *` を使うアプリ、ファイル形式を確認しましたか。
- [ ] 列名の重複を確認したか。

```sql
ALTER TABLE sensor_log ADD COLUMN (new_col DOUBLE);
```

この例のように NULL を許可し、既定値を省略した LOG の列では、既存行に NULL が表示されます。既定値を指定した場合の動作は型と値によって異なります。[LOG の列追加](/ja/dbms/tables/log/create-alter-drop/#add-columns-and-defaults-ref)と [TRANSACTION の既定値](/ja/dbms/tables/transaction/create-alter-drop/)を比較してください。

---

## 列削除チェックリスト {#checklist-for-dropping-columns}

- [ ] 列がインデックスに含まれるか。含まれる場合は先にインデックスを削除する。
- [ ] アプリケーションのクエリが列を参照していないか。
- [ ] 削除する列の値を別途保管し、元に戻す手段を用意しましたか。列を作り直しても元の値は戻りません。

```sql
ALTER TABLE sensor_log DROP COLUMN (old_col);
```

---

## インデックス変更チェックリスト {#checklist-for-index-changes}

- [ ] インデックスの作成・削除はクエリ性能に直接影響する。
- [ ] 作成時は既存データも索引化するため、大規模テーブルでは時間がかかる。
- [ ] 未使用インデックスは INSERT 性能を下げるため、削除を検討する。
- [ ] `IF NOT EXISTS` を使う場合、同名の既存インデックス定義を別途確認する。

```sql
-- 再デプロイで条件付き作成
CREATE INDEX IF NOT EXISTS idx_new ON sensor_log (sensor_id);

-- 同名のインデックスがある場合は、対象テーブルと列を確認
SHOW INDEX idx_new;
```

既存インデックスの削除は別の作業です。上で `idx_new` を作成しても `idx_old` が存在するとは限りません。`SHOW INDEXES;` で削除対象の名前と列を確認し、ダッシュボードやバッチ処理に影響がない場合だけ進めます。`ERR-02059` が出たら、すでに削除されていないか確認してください。

```sql
-- 不要なインデックスを削除
DROP INDEX idx_old;
```

`IF NOT EXISTS` は、同じデータベース・所有者のインデックス名だけを確認します。既存のテーブル、列、インデックスタイプ、設定がデプロイの意図と一致するかは、 [INDEX 構文](/ja/dbms/sql/syntax/index-syntax/#create-index-if-not-exists)に従って別途検証します。

---

## Retention Policy 変更チェックリスト {#checklist-for-retention-policy-changes}

- [ ] 既存ポリシーを解除する前に、新しいポリシー `new_policy` を準備し、既存のポリシー名を記録しましたか。
- [ ] 保持期間を短縮して次回の削除対象が増えても問題ありませんか。
- [ ] 新しいポリシーの適用に失敗した場合、元のポリシーを再び適用できますか。

既存のポリシーと新しいポリシーを照合します。以下の名前は大文字・小文字も含めて実際の名前に合わせます。

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'NEW_POLICY';
```

最初の結果が空なら解除するポリシーがないため `DROP RETENTION` を省略します。二つ目の結果が空なら**既存のポリシーを解除せず**、先に[新しいポリシーの準備](/ja/dbms/operations/admin/policy-data-retention/#create-retention-policy)を済ませてください。

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

ポリシーが未適用の状態であることを確認してから新しいポリシーを適用します。

```sql
ALTER TABLE sensor_tag ADD RETENTION new_policy;
```

`V$RETENTION_JOB` を再度照会し、対象テーブルに `NEW_POLICY` が適用されたことを確認します。`ERR-02703` は解除するジョブがテーブルにないことを、`ERR-02701` は指定したポリシーが存在しないことを示します。適用に失敗した場合は保持ジョブのない状態を放置せず、旧ポリシーを再適用するか判断します。

---

## DDL 競合の処理 {#handle-ddl-conflicts}

既定の `DDL_LOCK_TIMEOUT=0` では、競合時に `ERR-02031: Resource busy (<object>)` が即座に返ります。

1. `ERR-02031` だけを、回数と待機間隔を制限して再試行します。
2. 再試行前に対象と依存オブジェクトの現在状態を再取得します。
3. 待機後、先行 DDL の結果により `already exists` または `table not found` が返る場合があります。
4. 構文・権限エラー、`already exists`、`table not found` に同じ SQL を繰り返し実行しないでください。
5. `machsql` 自動化では終了コードだけでなく出力内の `ERR-` も確認します。

DDL の待ち時間が終了した場合や操作がキャンセルされた場合は、先行の操作が反映されたかを確認してから再実行できます。

---

## 変更後の検証 {#post-change-validation}

```sql
-- スキーマ変更を確認
DESC target_table;

-- データ整合性を確認
SELECT COUNT(*) FROM target_table;

-- インデックス状態を確認
SELECT i.NAME AS INDEX_NAME, i.TYPE AS INDEX_TYPE
  FROM M$SYS_INDEXES i
  JOIN M$SYS_TABLES t
    ON i.DATABASE_ID = t.DATABASE_ID
   AND i.TABLE_ID = t.ID
 WHERE t.NAME = 'TARGET_TABLE';
```

変更前の検索結果と列順、インデックス名、定義を照合します。入力が続いていた場合は、その間の追加・削除を件数差に反映します。アプリから既存行と変更後の新規行を 1 行ずつ読み、新しい列の既定値と対応を確認します。失敗した場合は従来のユーザーの読み書きを復旧してから次に進みます。

[データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/) · [運用ガイド](/ja/dbms/operations/admin/)
