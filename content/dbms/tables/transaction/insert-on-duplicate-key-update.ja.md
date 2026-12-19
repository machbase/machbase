---
type: dbms
title: TRANSACTION の重複キー更新と再送
weight: 130
toc: true
description: 主キーや UNIQUE INDEX の競合でどの行が更新されるかを特定し、同じイベントを再送したときの影響を確認します。
nextstep: tables/transaction/transaction
aliases:
  - /dbms/rdb-table-usage/insert-on-duplicate-key-update/
  - /dbms-9.0/rdb-table-usage/insert-on-duplicate-key-update/
---

{{< dbms_since "v8.7.0" >}}

機器が同じアラームパケットを 2 回送信しました。状態を `ALARM` に設定すれば 2 回目の処理後も同じ状態ですが、アラーム件数に 1 を加えると同じイベントを二重に数えます。
キーとともに**再送時に変えてよい値**を決めてください。

| 入力の状況 | 想定される動作 |
|---|---|
| 新しいキー | 行を追加 |
| 同じ主キーまたは通常の UNIQUE インデックスと競合 | 指定した規則に従って既存行を更新 |
| 処理済みのイベントを再受信 | [再送の処理](#retransmission-and-current-state-ref)でカウンターと最新時刻を別々に確認 |

各実習は必要なテーブルを個別に用意します。エラー確認用の SQL は通常の手順と分けてください。[VOLATILE の重複キー処理](/ja/dbms/tables/volatile/)とは対応構文が異なります。

## サポートする構文 {#supported-syntax}

TRANSACTION テーブルでは、`INSERT ... VALUES ...`形式の UPSERT をサポートします。

```text
INSERT INTO table_name VALUES (...)
    ON DUPLICATE KEY UPDATE;

INSERT INTO table_name VALUES (...)
    ON DUPLICATE KEY UPDATE SET column_name = expression [, ...];

INSERT INTO table_name(column_name, ...)
VALUES (...)
    ON DUPLICATE KEY UPDATE;

INSERT INTO table_name(column_name, ...)
VALUES (...)
    ON DUPLICATE KEY UPDATE SET column_name = expression [, ...];
```

競合判定キーとして認められる対象は次のとおりです。

- TRANSACTION PRIMARY KEY
- TRANSACTION UNIQUE INDEX
- TRANSACTION 複合 UNIQUE INDEX

## 基本動作 {#basic-behavior}

重複がなければ、通常の INSERT と同様に新しい行を追加します。

```sql
CREATE TRANSACTION TABLE ch8_up_device_state (
    device_id INTEGER PRIMARY KEY,
    status VARCHAR(16),
    alarm_count INTEGER,
    updated_at DATETIME
);

INSERT INTO ch8_up_device_state
VALUES (1, 'NORMAL', 0, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        status = 'NORMAL',
        updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

PRIMARY KEY が重複すると、既存行を UPDATE します。

```sql
INSERT INTO ch8_up_device_state
VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        status = 'ALARM',
        alarm_count = alarm_count + 1,
        updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');
```

`SET` 句では PRIMARY KEY を変更できません。右辺の式は競合する既存行を基準に評価します。`alarm_count = alarm_count + 1` の場合、INSERT で指定した値ではなく既存行の alarm_count に 1 を加算します。

```sql
SELECT device_id, status, alarm_count, updated_at
FROM ch8_up_device_state
WHERE device_id = 1;
```

想定する結果形式は次のとおりです。

```text
DEVICE_ID  STATUS  ALARM_COUNT  UPDATED_AT
---------  ------  -----------  -----------------------------
1          ALARM   1            2026-07-10 09:05:00 000:000:000
```

`ON DUPLICATE KEY UPDATE`の後の`SET`句は省略できます。

```sql
CREATE TRANSACTION TABLE ch8_up_asset_cache (
    asset_id INTEGER PRIMARY KEY,
    asset_name VARCHAR(80),
    location VARCHAR(80),
    keep_value INTEGER
);

INSERT INTO ch8_up_asset_cache VALUES (1, 'compressor-a', 'plant-1', 100);

INSERT INTO ch8_up_asset_cache(asset_id, asset_name, location)
VALUES (1, 'compressor-a-renamed', 'plant-2')
    ON DUPLICATE KEY UPDATE;
```

`SET` 句がない場合、INSERT 対象列のうち PRIMARY KEY 以外だけが既存行に反映されます。上の例では `asset_name` と `location` が更新され、列一覧になかった `keep_value` は元の値を維持します。

```sql
SELECT asset_id, asset_name, location, keep_value
FROM ch8_up_asset_cache
ORDER BY asset_id;
```

想定する結果形式は次のとおりです。

```text
ASSET_ID  ASSET_NAME            LOCATION  KEEP_VALUE
--------  --------------------  --------  ----------
1         compressor-a-renamed  plant-2   100
```

PRIMARY KEY 列しかないテーブルで重複行に `SET` なしの upsert を実行しても、更新対象の列がないため行は変わりません。

## UNIQUE INDEX の重複処理 {#unique-index-duplicate-handling}

PRIMARY KEY だけでなく、UNIQUE INDEX の競合でも更新処理が実行されます。

```sql
CREATE TRANSACTION TABLE ch8_up_account_profile (
    id INTEGER PRIMARY KEY,
    email VARCHAR(120),
    display_name VARCHAR(80),
    login_count INTEGER
);

CREATE UNIQUE INDEX ch8_up_uidx_account_profile_email
ON ch8_up_account_profile(email);

INSERT INTO ch8_up_account_profile
VALUES (1, 'ops@example.com', 'ops-user', 1);

INSERT INTO ch8_up_account_profile
VALUES (2, 'ops@example.com', 'ops-renamed', 1)
    ON DUPLICATE KEY UPDATE SET
        display_name = 'ops-renamed',
        login_count = login_count + 1;

SELECT id, email, display_name, login_count
FROM ch8_up_account_profile
ORDER BY id;
```

`email` の UNIQUE INDEX が重複するため、`id = 1` の行を UPDATE します。INSERT しようとした `id = 2` の行は追加されません。

複合 UNIQUE INDEX は、キーの組み合わせ全体が同じ場合に重複として処理します。

```sql
CREATE TRANSACTION TABLE ch8_up_daily_device_summary (
    id INTEGER PRIMARY KEY,
    device_id INTEGER,
    summary_day VARCHAR(10),
    event_count INTEGER,
    last_status VARCHAR(16)
);

CREATE UNIQUE INDEX ch8_up_uidx_daily_device_summary
ON ch8_up_daily_device_summary(device_id, summary_day);

INSERT INTO ch8_up_daily_device_summary
VALUES (1, 101, '2026-07-10', 3, 'NORMAL');

INSERT INTO ch8_up_daily_device_summary
VALUES (2, 101, '2026-07-10', 1, 'ALARM')
    ON DUPLICATE KEY UPDATE SET
        event_count = event_count + 1,
        last_status = 'ALARM';

INSERT INTO ch8_up_daily_device_summary
VALUES (3, 101, '2026-07-11', 1, 'NORMAL')
    ON DUPLICATE KEY UPDATE SET
        event_count = event_count + 1;
```

最初の upsert は `(device_id, summary_day) = (101, '2026-07-10')` の行を UPDATE します。2 番目は日付が異なるため新しい行を INSERT します。

UNIQUE KEY に NULL を含む行同士は重複として扱いません。次の 2 つの入力は互いを上書きせず、それぞれ新しい行になります。

```sql
INSERT INTO ch8_up_daily_device_summary VALUES (4, NULL, '2026-07-10', 1, 'NORMAL')
    ON DUPLICATE KEY UPDATE;
INSERT INTO ch8_up_daily_device_summary VALUES (5, NULL, '2026-07-10', 2, 'ALARM')
    ON DUPLICATE KEY UPDATE;
SELECT id, device_id, summary_day, event_count
  FROM ch8_up_daily_device_summary ORDER BY id;
```

結果の id は 1・3・4・5、event_count はそれぞれ 4・1・1・2 です。必須の業務キーでは、UNIQUE INDEX に加えて構成列の NOT NULL も必要です。

## 活用例 {#usage-examples}

TAG テーブルに時系列の測定値を継続的に蓄積し、TRANSACTION テーブルに機器別の最新状態だけを維持できます。

```sql
CREATE TRANSACTION TABLE ch8_up_latest_device_status (
    device_name VARCHAR(80) PRIMARY KEY,
    last_value DOUBLE,
    last_state VARCHAR(16),
    event_count LONG,
    updated_at DATETIME
);

INSERT INTO ch8_up_latest_device_status
VALUES ('compressor-a', 72.5, 'NORMAL', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        last_value = 72.5,
        last_state = 'NORMAL',
        event_count = event_count + 1,
        updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');

INSERT INTO ch8_up_latest_device_status
VALUES ('compressor-a', 91.2, 'ALARM', 1, TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'))
    ON DUPLICATE KEY UPDATE SET
        last_value = 91.2,
        last_state = 'ALARM',
        event_count = event_count + 1,
        updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');
```

このパターンは、ダッシュボードが最新状態だけを高速に検索する場合に使用できます。

外部システムが同じ業務キーでマスターデータを繰り返し送信する場合は、UNIQUE INDEX を基準に UPSERT できます。

```sql
CREATE TRANSACTION TABLE ch8_up_customer_device (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    external_device_id VARCHAR(64),
    device_name VARCHAR(80),
    owner_name VARCHAR(80),
    enabled INTEGER
);

CREATE UNIQUE INDEX ch8_up_uidx_customer_device_external_id
ON ch8_up_customer_device(external_device_id);

INSERT INTO ch8_up_customer_device(external_device_id, device_name, owner_name, enabled)
VALUES ('ERP-DEV-10001', 'compressor-a', 'line-1', 1)
    ON DUPLICATE KEY UPDATE SET
        device_name = 'compressor-a',
        owner_name = 'line-1',
        enabled = 1;

INSERT INTO ch8_up_customer_device(external_device_id, device_name, owner_name, enabled)
VALUES ('ERP-DEV-10001', 'compressor-a-renamed', 'line-2', 1)
    ON DUPLICATE KEY UPDATE SET
        device_name = 'compressor-a-renamed',
        owner_name = 'line-2',
        enabled = 1;
```

最初の INSERT は新しい行を作成し、2 番目の INSERT は `external_device_id` の UNIQUE INDEX との競合により既存行を UPDATE します。内部の `id` は維持されます。

元データの列の値をそのまま最新値のキャッシュに反映したい場合は、`SET` 句なしの upsert を使えます。

```sql
CREATE TRANSACTION TABLE ch8_up_tag_alias_cache (
    alias_name VARCHAR(80) PRIMARY KEY,
    tag_name VARCHAR(80),
    unit VARCHAR(16),
    description VARCHAR(160),
    manually_checked INTEGER
);

INSERT INTO ch8_up_tag_alias_cache
VALUES ('compressor-a-temp', 'comp_a.temp', 'celsius', 'main compressor temp', 1);

INSERT INTO ch8_up_tag_alias_cache(alias_name, tag_name, unit, description)
VALUES ('compressor-a-temp', 'comp_a.temperature', 'celsius', 'renamed tag')
    ON DUPLICATE KEY UPDATE;
```

上の文は `tag_name`、`unit`、`description` だけを更新します。列一覧にない `manually_checked` は既存の値を維持します。

集計テーブルでキーごとの発生回数を累積できます。

```sql
CREATE TRANSACTION TABLE ch8_up_alarm_counter (
    alarm_code VARCHAR(32) PRIMARY KEY,
    first_seen DATETIME,
    last_seen DATETIME,
    hit_count LONG
);

INSERT INTO ch8_up_alarm_counter
VALUES (
    'OVER_TEMP',
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    1
)
ON DUPLICATE KEY UPDATE SET
    last_seen = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    hit_count = hit_count + 1;

INSERT INTO ch8_up_alarm_counter
VALUES (
    'OVER_TEMP',
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    1
)
ON DUPLICATE KEY UPDATE SET
    last_seen = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS'),
    hit_count = hit_count + 1;
```

`hit_count = hit_count + 1`は既存行を基準に計算するため、累積カウンターに使用できます。

JSON 列も更新対象列として使用できます。

```sql
CREATE TRANSACTION TABLE ch8_up_device_json_state (
    device_id INTEGER PRIMARY KEY,
    state JSON,
    updated_at DATETIME
);

INSERT INTO ch8_up_device_json_state
VALUES (
    1,
    '{"status":"NORMAL","score":10}',
    TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS')
)
ON DUPLICATE KEY UPDATE SET
    state = '{"status":"NORMAL","score":10}',
    updated_at = TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS');

INSERT INTO ch8_up_device_json_state
VALUES (
    1,
    '{"status":"ALARM","score":90}',
    TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS')
)
ON DUPLICATE KEY UPDATE SET
    state = '{"status":"ALARM","score":90}',
    updated_at = TO_DATE('2026-07-10 09:05:00', 'YYYY-MM-DD HH24:MI:SS');

SELECT JSON_EXTRACT_STRING(state, '$.status') AS status,
       JSON_EXTRACT_INTEGER(state, '$.score') AS score
FROM ch8_up_device_json_state
WHERE device_id = 1;
```

JSON パスの UNIQUE INDEX は競合判定キーの候補から除外されます。ここで競合すると UPSERT での更新に切り替わらず、一意性制約エラーとして扱われます。

## トランザクションと権限 {#transactions-and-privileges}

TRANSACTION の UPSERT は、通常の INSERT/UPDATE と同様にトランザクション内で COMMIT または ROLLBACK されます。

```sql
CREATE TRANSACTION TABLE ch8_up_tx_device_state (
    id INTEGER PRIMARY KEY,
    status VARCHAR(16),
    count_value INTEGER
);

INSERT INTO ch8_up_tx_device_state VALUES (1, 'NORMAL', 10);

BEGIN;

INSERT INTO ch8_up_tx_device_state VALUES (2, 'NORMAL', 1)
    ON DUPLICATE KEY UPDATE SET count_value = count_value + 1;

INSERT INTO ch8_up_tx_device_state VALUES (1, 'ALARM', 1)
    ON DUPLICATE KEY UPDATE SET
        status = 'ALARM',
        count_value = count_value + 1;

ROLLBACK;

SELECT id, status, count_value
FROM ch8_up_tx_device_state
ORDER BY id;
```

上の例では、挿入処理と更新処理の両方が ROLLBACK されます。

通常の制約違反で重複更新文が失敗しても、明示的トランザクション内で先に成功した変更は残る場合があります。アプリケーションはエラーを確認して後続処理を決めるか、ROLLBACK で業務変更を取り消す必要があります。

TRANSACTION テーブルの upsert には `INSERT` と `UPDATE` の両方の権限が必要です。実行結果が挿入になっても、文には更新の経路が含まれるので両方の権限を付与してください。

次は権限の形式だけを示す例です。実際の所有者・テーブル・既存アプリケーションアカウントに合わせ、別の管理作業として適用してください。

```text
GRANT INSERT ON owner.table_name TO app_user;
GRANT UPDATE ON owner.table_name TO app_user;
```

TRANSACTION の upsert 自体には `SELECT` 権限は必要ありません。ただし、アプリケーションが結果確認のために `SELECT` を実行する場合は別途 `SELECT` 権限が必要です。

<a id="supported-types-and-constraints-ref"></a>

## サポートする型と制約 {#supported-types-and-constraints}

`SET` 句で更新できる列型は、通常の TRANSACTION の `UPDATE` で公開されている対応範囲と同じです。

| 分類 | 型 |
| --- | --- |
| 整数 | `SHORT`, `INT16`, `USHORT`, `UINT16`, `INT`, `INTEGER`, `INT32`, `UINTEGER`, `UINT32`, `LONG`, `INT64`, `ULONG`, `UINT64` |
| 浮動小数点 | `FLOAT`, `DOUBLE` |
| 固定小数点 | `DECIMAL`, `NUMERIC`, `DEC`, `FIXED`, `NUMBER` |
| 文字列/LOB | `VARCHAR`, `TEXT`, `CLOB`, `BINARY`, `BLOB` |
| その他 | `DATETIME`, `IPV4`, `IPV6`, `JSON` |

上の表は、TRANSACTION で使用するスカラー型をまとめたものです。数値 ARRAY のサポート範囲は、[データ型リファレンス](/ja/dbms/sql/types/)を参照してください。

競合判定キーとなるキー・インデックスの型は、TRANSACTION PRIMARY KEY と UNIQUE INDEX の型ポリシーに従います。この機能はキー型のサポート範囲を拡張しません。

次の構文はサポートしていません。

```text
-- 非対応の構文を示す説明用のブロックです。
-- INSERT SELECT と ON DUPLICATE KEY UPDATE の組み合わせは非対応です。
INSERT INTO ch8_up_device_state(device_id, status, alarm_count, updated_at)
SELECT device_id, status, alarm_count, updated_at
FROM staging_device_state
ON DUPLICATE KEY UPDATE SET status = 'UPDATED';

-- MySQL の VALUES(col)関数は非対応です。
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON DUPLICATE KEY UPDATE SET status = VALUES(status);

-- EXCLUDED 別名は非対応です。
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON DUPLICATE KEY UPDATE SET status = EXCLUDED.status;

-- conflict target 構文は非対応です。
INSERT INTO ch8_up_device_state VALUES (1, 'ALARM', 1, TO_DATE('2026-07-10 09:00:00', 'YYYY-MM-DD HH24:MI:SS'))
ON CONFLICT (device_id) DO UPDATE SET status = 'ALARM';
```

対象テーブルの制限は次のとおりです。

- このページでは TRANSACTION の PRIMARY KEY と UNIQUE の競合を扱います。同じ SQL 形式は [LOOKUP](/ja/dbms/tables/lookup/data-input-mutation/#upsert-lookup) と [VOLATILE](/ja/dbms/tables/volatile/data-input-mutation/#on-duplicate-key-update) の主キー競合にも使えます。ただし、両テーブルで `AUTO_INCREMENT` を指定した場合は対象外です。共通構文は [DML リファレンス](/ja/dbms/sql/syntax/dml-syntax/#on-duplicate-key-update)で確認してください。
- LOG と TAG DATA 行ではサポートしていません。TAG METADATA のタグ名競合処理は、 [DML リファレンス](/ja/dbms/sql/syntax/dml-syntax/#on-duplicate-key-update)を参照してください。
- TRANSACTION テーブルでも、PRIMARY KEY または UNIQUE INDEX がなければ使用できません。
- JSON パスの UNIQUE INDEX は競合判定キーに使用しません。

## 競合とエラー処理 {#conflicts-and-error-handling}

複数の UNIQUE INDEX が同じ既存行を指す場合、その行を一度だけ UPDATE します。一方、異なる既存行と競合すると、更新すべき行を決定できず文が失敗します。

次の例では 2 つの業務キーがそれぞれ別の行と競合します。

```sql
CREATE TRANSACTION TABLE ch8_up_user_contact (
    id INTEGER PRIMARY KEY,
    email VARCHAR(120),
    phone VARCHAR(40),
    note VARCHAR(80)
);

CREATE UNIQUE INDEX ch8_up_uidx_user_contact_email ON ch8_up_user_contact(email);
CREATE UNIQUE INDEX ch8_up_uidx_user_contact_phone ON ch8_up_user_contact(phone);

INSERT INTO ch8_up_user_contact VALUES (1, 'a@example.com', '010-0000-0001', 'user-a');
INSERT INTO ch8_up_user_contact VALUES (2, 'b@example.com', '010-0000-0002', 'user-b');

```

次の INSERT だけを意図的に失敗させる任意の実習です。

```sql
-- email は id=1、phone は id=2 と競合します。
-- 異なる行と競合するため、どちらの行も更新せずに失敗します。
INSERT INTO ch8_up_user_contact VALUES (3, 'a@example.com', '010-0000-0002', 'ambiguous')
ON DUPLICATE KEY UPDATE SET note = 'updated';
```

この文は `ERR-01418` で拒否されます。最後のクエリで ID 1 と 2 のユーザー名がそれぞれ `user-a`、`user-b` のままかを確認してください。

`SET` の結果がほかの UNIQUE 制約または `NOT NULL` 制約に違反した場合も文が失敗し、既存行は保持されます。

<a id="retransmission-and-current-state-ref"></a>

## 再送と最新状態 {#retransmission-and-current-state}

カウンター増加の UPSERT は自動的な重複排除ではありません。同じイベントを再実行すると、既存のカウンターが再び増加します。COMMIT 応答を失った場合は、業務キー・イベント処理記録で先に結果を確認してください。

また、「最新状態」は、入力順序とイベント発生順序が一致する場合にのみ単純な上書きで維持できます。遅れて到着した過去のイベントが最新値を上書きしないよう、元の時刻の比較と収集ポリシーを別途定めてください。
複数テーブルをまとめて変更する処理では、[障害時のトランザクションのコミット範囲](/ja/dbms/tables/transaction/transaction/)も確認する必要があります。

## 運用上の推奨事項 {#operational-recommendations}

- 業務キーが明確なら、PRIMARY KEY または UNIQUE INDEX を先に定義します。
- カウンターの累積には、`SET count_col = count_col + 1`形式を使用します。
- ソース行の値をそのまま反映するには `SET` なしの upsert を使えます。列一覧で省略した列の値は保持されます。
- 複数の UNIQUE INDEX を持つテーブルでは、異なる既存行と同時に競合する可能性がある入力をあらかじめ整理してください。
- MySQL 互換の SQL を移植するときは、`VALUES(col)`、`EXCLUDED`、`ON CONFLICT` を Machbase が対応する構文に置き換えます。
- JSON パスの UNIQUE INDEX を UPSERT キーにする設計は避けます。必要なら別の通常列にキー値を保存して UNIQUE INDEX を作成します。

<a id="verify-results-and-clean-up-ref"></a>

## 結果確認とクリーンアップ {#verify-results-and-clean-up}

通常の実習を終えたら、代表値と件数を再確認します。次の想定値は、意図的なエラー以外の正常な SQL をそれぞれ一度実行した場合です。

```sql
SELECT id, email, display_name, login_count
  FROM ch8_up_account_profile ORDER BY id;
SELECT device_name, last_state, event_count
  FROM ch8_up_latest_device_status;
SELECT external_device_id, device_name, owner_name
  FROM ch8_up_customer_device;
SELECT alias_name, tag_name, manually_checked FROM ch8_up_tag_alias_cache;
SELECT alarm_code, hit_count FROM ch8_up_alarm_counter;
SELECT id, status, count_value FROM ch8_up_tx_device_state ORDER BY id;
SELECT id, note FROM ch8_up_user_contact ORDER BY id;
```

| サンプル | 確認する結果 |
|---|---|
| account_profile | id=1 を保持、display_name=ops-renamed、login_count=2 |
| latest_device_status | ALARM, event_count=2 |
| customer_device | 外部キーに対応する 1 行、名前 compressor-a-renamed、所有者 line-2 |
| tag_alias_cache | tag_name=comp_a.temperature、manually_checked=1 を保持 |
| alarm_counter | OVER_TEMP の hit_count=2 |
| tx_device_state | ROLLBACK 後は既存の id=1、NORMAL、count_value=10 だけが存在 |
| user_contact | id=1・2 の user-a・user-b をそのまま保持 |

```sql
DROP TABLE ch8_up_user_contact;
DROP TABLE ch8_up_tx_device_state;
DROP TABLE ch8_up_device_json_state;
DROP TABLE ch8_up_alarm_counter;
DROP TABLE ch8_up_tag_alias_cache;
DROP TABLE ch8_up_customer_device;
DROP TABLE ch8_up_latest_device_status;
DROP TABLE ch8_up_daily_device_summary;
DROP TABLE ch8_up_account_profile;
DROP TABLE ch8_up_asset_cache;
DROP TABLE ch8_up_device_state;
```

DROP はこのページの実習オブジェクトだけを対象にします。キーが複雑な場合ほど、新しい入力値と競合する既存行を並べて比較してください。更新しようとした行が明確になれば、エラーの原因も特定しやすくなります。
