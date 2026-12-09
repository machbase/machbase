---
type: docs
title: '16.5 データ保持ポリシー'
weight: 150
toc: true
aliases:
  - /dbms-8.9/operations-configuration-recovery/policy-data-retention/
---

{{< dbms_since >}}

Retention PolicyはTAG、KV、LOGで基準時刻より古いデータを定期的に削除します。
DURATIONは保持期間、INTERVALは実行間隔です。
DBMS 8.9では、テーブルへの関連付け時にSTART ATで初回実行の基準時刻も指定できます。
TRANSACTION、VOLATILE、LOOKUPには適用できません。

```text
ポリシー作成 → テーブルへ適用 → 状態確認 → テーブルから解除 → ポリシー削除
```

<a id="retention-policy"></a>

## Retention Policy

作成前に、法的な保存義務、復旧要件、時間当たりの流入量、削除負荷を検討します。
INTERVALを固定比率で決めず、実環境で測った削除時間に対して十分な余裕を設けてください。
ポリシーと適用状態は次のビューで確認できます。

```sql
SELECT * FROM M$RETENTION;
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB;
```

<a id="create-retention-policy"></a>
<a id="retention-policy-create-retention-policy"></a>

<a id="retention-policy-の作成"></a>

### ポリシーを作成する

```sql
CREATE RETENTION policy_name
    DURATION duration_value {MONTH|DAY|HOUR|MIN|SEC}
    INTERVAL interval_value {DAY|HOUR|MIN|SEC};
```

DURATIONはMONTH〜SEC、INTERVALはDAY〜SECです。
MONTHは暦月ではなく固定30日なので、暦境界が重要な保存期間はDAYに換算し、実際の削除基準を検証してください。
正確な構文と対応テーブルは[RETENTION](../../reference/sql/syntax/retention-syntax/)を参照してください。
例えば30日を保持し、1日ごとに削除するポリシーは次のように作ります。

```sql
CREATE RETENTION policy_30d DURATION 30 DAY INTERVAL 1 DAY;
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'POLICY_30D';
```

ポリシーの作成・削除はSYSで行います。テーブルへの関連付け・解除は対象のDDL権限を確認します。
運用アカウントで実行する前に、権限と変更範囲を確認してください。

<a id="retention-policy-retention-policy"></a>

<a id="テーブルへの適用"></a>

### テーブルへ適用する

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d;

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME = 'SENSOR_TAG';
```

1テーブルに1ポリシーを適用できます。TAGはBASETIME、LOGは_ARRIVAL_TIMEを基準に古さを判定します。
即時削除ではなく、設定間隔に従って実行します。START ATを省略すると、従来の初回待機、繰り返し、再試行の動作です。
以下の時刻指定は、それぞれ独立した関連付け方法です。

<a id="retention-start-at"></a>

### 初回実行時刻を指定する

{{< dbms_since "v8.9.0" >}}

| 設定 | 役割 | 指定場所 |
|---|---|---|
| DURATION | データを保持する期間 | CREATE RETENTION |
| INTERVAL | 削除ジョブの実行間隔 | CREATE RETENTION |
| START AT | 対象テーブルの初回実行基準 | ALTER TABLE ... ADD RETENTION |

開始基準は共有ポリシーではなく、**テーブルごとのRetentionジョブの属性**です。
Standard/Cluster Editionで使え、テーブル型と権限の範囲は従来どおりです。
START ATを指定したジョブは初回予定時刻より前には削除しません。
すでにポリシーがある場合は解除してから、例のいずれかを試してください。
以降は保持期間に従ってデータを削除するため、専用の実習テーブルを使います。

#### 夜間の時刻から開始する

既存のsensor_tagと、未適用のpolicy_30dを使います。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d START AT '02:00';
```

サーバーのタイムゾーンによる24時間制HH:MIの、正確な5文字で指定します。
開始日は実際の実行時点で決まります。

