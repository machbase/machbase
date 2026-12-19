---
type: dbms
title: LOOKUP で条件に合う複数の行を変更する
weight: 130
toc: true
description: ソウルで準備済みの設備 2 台を稼働状態にし、廃止した 1 台を削除します。UPDATE と DELETE で WHERE を省略したときの違いも確認します。
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/predicate-update-delete/
  - /dbms/lookup-table-usage/privilege-predicate-performance/
  - /dbms-9.0/lookup-table-usage/predicate-update-delete/
  - /dbms-9.0/lookup-table-usage/privilege-predicate-performance/
---

{{< dbms_since "v8.7.0" >}}

ソウルで稼働準備が整った設備をまとめて有効にします。4 台のうち地域と状態が両方一致する 2 台だけが変わります。廃止した設備 1 台は別の条件で削除します。

| 設備 | 地域 | 状態 | 操作後 |
|---|---|---|---|
| EQ-01 | ソウル | `READY` | `ACTIVE`、スコア 20 |
| EQ-02 | ソウル | `READY` | `ACTIVE`、スコア 30 |
| EQ-03 | ソウル | `RETIRED` | 更新対象外、後で削除 |
| EQ-04 | 釜山 | `READY` | 釜山なので変更なし |

{{< callout type="warning" >}}
LOOKUP の `UPDATE` には `WHERE` が必要です。`DELETE` で省略すると**全行が削除されます**。同じ条件で先に件数と設備一覧を確認してください。
{{< /callout >}}

```sql
CREATE LOOKUP TABLE ch9_predicate (
    equip_id VARCHAR(32) PRIMARY KEY,
    site     VARCHAR(16),
    status   VARCHAR(16),
    score    INTEGER
);

INSERT INTO ch9_predicate VALUES ('EQ-01', 'SEOUL', 'READY',   10);
INSERT INTO ch9_predicate VALUES ('EQ-02', 'SEOUL', 'READY',   20);
INSERT INTO ch9_predicate VALUES ('EQ-03', 'SEOUL', 'RETIRED', 30);
INSERT INTO ch9_predicate VALUES ('EQ-04', 'BUSAN', 'READY',   40);
```

<a id="condition-lookup-update"></a>

## UPDATE {#update}

条件に一致するすべての行を更新します。 `SET`式は現在の行値を参照できますが、主キー列自体は変更できません。

LOOKUP の UPDATE には `WHERE` 条件が必要です。全行を更新する場合でも、対応する条件式を明示します。DELETE は `WHERE` がなくても全行を削除できます。

```sql
-- 変更前に影響範囲を数えます。
SELECT COUNT(*) FROM ch9_predicate
 WHERE site = 'SEOUL' AND status = 'READY';

UPDATE ch9_predicate
   SET status = 'ACTIVE', score = score + 10
 WHERE site = 'SEOUL' AND status = 'READY';

SELECT equip_id, site, status, score FROM ch9_predicate ORDER BY equip_id;
```

COUNT は 2 で、EQ-01 と EQ-02 だけが`ACTIVE`に変わり、score は 20・30 になります。同じ SEOUL でも status が異なる EQ-03、同じ READY でも site が異なる EQ-04 は変わりません。

<a id="condition-lookup-delete"></a>

## DELETE {#delete}

条件に一致するすべての行を削除します。 `WHERE`を省略すると、テーブルの全行が削除されます。

```sql
SELECT COUNT(*) FROM ch9_predicate WHERE status = 'RETIRED';

DELETE FROM ch9_predicate WHERE status = 'RETIRED';

SELECT equip_id, status FROM ch9_predicate ORDER BY equip_id;
```

COUNT は 1 です。EQ-03 が削除されて 3 行が残ります。

<a id="design-condition-lookup-update-delete"></a>

## 条件の設計指針 {#predicate-design-guidelines}

1. 単一行の変更には主キー条件を使用します。
2. 一括変更前に、同じ条件の`SELECT COUNT(*)`で影響範囲を確認します。
3. 頻繁にフィルタリングする JSON 値は、一般列に分離してインデックスを適用する方法を検討します。
4. 主キーを変更する場合は、既存行を削除して新しいキーで挿入します。

サポートされる演算子と JSON 条件の正確な範囲は、SQL リファレンスで確認してください。

- [LOOKUP predicate UPDATE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)
- [LOOKUP predicate DELETE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)

## 権限とパフォーマンス {#permissions-and-performance}

UPDATE と DELETE には対象テーブルの `UPDATE`、`DELETE` 権限がそれぞれ必要です。アプリケーションが変更前後の値を直接照会する場合だけ `SELECT` も付与します。
対象と権限名は[権限管理](/ja/dbms/operations/security/privileges/)で確認してください。

主キーの等価条件では 1 行を直接検索し、一般的な条件式では一致する行をすべて集めます。1 行ずつの変更を繰り返す場合はプリペアドステートメントとバインド変数を使います。
大量の変更では、検証環境で同じ条件による行数と実行時間を測定してください。

```sql
DROP TABLE ch9_predicate;
```
