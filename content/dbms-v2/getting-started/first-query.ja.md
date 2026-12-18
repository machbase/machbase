---
type: dbms-v2
toc: true
title: 2 台のモーターの最新温度と変化量
weight: 32
description: 現在の温度が高いモーターと、温度の上昇幅が大きいモーターが同じかを調べます。
nextstep: getting-started/first-python
---

{{< dbms_since "v9.0.0" >}}

**9.0 Standard** の[最初のセンサー実習](/ja/dbms-v2/getting-started/first-sensor/)の続きです。`V2_TEMPS` に motor-A が 3 件あることを確認します。[モーター B の追加と照会の SQL](/assets/dbms-v2/start/first-query.sql)と以下の手順は同じ内容です。どちらか一方だけを実行してください。

入力済みかどうか分からない場合は、まずモーター別の件数を確認します。

```sql
SELECT name, COUNT(*) AS n FROM V2_TEMPS GROUP BY name ORDER BY name;
```

- A だけが 3 件なら手順 1 から始めます。
- A が 3 件、B が 2 件なら、入力を省略して[手順 2 の照会](#latest)から実行します。
- それ以外の場合は追加入力を止め、接続先 DB、テーブル名、保存済みの測定時刻を確認してください。

## 1. 測定間隔が異なるモーター B を追加する {#1-add-motor-b-with-a-different-sampling-interval}

```sql
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:00'), 22);
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:15'), 28);
EXEC TABLE_FLUSH(V2_TEMPS);
```

## 2. 名前ごとに最後の測定を選ぶ {#latest}

```sql
SELECT name, time, value
FROM V2_TEMPS
LATEST ON time PARTITION BY name
ORDER BY name;
```

| 名前 | 最終測定時刻 | 温度 |
|---|---|---:|
| motor-A | 10:00:20 | 34 |
| motor-B | 10:00:15 | 28 |

2 行の時刻は異なります。テーブル全体で最も新しい時刻だけに絞ると motor-B が抜けます。

## 3. 同じモーターの直前の値と比較する {#3-compare-each-reading-with-the-previous-one-for-the-same-motor}

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (
           PARTITION BY name ORDER BY time
       ) AS delta
FROM V2_TEMPS
ORDER BY name, time;
```

| 名前 | 時刻 | 温度 | 直前からの変化量 |
|---|---|---:|---:|
| motor-A | 10:00:00 | 31 | NULL |
| motor-A | 10:00:10 | 35 | +4 |
| motor-A | 10:00:20 | 34 | −1 |
| motor-B | 10:00:00 | 22 | NULL |
| motor-B | 10:00:15 | 28 | +6 |

**最新温度が高いのは A ですが、最後の 2 件で上昇幅が大きいのは B です。** 測定間隔が異なるので、単位時間あたりの変化率を求めるには各変化量をそれぞれの時間差で割ります。最初の測定の NULL は比較対象がないことを示します。0 に置き換えると、変化がない場合と区別できません。

- [Python での集計](/ja/dbms-v2/getting-started/first-python/)に進む場合はテーブルを残します。
- ここで終了する場合は[後片付け用 SQL](/assets/dbms-v2/start/finish-sensor.sql)で自分が作成したテーブルだけを削除します。
- 同じ時刻の観測が複数ある場合は[同順位の扱い](/ja/dbms-v2/troubleshooting/tie-conflict/)を確認してください。