| 命令の実行時刻 | START AT | 初回実行基準 |
|---|---|---|
| 今日01:00 | '02:00' | 今日02:00 |
| 今日03:00 | '02:00' | 明日02:00 |
| 今日02:00 | '02:00' | 明日02:00 |

指定時刻が現在以下なら翌日です。INTERVAL=1 DAYなら、この基準から24時間ごとに繰り返します。
夏時間の切り替え時にも同じ現地時刻へ合わせる暦スケジュールではありません。

#### 未来の日付から開始する

前の例とは別の指定方法です。実際に必要な未来の日付へ置き換えてください。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

TO_DATEの日付と形式は文字列定数に限ります。現在以下の日付・時刻はエラーです。
NULL、bind、NOW、一般式、サブクエリーは指定できません。
形式なしの `TO_DATE('2099-01-02 02:00:00')` はセッションのDEFAULT_DATE_FORMATを使います。
解釈を明確にするには形式も指定してください。

#### 同じポリシーに異なる開始時刻を設定する

sensor_tag_aとsensor_tag_bは独立した既存テーブルで、どちらも未適用とします。

```sql
ALTER TABLE sensor_tag_a ADD RETENTION policy_30d START AT '02:00';
ALTER TABLE sensor_tag_b ADD RETENTION policy_30d START AT '03:00';
```

保持期間と実行間隔は共通でも、初回基準はテーブルごとに異なります。

#### タイムゾーンと準備済み文

START ATはクライアントやセッションではなく、**サーバーのタイムゾーン**で解釈します。
通常のTO_DATE SELECTと混同しないでください。
形式省略時にセッションの日付形式を使う規則と、サーバーのタイムゾーンで開始時刻を解釈する規則は別です。
基準は絶対時刻で保存し、サーバーのタイムゾーンが変わっても同じ現地時刻へ再計算しません。

PREPAREでは構文、定数の型、引数数を検査します。
値の形式、範囲、今日/明日、未来かどうかはEXECUTEで検査します。
PREPARE時には未来でも、EXECUTE時に過去ならエラーです。
再実行で前回の開始基準をそのまま再利用することはありません。

<a id="retention-schedule"></a>

### 実行間隔と削除基準

初回基準をT0、INTERVALをIとすると、予定は次のようになります。

```text
T0 → T0+I → T0+2I → T0+3I → ...
```

ジョブが長くても完了時刻を新しい原点にしません。
成功時の完了時刻より後にある、元の周期の最初の予定時刻へ進みます。
00:00基準・1時間間隔で01:00のジョブが02:10に終わった場合、次は03:00です。
過ぎた02:00を連続して追加実行しません。

**削除cutoffは実際の実行時刻−DURATION**です。
START ATは保持期間も、TAGのBASETIME/LOGの_ARRIVAL_TIMEという基準も変えません。
予定、実際の開始・完了、cutoffは別の時刻です。

エラーは既存backoffで再試行し、成功前にその回を完了扱いして予定を進めません。
システム時計が後退しても完了済みの回を再予約しません。
期間換算や予定計算の範囲超過はエラーで、不正な時刻へ循環しません。
負荷や再試行により、実行が予定より遅れる場合があります。

<a id="retention-restart"></a>

### 再起動と遅れた実行

開始基準と次回予定は永続化し、再起動後も元の周期を維持します。

| 再起動時の状態 | 処理 |
|---|---|
| 次回予定が未来 | その時刻まで待機 |
| 次回予定が過去 | 1回実行し、元の周期の次の未来時刻へ戻る |
| 複数回を逃した | 逃した件数分を連続実行しない |

