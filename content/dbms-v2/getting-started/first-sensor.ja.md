---
type: dbms-v2
toc: true
title: 最初のセンサー記録を保存する
weight: 31
description: 1 台のモーターで 10 秒間隔に測定した温度を 3 件保存します。次の実習で 2 台目を追加します。
nextstep: getting-started/first-query
---

{{< dbms_since >}}

タグ名には測定対象を、時刻には**機器が測定した時刻**を記録します。複数のモーターから届く温度の構造が同じなら、名前で区別して 1 つの TAG テーブルで管理できます。

{{< v2-path "実習の流れ" "モーター A" "10 秒間隔で 3 件" "V2_TEMPS" "時刻順に照会" >}}

## 1. 空の実習用 DB にテーブルを作成する {#1-create-a-table-in-an-empty-practice-database}

[10 分で始めるクイックスタート](/ja/dbms-v2/getting-started/quick-start/)と同じ方法で接続します。`V2_TEMPS` がすでにある場合は再利用せず、別の実習用 DB か未使用のテーブル名を選んでください。名前を変えたら、**最初のセンサー SQL、モーター B の入力、Python プログラム、後片付け用 SQL** の `V2_TEMPS` をすべて同じ名前に置き換えます。接続情報は自動で引き継がれないので、3 段階とも同じサーバー、DB、アカウントを使います。

[最初のセンサー SQL](/assets/dbms-v2/start/first-sensor.sql)を一度実行するか、以下の文を順番に実行します。

```sql
CREATE TAG TABLE V2_TEMPS (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
```

| 列 | 入力例 | 理由 |
|---|---|---|
| name | motor-A | 同じモーターには毎回同じタグ名を使います。 |
| time | 2026-01-01 10:00:00 | `BASETIME` に指定した列に記録する測定時刻です。 |
| value | 31 | 測定値の単位はすべて °C です。 |

## 2. 温度を 3 件挿入する {#2-insert-three-temperatures}

```sql
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:00'), 31);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:10'), 35);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:20'), 34);
EXEC TABLE_FLUSH(V2_TEMPS);
```

この実習では `TABLE_FLUSH` を呼び出してバッファーのデータを書き出します。挿入のたびに呼ぶ必要はありません。リアルタイム収集では[データが参照可能になる時点](/ja/dbms-v2/architecture/visibility/)も確認してください。

## 3. タグ名で結果を確認する {#3-check-the-results-by-tag-name}

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
ORDER BY time;
```

| 名前 | 時刻 | 温度（°C） |
|---|---|---:|
| motor-A | 10:00:00 | 31 |
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |

同じ名前が 3 回現れるのは、各行が異なる時刻の測定を表すためです。テーブルを残したまま [2 台のモーターの変化量](/ja/dbms-v2/getting-started/first-query/)に進んでください。

## ここで終了する場合のみ削除する {#clean-up-only-if-you-stop-here}

次のコマンドはテーブルとデータを削除します。この実習で自分が作成したテーブルか確認してください。

```sql
DROP TABLE V2_TEMPS;
```
