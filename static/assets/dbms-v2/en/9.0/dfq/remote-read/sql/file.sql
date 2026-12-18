-- Read a CSV file by server path
SELECT id, v
FROM READ(
    'source=${DFQ_FILES}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Read the same CSV using a file URI
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Represent spaces as %20 in a URI
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Use a literal %20 in a file path
SELECT id, v
FROM READ(
    'source=${DFQ_FILES}/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