00:00基準・1時間間隔で01:00が未完了のまま01:20に再起動すると1回実行します。
01:21に完了すれば、次は02:00です。
DELETE成功後、予定保存前に障害が起きると同じ回の削除を再実行する場合があります。
逆に予定保存のコミット後の後処理エラーだけで、保存済みの回を戻しません。
各回を厳密に1度だけ実行する保証はありません。
Clusterでも初回基準は共通に伝播しますが、完了後の次回予定はbrokerごとに管理します。
[Cluster運用](../cluster/#retention-schedule-cluster)も参照してください。

<a id="retention-change-start"></a>

### 開始時刻を変更する

既存の関連付けを解除し、新しい時刻で再登録します。開始時刻だけを変更する専用ALTERはありません。

```sql
ALTER TABLE sensor_tag DROP RETENTION;
ALTER TABLE sensor_tag ADD RETENTION policy_30d START AT '03:00';
```

2つの命令の間はRetentionが未適用です。再登録したジョブは新基準で予定を作ります。
解除しても削除済みデータは復元しません。

<a id="detach-retention-policy"></a>
<a id="retention-policy-detach-retention-policy"></a>

<a id="テーブルからの解除"></a>

### テーブルから解除する

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

自動削除が停止しますが、削除済みデータは復元しません。
解除後、V$RETENTION_JOBから対象が消えたか確認してください。

<a id="delete-retention-policy"></a>
<a id="retention-policy-delete-retention-policy"></a>

<a id="retention-policy-の削除"></a>

### ポリシーを削除する

すべての適用テーブルから解除した後、ポリシーオブジェクトを削除します。

```sql
SELECT USER_NAME, TABLE_NAME
  FROM V$RETENTION_JOB
 WHERE POLICY_NAME = 'POLICY_30D';

-- 조회된 각 테이블에서 정책을 해제한 뒤 실행
DROP RETENTION policy_30d;
```

ALTER TABLE ... DROP RETENTIONは関連付け解除、DROP RETENTIONはポリシー削除です。
適用中のポリシーは削除できません。

<a id="applicable-privileges-retention-sys"></a>
<a id="retention-policy-applicable-privileges-retention-sys"></a>

### 適用範囲と権限

| テーブル型 | 適用可能 |
|---|---|
| TAG、KV、LOG | はい |
| TRANSACTION、VOLATILE、LOOKUP | いいえ |

ポリシー管理者とテーブル所有者が異なる場合は、運用前に実際の権限を検証してください。
他所有者のテーブルには必要な権限だけを付与します。

<a id="execution-status-check-state-retention"></a>
<a id="retention-policy-execution-status-check-state-retention"></a>

<a id="実行状態の確認"></a>

### 実行状態を確認する

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

STATEは現在の状態、LAST_DELETED_TIMEは最後の削除に使った基準時刻です。
壁時計の完了時刻ではありません。実際の削除は最古時刻と行数の推移も併せて確認してください。

| 状態列 | 意味 |
|---|---|
| START_TIME | 初回実行基準 |
| NEXT_RUN_TIME | 現在の未完了回の予定 |
| LAST_DELETED_TIME | 最後に成功したDELETEのcutoff |

START ATを省略したジョブはSTART_TIME/NEXT_RUN_TIMEがNULLです。
NEXT_RUN_TIMEは実行中・遅延・再試行時には過去の場合があります。
登録直後のSTART_TIMEとNEXT_RUN_TIMEは同じです。
[カタログの列定義](../../reference/system-catalog/virtual-table-full/#vretention_job)を参照してください。

### アップグレードとバックアップ

開始基準と次回予定を保存するメタデータのアップグレードが必要です。
既存ジョブは開始時刻なしで維持し、更新後のメタをサポートしない旧エンジンでは起動できません。
物理バックアップ・復元は予定を保持し、復元後も再起動規則を適用します。
MOUNTしたDBではRetention workerは動作しません。
Retentionを含むイメージに対する従来の論理RESTORE制限は維持します。

- [バックアップと復元時の予定](../backup-restore-mount/#retention-backup-schedule)
- [メタデータの互換性](../../reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility)
