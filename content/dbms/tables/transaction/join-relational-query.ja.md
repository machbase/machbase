---
type: dbms
title: TRANSACTION と商品・決済・センサーの結合
weight: 110
toc: true
description: 該当商品がない注文、決済履歴、アラーム前後の測定値を結合し、結果の行数が変わる理由を確認します。
nextstep: tables/transaction/index-performance
aliases:
  - /dbms/rdb-table-usage/join-relational-query/
  - /dbms-9.0/rdb-table-usage/join-relational-query/
---

{{< dbms_since "v8.7.0" >}}

注文は 2 件ありますが、商品一覧には商品 42 だけがあり、99 はありません。2 番目の注文も一覧に残すには注文を左側に置いて `LEFT JOIN` を使います。

| 確認したいこと | 件数が増減する理由 |
|---|---|
| 未登録の商品を含む注文も表示するか | [商品との結合](#join-design-rdb)では `INNER JOIN` が 2 番目の注文を除外 |
| 1 件の注文に複数回の決済があったか | [決済との結合](#joins-between-transaction-tables-ref)で注文ごとの決済件数分だけ繰り返す場合がある |
| アラーム時刻に近い測定だけを確認するか | [時刻の近い行との結合](#transaction-sensor-window)で前後 5 秒の条件は該当する全測定に一致 |

<a id="join-design-rdb"></a>

<a id="transactionlookup-joins-ref"></a>

## TRANSACTION–LOOKUP 結合 {#transactionlookup-joins}

```sql
CREATE TRANSACTION TABLE ch8_join_order (
    order_id LONG PRIMARY KEY,
    item_id  LONG,
    qty      INTEGER
);
CREATE LOOKUP TABLE ch8_join_product (id LONG PRIMARY KEY, name VARCHAR(64));
CREATE TRANSACTION TABLE ch8_join_payment (order_id LONG PRIMARY KEY, status VARCHAR(16));

INSERT INTO ch8_join_order VALUES (1, 42, 2);
INSERT INTO ch8_join_order VALUES (2, 99, 1);
INSERT INTO ch8_join_product VALUES (42, 'Pump');
INSERT INTO ch8_join_payment VALUES (1, 'PAID');

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o LEFT JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;
```

INNER JOIN は注文 1 だけ、LEFT JOIN は注文 1・2 を返します。注文 2 の製品名は NULL です。製品 99 が存在しなくても、注文の入力自体は外部キーで拒否されないため、必要な参照検証は別途設計する必要があります。

LEFT JOIN 後に右側テーブルの条件を WHERE に指定しないよう注意してください。例えば`WHERE p.name = 'Pump'`を追加すると、NULL 行が除外されます。
結合先を探す条件なのか、最終結果をフィルタリングする条件なのかを区別してください。

<a id="joins-between-transaction-tables-ref"></a>

## TRANSACTION 間の結合 {#joins-between-transaction-tables}

```sql
SELECT o.order_id, o.qty, p.status
  FROM ch8_join_order o
  JOIN ch8_join_payment p ON o.order_id = p.order_id
 ORDER BY o.order_id;
```

(1, 2, PAID) の 1 行が返ります。実際の決済履歴が注文ごとに複数行あれば、この結果も複数行になります。結合後に注文金額を合計するときは、二重計上を防ぐため関係と集計単位を確認してください。

<a id="join-with-tag-by-time-proximity-ref"></a>

<a id="transaction-sensor-window"></a>

## 時刻の近い TAG 行との結合 {#join-with-tag-by-time-proximity}

次は、アラームの前後 5 秒以内にあるすべての測定値を結合する例です。

```sql
CREATE TRANSACTION TABLE ch8_join_alarm (
    alarm_id LONG PRIMARY KEY,
    sensor   VARCHAR(32),
    occurred DATETIME
);
CREATE TAG TABLE ch8_join_sensor (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch8_join_alarm VALUES (
    1, 'TEMP-01', TO_DATE('2026-01-01 10:00:05', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:10', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:11', 'YYYY-MM-DD HH24:MI:SS'), 30);
EXEC TABLE_FLUSH(ch8_join_sensor);
```

3 件を入力して実習用のバッファ処理を行います。次のクエリは別に実行してください。入力直後に 0 行なら同じデータを再入力せず、[照会のタイミング](/ja/dbms/architecture/visibility/)を確認してから下の `SELECT` だけを再実行します。

```sql
SELECT a.alarm_id, s.time, s.value
  FROM ch8_join_alarm a JOIN ch8_join_sensor s ON a.sensor = s.name
 WHERE s.time >= a.occurred - 5s
   AND s.time <= a.occurred + 5s
 ORDER BY a.alarm_id, s.time;
```

| 入力した測定時刻 | 10 時 00 分 05 秒のアラームとの差 | 計測値 | 結果 |
|---|---:|---:|---|
| 10:00:00 | 5 秒前 | 10 | 下限を含む |
| 10:00:10 | 5 秒後 | 20 | 上限を含む |
| 10:00:11 | 6 秒後 | 30 | 範囲外 |

アラーム 1 に 2 行が結び付きます。直前の観測 1 件だけが必要なら [ASOF JOIN](/ja/dbms/cookbook/before-stop/)、前後で最も近い 1 件を選ぶには [NEAREST JOIN](/ja/dbms/cookbook/nearest/) の選択基準と同順位の扱いを確認してください。

<a id="join-design-criteria-ref"></a>

## 結合の設計基準 {#join-design-criteria}

結合キーの型と値の形式を合わせ、時間範囲を制限してから実行計画を確認します。必要な列だけを返し、結合キーへの不用意な関数・型変換の追加でアクセス経路が変わらないか比較してください。
結合順序やアルゴリズムが他の RDBMS と同じだと考えないでください。

混合結合が許可されても、他のテーブルタイプが TRANSACTION と同じトランザクションスナップショットを共有するわけではありません。また、現在の LOOKUP の説明を付加しても、過去の時点の説明までは再現しません。

```sql
DROP TABLE ch8_join_sensor;
DROP TABLE ch8_join_alarm;
DROP TABLE ch8_join_payment;
DROP TABLE ch8_join_product;
DROP TABLE ch8_join_order;
```

結果件数が合わなければ、まず結合前の件数とキーごとに対応する相手側の行数を比較してください。これでクエリのどこを修正すべきかを判断しやすくなります。
