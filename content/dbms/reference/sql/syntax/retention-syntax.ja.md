---
type: docs
title: 'RETENTION'
weight: 160
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/retention-syntax/
---

{{< dbms_since >}}

TAG、KV、LOGで保持期間を過ぎたデータを定期的に削除します。
TRANSACTION、LOOKUP、VOLATILEには適用できません。

<a id="create-retention"></a>

<a id="retentionポリシーの作成"></a>

## ポリシーを作成する

```sql
create_retention_stmt ::=
    'CREATE RETENTION' policy_name
    'DURATION' positive_integer ( 'MONTH' | 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
    'INTERVAL' positive_integer ( 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
```

| 引数 | 説明 |
|---|---|
| policy_name | ポリシー名 |
| DURATION duration MONTH\|DAY\|HOUR\|MIN\|SEC | 保持期間。MONTHは固定30日 |
| INTERVAL interval DAY\|HOUR\|MIN\|SEC | 削除の実行間隔 |

```sql
-- 1일 보존, 1시간마다 삭제 실행
CREATE RETENTION policy_1d_1h DURATION 1 DAY INTERVAL 1 HOUR;

-- 30일 보존, 1일마다 삭제 실행
CREATE RETENTION policy_30d_1d DURATION 30 DAY INTERVAL 1 DAY;

-- 3개월 보존, 1일마다 삭제 실행
CREATE RETENTION policy_3m_1d DURATION 3 MONTH INTERVAL 1 DAY;
```

<a id="drop-retention"></a>

<a id="retentionポリシーの削除"></a>

## ポリシーを削除する

```sql
drop_retention_stmt ::= 'DROP RETENTION' policy_name
```

```sql
DROP RETENTION policy_1d_1h;
```

<a id="テーブルへのretentionポリシーの適用"></a>

## テーブルへ適用する

```sql
alter_table_add_retention_stmt ::=
    'ALTER TABLE' table_name 'ADD RETENTION' policy_name
    [ 'START AT' start_time ]

start_time ::= 'HH:MI'
             | TO_DATE('datetime_string')
             | TO_DATE('datetime_string', 'format_string')
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h;
```

<a id="retention-start-at-syntax"></a>

### START ATの入力規則

{{< dbms_since "v8.9.0" >}}

DBMS 8.9ではテーブルごとのRetentionジョブの初回基準を指定できます。
CREATE RETENTIONには指定しません。省略時は既存の実行・再試行方式です。

| 形式 | 意味と検証 |
|---|---|
| 'HH:MI' | 正確に5文字、00:00〜23:59。実行日のサーバーの日付に結合し、現在以下なら翌日 |
| TO_DATE('文字列') | 実行時より未来の日付・時刻。形式省略時はセッションDEFAULT_DATE_FORMAT |
| TO_DATE('文字列','形式') | 2つの文字列定数で解釈する未来の日付・時刻 |

開始時刻はサーバーのタイムゾーンで解釈し、クライアントやセッションのタイムゾーンではありません。
PREPAREで構文、文字列定数の型、引数数を検査し、EXECUTEで形式、範囲、日付、未来かを検査します。
再実行では、その実行時点から判定し直します。
以下は独立した適用方法です。適用済みテーブルに再ADDするとエラーになります。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00';
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

2099年は例示です。実際に使う未来の日付に置き換えてください。

### 指定できない入力

既存sensor_tagと未適用ポリシーを使う、正常系とは分けたエラー例です。

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '24:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '2:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NULL;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NOW;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT ?;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2000-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

形式・範囲違反、NULL、一般式、サブクエリー、bind、定数でないTO_DATE引数は指定できません。
日付指定で現在以下の場合や、日時・間隔が表現範囲を超える場合もエラーです。
HH:MIが実行時刻と等しい場合は、エラーでなく翌日になる点が異なります。

### 予定と状態

基準T0に対してT0+n×INTERVALを維持し、成功後は完了時刻より後の元の予定枠へ進みます。
再起動時に過ぎた分は1回実行し、元の周期へ戻ります。
削除cutoffは実際の実行時刻からDURATIONを引き、予定時刻からは計算しません。
タイムゾーン、夏時間、再起動、変更手順は[運用例](../../../../operations-configuration-recovery/policy-data-retention/#retention-start-at)を参照してください。

<a id="テーブルからのretentionポリシーの解除"></a>

## テーブルから解除する

```sql
alter_table_drop_retention_stmt ::=
    'ALTER TABLE' table_name 'DROP RETENTION'
```

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

<a id="retentionポリシー一覧の検索"></a>

## ポリシー一覧を調べる

システムテーブルで登録済みポリシーと適用状態を確認できます。

```sql
-- 모든 RETENTION 정책 조회
SELECT * FROM M$RETENTION;

-- 테이블별 적용 작업과 마지막 삭제 기준 확인
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

<a id="全体の例"></a>

## 一通りの例

新しい専用DBで同名のポリシー・テーブルがない場合に1回実行します。
同名オブジェクトがあれば中断し、別名を使ってください。

```sql
-- 1. RETENTION 정책 생성 (1일 보존, 1시간마다 삭제)
CREATE RETENTION ret_1d DURATION 1 DAY INTERVAL 1 HOUR;

-- 2. TAG 테이블 생성
CREATE TAG TABLE sensor_tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- 3. 야간 시각부터 시작하는 테이블별 작업 연결
ALTER TABLE sensor_tag ADD RETENTION ret_1d START AT '02:00';

-- 4. 최초 기준과 현재 미완료 회차 확인
SELECT TABLE_NAME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';

-- 5. 정책 해제
ALTER TABLE sensor_tag DROP RETENTION;

-- 6. 정책 삭제
DROP RETENTION ret_1d;

-- 7. 직접 만든 실습 테이블 정리
DROP TABLE sensor_tag;
```

<a id="注意事項"></a>

## 注意点

- TAG、KV、LOGに適用できます。1テーブルに1ポリシーです。
- MONTHは暦月でなく固定30日です。暦境界が重要ならDAYに換算し、実際の基準を検証してください。
- 削除は元に戻せません。保持期間と間隔は慎重に設定してください。
- DROP RETENTIONは全テーブルから解除した後にポリシーだけを削除します。
- INTERVALは実行間隔で、負荷や再試行により実開始は遅れる場合があります。
- 開始時刻の変更は解除後に新START ATで再ADDします。その間は未適用です。
- NEXT_RUN_TIMEは未完了回、LAST_DELETED_TIMEは最後に成功したDELETEのcutoffです。
  START AT省略時はSTART_TIME/NEXT_RUN_TIMEがNULLです。
- 存在しないポリシー、未対応のテーブル型、重複適用はエラーです。

<a id="関連文書"></a>

## 関連項目

- [Retention Policyの役割](../../../../core-concepts/features-concepts/#role-retention-policy)
- [V$RETENTION_JOB](../../../system-catalog/virtual-table-full/#vretention_job)
