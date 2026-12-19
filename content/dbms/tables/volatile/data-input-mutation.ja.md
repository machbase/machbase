---
type: dbms
title: VOLATILE の重複キー更新と行削除
weight: 40
toc: true
description: 新しい状態の登録と既存行の更新を行い、SET の有無による違いと主キーを条件にした UPDATE・DELETE を比較します。
nextstep: tables/volatile/query-analysis
aliases:
  - /dbms/volatile-table-usage/data-input-mutation/
  - /dbms/volatile-table-usage/on-duplicate-key-update/
  - /dbms-9.0/volatile-table-usage/data-input-mutation/
  - /dbms-9.0/volatile-table-usage/on-duplicate-key-update/
---

{{< dbms_since >}}

機器 1 の方向を `west` から `south` に変え、参照回数だけを別に更新します。同じキーを再入力するときに `SET` を省略すると、行全体が入力値で置き換わります。
[自動採番を指定した VOLATILE](/ja/dbms/tables/volatile/create-alter-drop/) ではこの重複キー構文は使えません。

| 操作 | 使用する方法 |
|---|---|
| 新しい機器を登録し、既存の機器も変更 | [ON DUPLICATE KEY UPDATE](#on-duplicate-key-update) |
| 既存機器の回数を 1 に設定 | [キーを指定した UPDATE](#volatile-primary-key-update) |
| 使用を終えた機器を 1 台だけ削除 | [キーを指定した DELETE](#original-85-deleting-data) |

<a id="original-85-insert-update"></a>
<a id="on-duplicate-key-update"></a>

## データ入力と更新 {#insert-and-update-data}

次の例は、最後のクリーンアップ文まで順に実行できます。最新状態のように同じキーの値を継続的に更新する場合は、`PRIMARY KEY`を定義し、`ON DUPLICATE KEY UPDATE`を使用します。

```sql
CREATE VOLATILE TABLE ch10_mutation (
    id         INTEGER PRIMARY KEY,
    direction  VARCHAR(10),
    refcnt     INTEGER
);

INSERT INTO ch10_mutation VALUES (1, 'west', 0);
INSERT INTO ch10_mutation VALUES (2, 'east', 0);

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE;

INSERT INTO ch10_mutation VALUES (1, 'south', 0)
ON DUPLICATE KEY UPDATE SET refcnt = 1;

SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | 最初に登録した方向と回数 | `SET` なしで更新 | `SET refcnt = 1` で更新 |
|---|---|---|---|
| 1 | west, 0 | south, 0 | south, 1 |
| 2 | east, 0 | east, 0 | east, 0 |

重複キーがなければ新しい行を挿入します。重複キーがある場合、`SET`句のない構文は入力値で行全体を更新し、 `SET`句のある構文は指定した列だけを更新します。`PRIMARY KEY`自体は更新対象に指定できません。

大量収集時の初期化、値のバインド、エラー処理は [SDK ごとの例](/ja/dbms/connect/)を確認してください。

<a id="volatile-primary-key-update"></a>

## 条件付き更新 {#conditional-updates}

既存行の一部の列だけを変えるには `UPDATE` を使います。`INSERT ... ON DUPLICATE KEY UPDATE` は該当行がなければ挿入し、あれば更新します。`UPDATE` は対象行がすでにあるときだけ値を変更します。

VOLATILE テーブルの `UPDATE` には `WHERE` が必要で、削除と同様に条件は `PRIMARY KEY = 値` の形だけに対応します。
ほかの列の条件や複合条件は使えません。`WHERE` を省略した全行更新にも対応していません。

### 既存値に加算しようとした場合 {#trying-to-increment-an-existing-value}

次はエラーを確認する任意の実習です。Machbase 9.0 でこの VOLATILE テーブルの `UPDATE` で `refcnt = refcnt + 1` を実行すると `ERR-02055` が発生し、2 番の回数は 0 のままです。
正常に値を設定するにはこの文を省略し、以下のように新しい値を直接指定してください。

```sql
UPDATE ch10_mutation SET refcnt = refcnt + 1 WHERE id = 2;
```

### 変更後の値を直接指定する {#assign-the-new-value-directly}

```sql
UPDATE ch10_mutation SET refcnt = 1 WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
```

| ID | 方向 | 参照回数 |
|---|---|---:|
| 1 | south | 1 |
| 2 | east | 1 |

2 番の回数を 1 に設定する例です。同じ文をもう一度実行しても 2 には増えません。複数の接続から同時に値を加算する必要があれば、[TRANSACTION テーブルの条件付き変更](/ja/dbms/tables/transaction/data-input-mutation/)と[ロック待ち](/ja/dbms/tables/transaction/locking-conflict-timeout/)を検討してください。

`SET`句に`PRIMARY KEY`列は指定できません。キーを変更する場合は、既存行を削除して新しいキーで再入力します。

<a id="original-85-deleting-data"></a>

## データの削除 {#delete-data}

条件付き削除は `PRIMARY KEY = 値` の形だけに対応します。ほかの列の条件や複合条件は使えません。

```sql
DELETE FROM ch10_mutation WHERE id = 2;
SELECT * FROM ch10_mutation ORDER BY id;
DROP TABLE ch10_mutation;
```

最後のクエリでは `1, south, 1` だけが残ります。続く `DROP` で実習用テーブルを削除します。

テーブル定義を残して全行を消すには `DELETE FROM テーブル名` のように WHERE を省略します。スキーマも初期化するには DROP してから再作成します。
サーバーを再起動するとデータだけが消え、テーブル定義は残るため、既存の定義に再ロードするスクリプトを別に管理します。
