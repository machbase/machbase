---
type: dbms-v2
toc: true
title: INSERT で 1 行ずつ確認する
weight: 10
description: テーブルの列順が変わっても入力の意味が保たれるように、格納先の列名を明示します。
---

{{< dbms_since >}}

## 最初の入力 {#first-insert}

[最初のセンサー実習](/ja/dbms-v2/getting-started/first-sensor/)で作成した `V2_TEMPS` に 1 行追加します。既存の 3 件と時刻は重なりません。この文は一度だけ実行します。

```sql
INSERT INTO V2_TEMPS (name, time, value)
VALUES ('motor-A', TO_DATE('2026-01-01 10:00:30'), 36);
```

## 挿入の成功と照会結果を区別する {#check-the-insert-and-the-query-separately}

INSERT の結果が 1 行なら再入力しないでください。TAG のデータが反映されるタイミングによっては、直後に次の狭い時間条件で検索すると一時的に 0 行になることがあります。WHERE 条件を変えず、SELECT だけを再実行します。

この実習では、次のコマンドでバッファーを書き出してから測定値を確認します。本番で入力のたびに呼び出す必要はありません。

```sql
EXEC TABLE_FLUSH(V2_TEMPS);
```

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:30')
  AND time <  TO_DATE('2026-01-01 10:00:31');
```

反映されると 10:00:30 の値 36 が 1 件表示されます。表示されない場合は接続先 DB、タグ名、セッションのタイムゾーンを照合し、[読み取り経路と可視性](/ja/dbms-v2/architecture/visibility/)を確認してください。複数回入力した場合は、まず[重複の扱い](/ja/dbms-v2/ingestion/quality/)を確認します。

## どの列を明示的に入力するか {#which-columns-should-i-supply}

- タグ名が機器内でしか一意でないことがあります。別の工場にも同じ番号の機器がある場合は、命名規則に工場 ID を含めます。
- 機器の時刻について、入力プログラムが使うタイムゾーンも管理します。
- DEFAULT のある列を省略した場合と SQL NULL を明示した場合では動作が異なります。
- 繰り返し実行するときは、文字列連結を避けてパラメーターをバインドします。

[INSERT の構文](/ja/dbms-v2/sql/syntax/dml-syntax/#insert-into) · [名前付きパラメーター](/ja/dbms-v2/sql/syntax/named-bind-parameter-syntax/) · [後片付け](/assets/dbms-v2/start/finish-sensor.sql)
