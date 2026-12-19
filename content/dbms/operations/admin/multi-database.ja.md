---
type: dbms
title: "論理データベースの使い分けと接続先の確認"
weight: 30
toc: true
description: "工場ごとに同名のテーブルを使う場合は、接続中のデータベースと所有者を確認します。論理データベース間ではインスタンスのリソースを共有します。"
aliases:
  - /dbms/operations-configuration-recovery/multi-database/
  - /dbms-9.0/operations-configuration-recovery/multi-database/
---

{{< dbms_since "v8.7.0" >}}

工場 A と工場 B の両方で `sensor_event` を使用できます。データベース名でデータを分離し、両工場の記録を同時に照会するときは対象オブジェクトを明示します。

| 名前 | 解釈 |
|---|---|
| `sensor_event` | 現在の DB と現在のユーザー |
| `SYS.sensor_event` | 現在の DB で SYS が所有するテーブル |
| `manual_multidb_a.SYS.sensor_event` | 指定した DB で SYS が所有するテーブル |

## 適用範囲 {#scope}

- 複数データベースは Standard Edition の機能です。
- 論理データベースは、独立したサーバープロセスやリソース割り当て枠を作りません。
- オブジェクト名は `object`、`owner.object`、`database.owner.object` の最大 3 部分で構成されます。
- 別データベースを指定する場合、所有者を省略しないでください。
- マウントされたデータベースは、アクティブなデータベースとは別の、読み取り専用バックアップ参照経路です。

## 導入前の決定事項 {#decisions-before-adoption}

1. データベースごとの所有者とアプリケーションユーザーを決めます。
2. `CONNECT` とオブジェクト単位の最小権限を定義します。
3. 接続プールでの貸し出し時と返却時に、現在の DB がどう初期化されるかを確認します。
4. バックアップ単位、復旧順序、マウント名の規則を決めます。
5. データベース別の使用量と障害を区別する監視基準を用意します。

## 簡単な検証 {#quick-verification}

Standard の専用実習環境で SYS として開始します。`manual_multidb_a` と `manual_multidb_b` が存在しないことを確認します。`IF NOT EXISTS` は同名の既存 DB をそのまま使うので、すでに存在する場合は例の二つの名前を一括して変更してください。テーブル作成や入力に失敗したら中断し、最後の削除手順には進まないでください。

```sql
CREATE DATABASE IF NOT EXISTS manual_multidb_a;
CREATE DATABASE IF NOT EXISTS manual_multidb_b;
```

二つの作成文が成功したら、**同じ SQL 接続**で A に切り替えて現在の名前を確認します。文ごとに接続を開き直すと直前の `USE` の設定が引き継がれません。

```sql
USE manual_multidb_a;
SELECT CURRENT_DATABASE();
```

`MANUAL_MULTIDB_A` であることを確認して最初のテーブルを作成します。

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-a');
```

次に B に切り替えます。結果がまだ A なら次の `CREATE` は実行しないでください。

```sql
USE manual_multidb_b;
SELECT CURRENT_DATABASE();
```

`MANUAL_MULTIDB_B` を確認してから B のテーブルに入力します。別々の DB にあるため同じテーブル名を使用できます。

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-b');
```

`データベース.所有者.テーブル` 形式で両方を照会します。`SYS` が作成したテーブルを想定しています。

```sql
SELECT message FROM manual_multidb_a.SYS.sensor_event;
SELECT message FROM manual_multidb_b.SYS.sensor_event;
```

最後の `USE` で B に切り替えた後も、最初の結果は `from-a`、次は `from-b` です。`ERR-02024` が出たら接続先がまだ A か、以前の実習用オブジェクトが残っていないかを確認します。`ERR-02839` が出たら DB 名と作成結果を確認してください。エラーを無視して次の `INSERT` を実行すると、別の DB に書き込むおそれがあります。

既定の DB に戻り、**この実習で新しく作成した二つの DB だけ**を削除します。`CASCADE FORCE` は対象のオブジェクトとアクティブな接続に影響するため、共有環境では実行しないでください。

```sql
USE MACHBASEDB;
SELECT CURRENT_DATABASE();
```

現在の DB が `MACHBASEDB` で、二つの実習用 DB を使用するほかの接続がないことを確認してから実行します。

```sql
DROP DATABASE manual_multidb_a CASCADE FORCE;
DROP DATABASE manual_multidb_b CASCADE FORCE;
```

`USE database_name` は現在の接続のデータベースを変更します。トランザクション、開いたカーソル、プリペアドステートメント（*prepared statement*）、Appender がある状態では切り替えないでください。別のデータベースのオブジェクトは `database.owner.object` で指定します。

## 権限の境界 {#privilege-boundaries}

ユーザーには、対象データベースの `CONNECT` と、実際のオブジェクト操作に必要な権限の両方が必要です。データベースの作成・削除・権限管理 SQL は[アカウントと権限](/ja/dbms/operations/security/privileges/) を参照してください。運用アカウントへ管理者権限を一括付与しないでください。

## アプリケーションの接続 {#application-connections}

<a id="94-python"></a>
<a id="95-nodejs"></a>
<a id="97-net"></a>

初期データベースのオプション名と接続プールの初期化動作は SDK ごとに異なります。各 SDK の接続文書でサポートを確認し、接続を借りた直後に次の値を検証します。

```sql
SELECT CURRENT_DATABASE();
```

別の DB 名が返った場合は、その接続での読み書きを保留します。アプリが指定した初期 DB と、以前の要求で実行した `USE` の影響を調べ、同じ接続で再確認します。

言語別設定は[開発とアプリケーション連携](/ja/dbms/connect/)、サーバー・SDK の互換性は[サーバーと SDK の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) を参照してください。

## バックアップと復旧 {#backup-and-recovery}

バックアップ前に対象のアクティブな DB と復旧順序を記録します。複数のアクティブな DB を含むインスタンス全体のイメージを一つの論理 DB として復元・マウントすることはできません。マウントした DB は読み取り専用で `USE` による切り替えはできません。現在の DB から `マウント別名.所有者.テーブル` で照会します。[バックアップの種類別の利用方法](/ja/dbms/reference/support-scope-constraints/backup-mount/#image-type)と[マウントの検索例](/ja/dbms/operations/admin/backup-restore-mount/#query-database-mount)をあわせて確認してください。

## 運用チェックリスト {#operations-checklist}

- 接続直後と接続プールの再利用直後に `CURRENT_DATABASE()` が期待値を返すか。
- SQL と監視が、異なるデータベースの同名オブジェクトを混同していないか。
- ユーザーには対象データベースとオブジェクトの必要最小限の権限だけを付与したか。
- バックアップ・復旧訓練で全対象データベースを確認したか。
- データベース削除前に、開いた接続、オブジェクト、バックアップの保持条件を確認したか。

正確な `CREATE/DROP/USE DATABASE` 構文は [DATABASE 構文](/ja/dbms/sql/syntax/database-syntax/)を参照してください。
