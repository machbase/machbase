---
type: dbms
title: "データの保持期間と自動削除のスケジュール"
weight: 60
toc: true
description: "削除の基準となる時刻を決め、初回実行、遅延、再起動の後にいつ削除が実行されるかを確認します。"
aliases:
  - /neo/sql/storage-size/
  - /dbms/operations-configuration-recovery/policy-data-retention/
  - /dbms-9.0/operations-configuration-recovery/policy-data-retention/
---

{{< dbms_since >}}

保持ポリシーは、TAG、KV、LOG テーブルで基準時刻より古いデータを定期的に削除します。`DURATION` は保持期間、`INTERVAL` は削除ジョブの実行間隔です。DBMS 9.0 ではテーブルへの適用時に `START AT` で初回実行の基準時刻も指定できます。TRANSACTION、VOLATILE、LOOKUP テーブルには適用できません。

{{< dbms-path "保持ポリシーの運用手順" "ポリシー作成" "テーブルに適用" "状態確認" "適用解除" "ポリシー削除" >}}

例えばセンサー A と B の履歴を直近 30 日分残しつつ削除負荷を分散するには、一つのポリシーを作成し、A は 02 時、B は 03 時に開始します。既存テーブルに適用すると実際にデータが削除されるため、以下は専用の実習環境だけで実行してください。

