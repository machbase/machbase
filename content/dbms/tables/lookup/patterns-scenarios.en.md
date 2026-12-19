---
type: dbms
title: LOOKUP examples for codes, devices, and thresholds
weight: 90
toc: true
description: See why changing the threshold changes the alarm status of the same reading of 90 and when to keep the original rule.
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/patterns-scenarios/
  - /dbms/lookup-table-usage/reference-master-modeling/
  - /dbms-9.0/lookup-table-usage/patterns-scenarios/
  - /dbms-9.0/lookup-table-usage/reference-master-modeling/
---

{{< dbms_since >}}

A report that previously showed a temperature of 90 as normal now flags it as an alarm. The measurement
stayed the same, but the sensor’s upper limit changed from 100 to 85. The new report **reevaluated a past reading using the current threshold**.

| Desired result | Example to follow |
|---|---|
| Display state numbers as readable labels | [Code table](#lookup-pattern-code-table) |
| List only the sensors assigned to each department | [Equipment master and TAG](#lookup-pattern-equipment-master) |
| Compare the same readings against a changed rule | [Alarm threshold](#lookup-pattern-threshold) |
| Assign entry numbers to a small administrative history | [SEQUENCE](#lookup-pattern-sequence-master) |

The threshold example uses `ch9_pattern_sensor` from the preceding equipment master example.

<a id="use-cases-lookup"></a>

## Use cases {#use-cases}

LOOKUP tables are suitable for the following data.

<a id="lookup-pattern-data-types"></a>

## Suitable data types {#suitable-data-types}

| Type | Examples |
|------|------|
| Code tables | Country, language, and status codes |
| Reference data | Equipment lists, product categories, and departments |
| Reference values updated in real time | Exchange-rate tables and threshold settings |
| Alternative to tag metadata | Small sensor-information datasets |

<a id="lookup-pattern-code-table"></a>

<a id="patterns-reference-design"></a>

## Code tables {#code-tables}

```sql
CREATE LOOKUP TABLE ch9_pattern_country (
    code   VARCHAR(4)   PRIMARY KEY,
    name   VARCHAR(64),
    region VARCHAR(32)
);

INSERT INTO ch9_pattern_country VALUES ('KR', 'Republic of Korea', 'Asia');
INSERT INTO ch9_pattern_country VALUES ('US', 'USA', 'America');
UPDATE ch9_pattern_country SET name = 'United States' WHERE code = 'US';

SELECT code, name FROM ch9_pattern_country ORDER BY code;
```

The query returns two rows. Only the name in the US row has changed to `United States`.

Manage status and alarm codes the same way and join them to source events.

```sql
CREATE LOOKUP TABLE ch9_pattern_status (
    code  VARCHAR(16) PRIMARY KEY,
    label VARCHAR(64),
    color VARCHAR(16)
);
INSERT INTO ch9_pattern_status VALUES ('RUN',  'Running', 'green');
INSERT INTO ch9_pattern_status VALUES ('STOP', 'Stopped', 'red');

CREATE LOG TABLE ch9_pattern_event (
    event_time DATETIME,
    device_id  VARCHAR(64),
    status     VARCHAR(16)
);
INSERT INTO ch9_pattern_event
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 'DEV-01', 'RUN');
INSERT INTO ch9_pattern_event
VALUES (TO_DATE('2026-01-01 10:05:00', 'YYYY-MM-DD HH24:MI:SS'), 'DEV-01', 'STOP');
EXEC TABLE_FLUSH(ch9_pattern_event);

SELECT e.event_time, e.device_id, c.label
  FROM ch9_pattern_event e
  JOIN ch9_pattern_status c ON e.status = c.code
 ORDER BY e.event_time;
```

The two rows display the labels `Running` and `Stopped` in place of the codes. INNER JOIN drops
events whose state is missing from the code table, so check that table for omissions too.

<a id="lookup-pattern-equipment-master"></a>

## Equipment master data {#equipment-master-data}

```sql
CREATE LOOKUP TABLE ch9_pattern_equip (
    equip_id   VARCHAR(32) PRIMARY KEY,
    equip_name VARCHAR(128),
    location   VARCHAR(64),
    dept       VARCHAR(64),
    install_dt DATETIME
);
INSERT INTO ch9_pattern_equip
VALUES ('TEMP-01', 'Boiler', 'Seoul', 'Production',
        TO_DATE('2025-01-01', 'YYYY-MM-DD'));
INSERT INTO ch9_pattern_equip
VALUES ('TEMP-02', 'Chiller', 'Busan', 'Facility',
        TO_DATE('2025-01-01', 'YYYY-MM-DD'));
```

Join sensor data in a TAG table to retrieve reference information such as location and department.

```sql
CREATE TAG TABLE ch9_pattern_sensor (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO ch9_pattern_sensor
VALUES ('TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 90.0);
INSERT INTO ch9_pattern_sensor
VALUES ('TEMP-02', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0);
EXEC TABLE_FLUSH(ch9_pattern_sensor);

SELECT d.name, m.location, m.dept, d.value
  FROM ch9_pattern_sensor d
  JOIN ch9_pattern_equip m ON d.name = m.equip_id
 WHERE m.dept = 'Production'
 ORDER BY d.name;
```

Only TEMP-01 appears. The department predicate uses a LOOKUP column. Changing that predicate changes
the result set even if the same TAG data is read.

<a id="lookup-pattern-threshold"></a>

## Threshold settings {#threshold-settings}

<figure class="dbms-figure">
<figcaption>Applying the current threshold to an unchanged reading</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="The TEMP-01 reading of 90 is within a limit of 100 but exceeds a limit of 85." viewBox="0 0 760 190" xmlns="http://www.w3.org/2000/svg">
<title>Applying the current threshold to an unchanged reading</title>
<text x="115" y="28" class="flow-label">TAG history</text>
<text x="383" y="28" class="flow-label">LOOKUP threshold</text>
<text x="642" y="28" class="flow-label">Query result</text>
<rect x="22" y="73" width="182" height="68" rx="8" fill="var(--mist)"/>
<text x="113" y="105">TEMP-01</text>
<text x="113" y="125" class="flow-detail">Reading 90</text>
<rect x="278" y="44" width="210" height="55" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="383" y="69.5">Before · 100</text>
<text x="383" y="89.5" class="flow-detail">Original limit</text>
<rect x="278" y="117" width="210" height="55" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="383" y="142.5">After · 85</text>
<text x="383" y="162.5" class="flow-detail">New limit</text>
<rect x="545" y="44" width="192" height="55" rx="8" fill="var(--tint)"/>
<text x="641" y="69.5">Normal</text>
<text x="641" y="89.5" class="flow-detail">90 ≤ 100</text>
<rect x="545" y="117" width="192" height="55" rx="8" fill="var(--sand)"/>
<text x="641" y="142.5">Exceeded</text>
<text x="641" y="162.5" class="flow-detail">90 &gt; 85</text>
<path d="M204 107 H241 V72 H277 m-8 -6 8 6 -8 6 M241 107 V145 H277 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M488 72 H544 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<path d="M488 145 H544 m-8 -6 8 6 -8 6" fill="none" stroke="var(--c)" stroke-width="2"/>
</svg>
</div>
<div class="flow-compact">
<div><strong>Source TAG</strong><br>TEMP-01 reading of 90</div>
<div><strong>Limit of 100</strong><br>90 is within the limit.</div>
<div><strong>Limit changed to 85</strong><br>The same value of 90 now exceeds the limit.</div>
</div>
<p>These limits apply before and after the update. The example changes the current row without automatically retaining the old limit.</p>
</figure>

```sql
CREATE LOOKUP TABLE ch9_pattern_threshold (
    sensor_name VARCHAR(64) PRIMARY KEY,
    low_limit   DOUBLE,
    high_limit  DOUBLE,
    alert_level SHORT
);
INSERT INTO ch9_pattern_threshold VALUES ('TEMP-01', 0.0, 100.0, 1);
INSERT INTO ch9_pattern_threshold VALUES ('TEMP-02', 0.0, 100.0, 1);

-- Change the threshold in real time
UPDATE ch9_pattern_threshold SET high_limit = 85.0 WHERE sensor_name = 'TEMP-01';
```

Join the threshold table with TAG data to evaluate alarm conditions.

```sql
SELECT s.name, s.value, t.high_limit
  FROM ch9_pattern_sensor s
  JOIN ch9_pattern_threshold t ON s.name = t.sensor_name
 WHERE s.value > t.high_limit
 ORDER BY s.name;
```

Only TEMP-01 exceeds its threshold. The value 90 was normal under the previous limit of 100. Record
when thresholds change because the same source value can produce a different decision.

To reproduce past alarms as originally evaluated, keep the threshold and decision with each measurement
or record each sensor’s criteria and effective periods in a [history table](/dbms/tables/log/).
Overwriting the single current row loses the previous criteria.

<a id="lookup-pattern-sequence-master"></a>

## Assign history IDs with SEQUENCE {#assign-history-ids-with-sequence}

Use a SEQUENCE column when small administrative histories or operational events need sequential identifiers.

```sql
CREATE LOOKUP TABLE ch9_pattern_note (
    seq        LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    target_id  VARCHAR(64),
    note       VARCHAR(512),
    created_at DATETIME
);

INSERT INTO ch9_pattern_note
VALUES (NEXTVAL(seq), 'TEMP-01', 'threshold changed', NOW);
INSERT INTO ch9_pattern_note
VALUES (NEXTVAL(seq), 'TEMP-02', 'inspection done', NOW);

SELECT seq, target_id FROM ch9_pattern_note ORDER BY seq;
```

The seq values are 1 and 2. For a large volume of historical records, store the source events in
LOG and keep LOOKUP small.

Clean up the example objects as follows.

```sql
DROP TABLE ch9_pattern_note;
DROP TABLE ch9_pattern_threshold;
DROP TABLE ch9_pattern_sensor;
DROP TABLE ch9_pattern_equip;
DROP TABLE ch9_pattern_event;
DROP TABLE ch9_pattern_status;
DROP TABLE ch9_pattern_country;
```

<a id="lookup-pattern-not-suitable"></a>

## Unsuitable cases {#unsuitable-cases}

- Data requiring explicit transactions and general relational DML → TRANSACTION recommended
- Append-only history requiring no UPDATE → LOG recommended
- Sensor measurements → TAG recommended
- Current-state caches that may be lost on restart → VOLATILE recommended
