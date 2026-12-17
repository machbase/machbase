-- Machbase 9.0 Standard. Use an empty test schema and adjust /srv/dfq/ on the server.
-- Run after validate.sql. Run each step separately and check the counts before proceeding.

-- Step 1
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR', 'on_error=skip')
BY NAME ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, SELECT_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;

-- Step 2
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

-- Step 3
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