| 作業 | 確認する結果 |
|---|---|
| [ポリシーの作成](#create-retention-policy) | `M$RETENTION` で保持期間と実行間隔を確認 |
| [開始時刻の指定](#retention-start-at) | `V$RETENTION_JOB` で対象ごとの開始時刻を照合 |
| [再起動後の確認](#retention-restart) | 過ぎた回と次回予定時刻、実際のデータの期間を照合 |
| [自動削除の停止](#detach-retention-policy) | 対象テーブルに関連するジョブがなくなったことを確認 |

## Retention Policy {#retention-policy}

運用ポリシーを作成する前に、法令上の保存義務、復旧要件、時間あたりの流入量、削除負荷を確認します。`INTERVAL` は固定比率で決めず、運用環境で測った削除時間より十分に長く取ってください。

`M$RETENTION` にはポリシー定義、`V$RETENTION_JOB` には対象テーブルごとの実行ジョブが表示されます。最初の文でポリシー、二つ目の文で実行予定を確認します。
{{< dbms_since "v9.0.0" >}} `START_TIME` と `NEXT_RUN_TIME` は 9.0 で追加された列です。
以前のバージョンではこの 2 列を除いて照会します。

```sql
SELECT * FROM M$RETENTION;
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB;
```

<a id="create-retention-policy"></a>
<a id="retention-policy-create-retention-policy"></a>

### データ保持ポリシーを作成する {#create-a-retention-policy}

```text
CREATE RETENTION policy_name
    DURATION duration_value {MONTH|DAY|HOUR|MIN|SEC}
    INTERVAL interval_value {DAY|HOUR|MIN|SEC};
```

`DURATION` には月から秒、`INTERVAL` には日から秒までの単位を使用できます。`MONTH` は一律 30 日です。暦月単位の保存義務がある場合は、日数の異なる月の境界で必要な保持期間を下回らないか確認してください。構文と対象テーブルは [RETENTION 構文](/ja/dbms/sql/syntax/retention-syntax/)を参照してください。

次の例は、30 日分を保持し、1 日ごとに削除対象を処理するポリシーです。

```sql
CREATE RETENTION policy_30d DURATION 30 DAY INTERVAL 1 DAY;
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'POLICY_30D';
```

ポリシーの作成・削除は SYS で行います。テーブルへの関連付け・解除は対象の DDL 権限を確認します。運用アカウントで実行する前に、権限と変更範囲を確認してください。

<a id="retention-policy-retention-policy"></a>

### テーブルへ適用する {#attach-a-policy-to-a-table}

一つのテーブルには一つの保持ジョブだけを適用できます。例ごとに別の実習用テーブルを使います。下の表で試すスケジュールを選び、**その例に必要なテーブルだけ**を作成してください。使用済みの名前は変更します。既存データのあるテーブルに実習用ポリシーを適用すると、過去の測定値が削除されるおそれがあります。

| 試すスケジュール | 実習用テーブル | 開始方法 |
|---|---|---|
| 既定のスケジュール | `retain_demo` | 下の例で `START AT` を省略 |
| 毎日 02 時を基準に実行 | `retain_demo_a` | [初回実行時刻](#retention-start-at)を指定 |
| 将来の指定日から | `retain_demo_date` | [日付と時刻](#start-on-a-future-date)を指定 |
| 2 回に分けて負荷を分散 | `retain_demo_a`, `retain_demo_b` | A に 02 時を設定してから [B に 03 時](#set-different-start-times-for-tables-with-the-same-policy)を指定 |

既定のスケジュールだけを試す場合は空の TAG テーブルを一つ作成し、成功後にポリシーを適用します。

```sql
CREATE TAG TABLE retain_demo (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo ADD RETENTION policy_30d;

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME = 'RETAIN_DEMO';
```

一つのテーブルに適用できるポリシーは一つです。古いデータの判定には TAG では `BASETIME`、LOG では `_ARRIVAL_TIME` を使います。削除は適用直後ではなく、設定した周期に従って実行されます。`START AT` を省略すると、初回の待機、繰り返し、エラー後の再試行は従来どおりです。以下の時刻指定例は既定のスケジュールとは別の適用方法です。

<a id="retention-start-at"></a>

### 初回実行時刻を指定する {#set-the-first-run-time}

{{< dbms_since "v9.0.0" >}}

| 設定 | 役割 | 指定場所 |
|---|---|---|
| DURATION | データを保持する期間 | CREATE RETENTION |
| INTERVAL | 削除ジョブの実行間隔 | CREATE RETENTION |
| START AT | 対象テーブルの初回実行基準 | ALTER TABLE ... ADD RETENTION |

開始基準は共有ポリシーではなく、**テーブルごとの Retention ジョブの属性**です。 Standard/Cluster Edition で使え、テーブル型と権限の範囲は従来どおりです。 START AT を指定したジョブは初回予定時刻より前には削除しません。すでにポリシーがある場合は解除してから、例のいずれかを試してください。以降は保持期間に従ってデータを削除するため、専用の実習テーブルを使います。

#### 初回の実行を夜間に指定する {#schedule-the-first-run-at-night}

次の例は既定のスケジュールとは別にテーブル A を作成します。`policy_30d` は[先ほど作成したポリシー](#create-retention-policy)をそのまま使います。すでに A に適用済みの場合は繰り返さないでください。

```sql
CREATE TAG TABLE retain_demo_a (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_a ADD RETENTION policy_30d START AT '02:00';
```

時刻はサーバーのタイムゾーンに基づく 24 時間制の `HH:MI` 形式で、必ず 5 文字で指定します。開始日は実際にコマンドを実行した時点で決まります。

| コマンドの実行時刻 | START AT | 初回実行基準 |
|---|---|---|
| 今日の 01:00 | '02:00' | 今日の 02:00 |
| 今日の 03:00 | '02:00' | 明日の 02:00 |
| 今日の 02:00 | '02:00' | 明日の 02:00 |

指定時刻が現在時刻以前なら、初回の実行は翌日です。INTERVAL が 1 DAY の例では、この初回の基準から 24 時間ごとに実行します。夏時間（DST）の切り替え時に同じ現地時刻を保つカレンダー方式の予定ではありません。

#### 将来の日時を指定して開始する {#start-on-a-future-date}

将来の日付を指定する例は別のテーブルに適用します。日付は実際に使う将来の日付に置き換えてください。

```sql
CREATE TAG TABLE retain_demo_date (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_date ADD RETENTION policy_30d
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

TO_DATE の日付と形式には文字列定数だけを使います。現在以前の日時を指定するとエラーになります。START AT に NULL、バインド変数、NOW、一般式、サブクエリは指定できません。形式を省略した `TO_DATE('2099-01-02 02:00:00')` はセッションの DEFAULT_DATE_FORMAT を使うので、日付を明確にするには形式も指定します。

#### 同じポリシーのテーブルごとに開始時刻を変える {#set-different-start-times-for-tables-with-the-same-policy}

前の[夜間に開始する例](#schedule-the-first-run-at-night)で A に 02 時を指定しました。次に B テーブルだけを追加し、同じポリシーの初回実行を 03 時に設定します。

```sql
CREATE TAG TABLE retain_demo_b (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_b ADD RETENTION policy_30d START AT '03:00';

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME IN ('RETAIN_DEMO_A', 'RETAIN_DEMO_B')
 ORDER BY TABLE_NAME;
```

両方の行で `POLICY_NAME` は `POLICY_30D` です。保持期間と実行間隔は同じで、初回の基準時刻だけが A は 02 時、B は 03 時です。

- `ERR-02025` が出たら、目的の DB と所有者の下に A または B を作成したか確認します。
- `ERR-02704` はそのテーブルに保持ジョブがすでにあることを示します。`ADD RETENTION` を繰り返さず、[既存の開始時刻の変更](#retention-change-start)を確認してください。

#### タイムゾーンとプリペアドステートメント {#time-zones-and-prepared-statements}

START AT は **サーバーのタイムゾーン** で解釈します。クライアントやセッションのタイムゾーンは使いません。通常の SELECT で TO_DATE が時刻を解釈する規則とは区別してください。形式を省略したときにセッションの日付形式を使うことと、サーバーのタイムゾーンで開始時刻を解釈することは別の規則です。登録した開始基準は絶対時刻で保持するため、サーバーのタイムゾーンを変更しても同じ現地時刻に合わせて再計算することはありません。

PREPARE は構文、定数の型、引数の数を検査します。値の形式と範囲、今日か明日かの判定、未来の日時かどうかは EXECUTE で検査します。PREPARE の時点では未来でも EXECUTE の時点で過ぎている場合はエラーです。再実行時に前回の開始基準を再利用することはありません。

<a id="retention-schedule"></a>

### 実行間隔と削除基準 {#execution-interval-and-deletion-cutoff}

初回基準を T0、INTERVAL を I とすると、予定は次のようになります。

```text
T0 → T0+I → T0+2I → T0+3I → ...
```

ジョブが長引いても完了時刻を新しい基準にはしません。完了後、元の周期で最初に来る予定時刻に進みます。例えば 00:00 を基準に 1 時間ごとに実行し、01:00 の回が 02:10 に終了した場合、次回は 03:00 です。過ぎた 02:00 の回を追加で実行することはありません。

**削除の基準時刻は、実際の開始時刻から保持期間を引いた時刻**です。30 日分を保持し、02 時の予定が 02 時 10 分に始まった場合、削除の境界は実際の開始時刻の 30 日前です。`START AT` を指定しても TAG は `BASETIME`、LOG は `_ARRIVAL_TIME` を使う点は変わりません。予定時刻、実際の開始時刻、完了時刻、削除基準時刻を区別してください。

失敗した場合は一定時間待って再試行し、成功するまで予定時刻を先に進めません。システム時計を戻しても完了済みの回は再登録されません。期間の換算や予定時刻の計算が表現範囲を超えるとエラーになり、誤った時刻に折り返しません。負荷や再試行で開始が遅れる場合があります。

<a id="retention-restart"></a>

### 再起動と遅れた実行 {#restarts-and-delayed-runs}

開始基準と次回予定は永続化し、再起動後も元の周期を維持します。

| 再起動時の状態 | 処理 |
|---|---|
| 次回の予定時刻にまだ達していない | その時刻まで待機 |
| 次回の予定時刻がすでに過ぎている | 一度だけ実行し、元の周期で次に来る予定時刻に戻る |
| 複数回の実行を逃した場合 | 過ぎた回を連続して実行しない |

00:00 を基準とする 1 時間間隔のジョブで、01:00 の回が未完了のまま 01:20 に再起動すると 1 回実行します。01:21 に完了した場合、次回の予定は 02:00 です。

DELETE の成功後、次回予定時刻の保存前に障害が起きると、同じ回の削除が再実行される場合があります。予定時刻の保存がすでにコミットされていれば、その後の後処理でエラーになっても元の回には戻りません。厳密に一度だけの実行は保証されません。Cluster では初回基準を共通で配布しますが、完了に伴う次回予定時刻は Broker ごとに管理します。障害時の切り替えと状態確認は [Cluster の運用](/ja/dbms/operations/admin/cluster/#retention-schedule-cluster)を参照してください。

<a id="retention-change-start"></a>

### 開始時刻を変更する {#changing-the-start-time}

以下は**既定のスケジュールで `retain_demo` にポリシーを適用した場合**だけ実行します。別のスケジュールを試した場合は各コマンドの対象を自分が作成したテーブルに置き換えます。開始時刻だけを変更する構文はないため、いったん適用を解除して新しい時刻で再設定します。解除前に既存のポリシーとスケジュールを記録し、新しいポリシーの存在を確認してください。

```sql
ALTER TABLE retain_demo DROP RETENTION;
```

解除に成功してから再登録します。

```sql
ALTER TABLE retain_demo ADD RETENTION policy_30d START AT '03:00';
```

二つは別々のコマンドなので、その間はテーブルに保持ジョブが適用されていません。再登録したジョブは新たな開始基準でスケジュールを作成します。解除しても削除済みのデータは戻りません。

<a id="detach-retention-policy"></a>
<a id="retention-policy-detach-retention-policy"></a>

### テーブルから解除する {#detach-a-policy-from-a-table}

`V$RETENTION_JOB` で実際にジョブを適用した実習用テーブルを確認します。下では**自分でポリシーを適用したテーブルの文だけ**を実行します。四つとも試した場合はすべて解除してから、次の手順でポリシーを削除します。

```sql
-- 既定のスケジュール
ALTER TABLE retain_demo DROP RETENTION;
```

```sql
-- 夜間 02 時
ALTER TABLE retain_demo_a DROP RETENTION;
```

```sql
-- 将来の指定日
ALTER TABLE retain_demo_date DROP RETENTION;
```

```sql
-- 分散スケジュールの 2 番目のテーブル
ALTER TABLE retain_demo_b DROP RETENTION;
```

解除すると自動削除が止まりますが、すでに削除したデータは戻りません。解除後は `V$RETENTION_JOB` から対象テーブルが消えたことを確認します。

<a id="delete-retention-policy"></a>
<a id="retention-policy-delete-retention-policy"></a>

### データ保持ポリシーを削除する {#drop-a-retention-policy}

すべての適用テーブルから解除した後、ポリシーオブジェクトを削除します。

```sql
SELECT USER_NAME, TABLE_NAME
  FROM V$RETENTION_JOB
 WHERE POLICY_NAME = 'POLICY_30D';
```

結果が空で、**この実習で自分が作成したポリシー**の場合に限り SYS で削除します。他のユーザーのジョブが残っていれば中止してください。

```sql
DROP RETENTION policy_30d;
```

`ALTER TABLE ... DROP RETENTION` はテーブルへの適用を解除し、`DROP RETENTION` はポリシー自体を削除します。使用中のポリシーは削除できません。実習後は自分が作成した空の実習用テーブルだけを整理してください。

<a id="applicable-privileges-retention-sys"></a>
<a id="retention-policy-applicable-privileges-retention-sys"></a>

### 適用範囲と権限 {#scope-and-privileges}

| テーブルの種類 | 適用可能 |
|---|---|
| TAG, KV, LOG | はい |
| TRANSACTION, VOLATILE, LOOKUP | いいえ |

ポリシー管理者とテーブル所有者が異なる場合は、運用前に実際の権限を検証してください。他所有者のテーブルには必要な権限だけを付与します。

<a id="execution-status-check-state-retention"></a>
<a id="retention-policy-execution-status-check-state-retention"></a>

### 実行状態を確認する {#check-job-status}

以下は 9.0 用のクエリです。8.5 と 8.7 では `START_TIME` と `NEXT_RUN_TIME` を除いてください。

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

`STATE` で実行中（`RUNNING`）、待機中（`WAITING`）、停止中（`STOPPED`）を確認します。`LAST_DELETED_TIME` は直近の削除に適用した基準時刻です。実際の完了時刻はジョブログと照合します。対象データの最古の時刻と行数の推移も確認してください。


| 状態列 | 意味 |
|---|---|
| START_TIME | 初回実行基準 |
| NEXT_RUN_TIME | 現在の未完了回の予定時刻 |
| LAST_DELETED_TIME | 最後に成功した DELETE の削除基準時刻 |

START AT を省略したジョブでは START_TIME と NEXT_RUN_TIME はどちらも NULL です。実行中、遅延中、再試行中は NEXT_RUN_TIME が過去の時刻になることがあります。初回登録直後の START_TIME と NEXT_RUN_TIME は同じです。実際に削除されたかは対象データも確認します。[カタログの列定義](/ja/dbms/reference/system-catalog/virtual-table-full/#vretention_job)を参照してください。

### アップグレードとバックアップ {#upgrades-and-backups}

開始基準と次回予定時刻を保存するためにメタデータのアップグレードが必要です。既存ジョブは開始時刻を未指定のまま保持します。更新後のメタデータに対応していない旧エンジンでは起動できません。物理バックアップと復元では予定が保持され、復元後も再起動時の規則が適用されます。MOUNT した DB ではデータ保持処理は動作しません。保持ポリシーを含むイメージの論理 RESTORE には、従来の制限が引き続き適用されます。

- [バックアップと復元時の予定](/ja/dbms/operations/admin/backup-restore-mount/#retention-backup-schedule)
- [メタデータの互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility)
