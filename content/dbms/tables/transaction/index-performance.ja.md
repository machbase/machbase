---
type: dbms
title: TRANSACTION の一意性制約と検索インデックス
weight: 60
toc: true
description: メールアドレスの重複、複数の NULL、インデックス削除を試し、複合インデックスと JSON パスインデックスを比較します。
nextstep: tables/transaction/insert-on-duplicate-key-update
aliases:
  - /dbms/rdb-table-usage/index-performance/
  - /dbms-9.0/rdb-table-usage/index-performance/
---

{{< dbms_since "v8.7.0" >}}

ユーザーのメールアドレスに設定した `UNIQUE INDEX` を削除すると、重複を防ぐ制約もなくなります。クエリであまり使わなくても、業務上必要な重複防止のためのインデックスかどうかを先に確認してください。

- [重複と NULL の検査](#unique-index-rdb)で、重複入力に失敗した後も既存の 4 行が維持されることを確認します。
- [複合インデックス](#ordinary-and-composite-indexes-ref-2)は一緒に指定することが多い状態と時間範囲に合わせます。
- [JSON パスインデックス](#index-strategy-rdb-json-path)は条件で実際に使うパスで比較します。

<a id="index-tuning-rdb"></a>
<a id="index-strategy-rdb-primary-key-unique-normal"></a>

<a id="index-types-ref"></a>

## インデックスの種類 {#index-types}

| 種類 | 用途 | 複数列 | NULL |
|---|---|---|---|
| PRIMARY KEY | 行の識別、テーブルごとに 1 つ | 最大 16 列 | 不可 |
| UNIQUE INDEX | 業務キーの一意性 | 対応 | NULL を含むキー同士は重複ではない |
| 一般インデックス | 条件検索のアクセス経路 | 対応 | 一意性検査なし |

TRANSACTION のインデックスは BTREE と表示されます。列の PRIMARY KEY、または作成後の CREATE PRIMARY KEY INDEX を使用できます。
LOG の LSM・KEYWORD インデックス構文を、TRANSACTION にそのまま適用しないでください。

<a id="unique-index-rdb"></a>

<a id="unique-index-and-null-ref"></a>

## UNIQUE INDEX と NULL {#unique-index-and-null}

```sql
CREATE TRANSACTION TABLE ch8_index_account (
    id      LONG PRIMARY KEY,
    email   VARCHAR(120),
    tenant  INTEGER NOT NULL,
    login   VARCHAR(64)
);
INSERT INTO ch8_index_account VALUES (1, 'a@example.com', 1, 'alpha');
INSERT INTO ch8_index_account VALUES (2, 'b@example.com', 1, 'beta');
INSERT INTO ch8_index_account VALUES (3, NULL, 2, NULL);
INSERT INTO ch8_index_account VALUES (4, NULL, 2, NULL);

CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
CREATE UNIQUE INDEX ch8_index_login ON ch8_index_account(tenant, login);

SELECT id FROM ch8_index_account WHERE email IS NULL ORDER BY id;
```

machsql では次のコマンドでインデックスの名前と対象列を確認します。SDK ではこのコマンドを省略してください。

```text
SHOW INDEX ch8_index_email;
```

行 3 と 4 は両方存在し、インデックスも作成されます。値が必須の業務キーでは、UNIQUE に加えて各列の NOT NULL も必要です。CREATE TABLE 内に UNIQUE を付けず、別の CREATE UNIQUE INDEX を使用してください。

次の 2 文はそれぞれ一意性の違反を確認する任意の実習です。

```sql
-- email が重複するため失敗
INSERT INTO ch8_index_account VALUES (5, 'a@example.com', 1, 'gamma');
UPDATE ch8_index_account SET email = 'a@example.com' WHERE id = 2;
```

失敗後も 4 行が残り、2 番の `b@example.com` もそのままのはずです。通常の UNIQUE 違反は現在 ERR-01418 で報告されます。
エラー文だけでどの業務キーが重複したかを断定せず、インデックスと入力値を一緒に確認してください。

<a id="drop-a-unique-index-ref"></a>

## UNIQUE INDEX の削除 {#drop-a-unique-index}

```sql
DROP INDEX ch8_index_email;
INSERT INTO ch8_index_account VALUES (5, 'a@example.com', 1, 'gamma');
SELECT id, email FROM ch8_index_account WHERE email = 'a@example.com' ORDER BY id;
```

これで行 1 と 5 が両方保存されます。重複がある状態でインデックスを再作成すると失敗します。

```sql
-- 既存データに重複があるため失敗します。
CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
```

実習で追加した行 5 を削除してから、再作成します。

```sql
DELETE FROM ch8_index_account WHERE id = 5;
CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
SELECT COUNT(*) AS remaining_rows FROM ch8_index_account;
```

件数は 4 です。運用ではインデックスを削除する前に、性能用か一意性保証用かを確認する必要があります。

<a id="ordinary-and-composite-indexes-ref"></a>

<a id="ordinary-and-composite-indexes-ref-2"></a>

## 一般・複合インデックス {#ordinary-and-composite-indexes}

```sql
CREATE TRANSACTION TABLE ch8_index_event (
    id      LONG PRIMARY KEY,
    status  VARCHAR(16),
    created DATETIME,
    state   JSON
);
INSERT INTO ch8_index_event VALUES (
    1, 'OPEN', TO_DATE('2026-01-01', 'YYYY-MM-DD'), '{"status":"ALARM","code":500}');
INSERT INTO ch8_index_event VALUES (
    2, 'CLOSED', TO_DATE('2026-01-02', 'YYYY-MM-DD'), '{"status":"NORMAL","code":200}');
INSERT INTO ch8_index_event VALUES (
    3, 'OPEN', TO_DATE('2026-01-03', 'YYYY-MM-DD'), '{"code":500}');

EXPLAIN SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD');

CREATE INDEX ch8_index_status_time ON ch8_index_event(status, created);

EXPLAIN SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD');

SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
 ORDER BY id;
```

作成前後で結果の意味は同じである必要があります。最後のクエリは 1 番と 3 番を返します。先頭列を条件に合わせますが、複合条件が必ずそのインデックスを使うとは限りません。
EXPLAIN で Machbase の実行計画と対応する条件の形を確認します。このサンプルでは結果行とアクセス経路を比較してください。

<a id="index-strategy-rdb-json-path"></a>

<a id="json-path-indexes-ref"></a>

## JSON パスインデックス {#json-path-indexes}

```sql
CREATE INDEX ch8_index_json_status ON ch8_index_event(state->'$.status');
CREATE INDEX ch8_index_json_code ON ch8_index_event(state->'$.code');

EXPLAIN SELECT id FROM ch8_index_event WHERE state->'$.status' = 'ALARM';
SELECT id FROM ch8_index_event WHERE state->'$.status' = 'ALARM' ORDER BY id;
SELECT id FROM ch8_index_event WHERE state->'$.code' = '500' ORDER BY id;
```

状態検索は行 1、code 検索は行 1 と 3 を返します。インデックスを作成しても、すべての JSON 関数式がこの経路を使用するわけではありません。
矢印パスと数値抽出関数は、結果型と比較の意味を区別してください。複雑な条件を頻繁に繰り返す場合は、通常の列に分離する設計も比較できます。

JSON パスの UNIQUE INDEX を作成できる場合でも、TRANSACTION UPSERT の競合選択キーには使用しません。 [UPSERT の制約](/ja/dbms/tables/transaction/insert-on-duplicate-key-update/)を確認してください。

<a id="read-and-write-costs-ref"></a>

<a id="read-and-write-costs-ref-2"></a>

## 読み取り・書き込みコスト {#read-and-write-costs}

インデックス作成前後では、同じデータ量・条件値・同時入力レートを使用してください。クエリ時間だけでなく、INSERT・UPDATE・DELETE のスループットとインデックス容量も比較します。
LIMIT は結果量を減らしますが、返す行を固定するには ORDER BY が必要です。

```sql
DROP TABLE ch8_index_event;
DROP TABLE ch8_index_account;
```

性能のために UNIQUE INDEX を一般インデックスに変更すると、一意性の保証は失われます。チューニング前後で結果と制約が同じであることを、先に確認してください。
