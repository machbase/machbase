---
type: dbms
title: LOOKUP の SEQUENCE と NEXTVAL による採番
weight: 110
toc: true
description: 1 と 2 を発行してから 100 を直接入力し、次の値が 101 になる仕組みと採番・主キーの役割の違いを確認します。
nextstep: tables/lookup/json-column-query
aliases:
  - /dbms/lookup-table-usage/sequence-column/
  - /dbms-9.0/lookup-table-usage/sequence-column/
---

{{< dbms_since "v8.5.0" >}}

アラーム番号 1 と 2 を発行した後、ほかのシステムの 100 番を登録しました。次の `NEXTVAL(seq)` は **101** です。途中に欠番があっても、アラームが欠落したとは判断できません。

{{< dbms-path "実習で使うアラーム番号" "NEXTVAL → 1" "NEXTVAL → 2" "直接入力 → 100" "NEXTVAL → 101" >}}

入力式で番号を明示的に要求する場合は `SEQUENCE`、主キーを省略して自動発行する場合は [AUTO_INCREMENT](/ja/dbms/tables/lookup/create-alter-drop/#create-lookup-auto-increment) を確認してください。

<a id="design-column-lookup-sequence"></a>

## LOOKUP の SEQUENCE 列の定義 {#define-a-lookup-sequence-column}

SEQUENCE 列は、`NEXTVAL`で入力番号を生成するために使用します。LOOKUP テーブルは[PRIMARY KEY が必須](/ja/dbms/tables/lookup/primary-key-policy/)のため、SEQUENCE 列自体を PRIMARY KEY にするか、他の列を PRIMARY KEY にするかも決めます。
この番号を、イベント発生時刻の順序と同じものとして解釈しないでください。

## SEQUENCE 列が必要な理由 {#why-use-a-sequence-column}

同時刻に発生したアラームや管理履歴を、別々の行として識別する場合に使用できます。LOOKUP は全行をメモリに保持するため、この例は小規模な管理履歴を対象とします。
長期間蓄積する大量イベントには、LOG テーブルを検討してください。

## SEQUENCE 列の宣言 {#declaring-a-sequence-column}

SEQUENCE は`LONG`または`INT64`型の列に指定できます。PROPERTY 句の`SEQUENCE`パラメーターで開始値を設定します。この属性は LOOKUP テーブルだけで使用できます。

```sql
CREATE LOOKUP TABLE ch9_sequence (
    seq       LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    sensor_id VARCHAR(40),
    alarm_type VARCHAR(20),
    occurred_at DATETIME,
    message   VARCHAR(200)
);
```

- `SEQUENCE=1` では seq 列が 1 から自動的に増加します。
- 開始値は 1 以上 4,294,967,295 未満の整数だけを指定できます。
- 上の例のように SEQUENCE 列を PRIMARY KEY にすると、番号の一意性も保証されます。

## NEXTVAL() で SEQUENCE 値を入力する {#insert-sequence-values-with-nextval}

サーバーは SEQUENCE 列ごとに次に使用する番号をカウンターで保持し、`NEXTVAL()`はその値を取得して挿入します。毎回テーブルの最大値を再計算することはありません。

```sql
-- NEXTVAL()で自動増分値を入力
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'TEMP-01', 'HIGH', NOW, '温度超過');

INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'PRESS-02', 'LOW', NOW, '圧力低下');

-- 検索
SELECT * FROM ch9_sequence ORDER BY seq;
-- seq=1、seq=2 の順にソート
```

## 通常の列と同様に値を直接指定する {#supply-values-directly-as-for-a-regular-column}

SEQUENCE 列に値を直接入力することもできます。入力値が現在のカウンターより大きければ、カウンターは `入力値 + 1` に進みます。小さい値を入力してもカウンターは戻りません。

```sql
-- 値を直接指定（NEXTVAL は任意）
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (100, 'FLOW-03', 'NORMAL', NOW, '正常復帰');

-- 次の NEXTVAL() で 101 が返ります
INSERT INTO ch9_sequence (seq, sensor_id, alarm_type, occurred_at, message)
VALUES (NEXTVAL(seq), 'TEMP-01', 'NORMAL', NOW, '温度正常');
-- seq = 101
```

## 活用パターン {#usage-patterns}

```sql
-- 最新アラーム N 件を検索
SELECT * FROM ch9_sequence ORDER BY seq DESC LIMIT 10;

-- 特定の seq 以降のアラームを検索
SELECT * FROM ch9_sequence WHERE seq > 500 ORDER BY seq;

-- アラーム確認処理（PK による UPDATE）
UPDATE ch9_sequence SET alarm_type = 'ACKNOWLEDGED'
WHERE seq = 101;
```

この例の番号は 1、2、100、101 です。降順では 101 が先頭に表示され、`seq > 500` に一致する行はありません。101 番だけが確認済みになります。

実習テーブルは、次のように削除します。

```sql
DROP TABLE ch9_sequence;
```

## 注意事項 {#considerations}

- SEQUENCE 列は`LONG`、`INT64`型をサポートします。
- 開始値は正数（`SEQUENCE=1`以上）のみ許可され、4,294,967,295 未満である必要があります。
- カウンターはサーバーに保存され、増加方向だけに進みます。最大の seq 行を DELETE しても番号は再使用されないため、欠番が生じる場合があります。
- SEQUENCE 列を PRIMARY KEY にしない場合、`NEXTVAL()`を使わずに重複値を直接入力できます。番号の一意性が必要なら、この列を PRIMARY KEY に指定してください。

## NEXTVAL の意味 {#meaning-of-nextval}

{{< dbms_since "v9.0.0" >}}

LOOKUP の AUTO_INCREMENT は次の番号を表示します。照会だけでは予約されません。SEQUENCE の IS_AUTO_INCREMENT は 0 です。
VOLATILE は再起動で初期化され、TRANSACTION の NEXTVAL は挿入後も 0 の場合があります。

[列属性](/ja/dbms/reference/system-catalog/meta/#keys90)
