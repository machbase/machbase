CREATE LOG TABLE DOC_DEC (v DECIMAL(12,4)[3]);

COPY (SELECT v FROM DOC_DEC) TO FILE '/srv/export/reject.h5' FORMAT HDF5;

DROP TABLE DOC_DEC;

SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[2]');
