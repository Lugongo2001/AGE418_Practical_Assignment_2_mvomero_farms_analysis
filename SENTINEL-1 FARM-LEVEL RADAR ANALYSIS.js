/***************************************************************
 AGE 418 - ASSIGNMENT 2
 STEP 6: SENTINEL-1 FARM-LEVEL RADAR ANALYSIS

 Study area: Mvomero District, Morogoro, Tanzania
 Farms: 6
 Period: January 2021 - February 2026

 Dataset: COPERNICUS/S1_GRD_FLOAT
 Instrument mode: IW
 Orbit pass: ASCENDING
 Relative orbit: 130
 Polarisation: VV and VH

 Outputs:
 Monthly VV, VH, VH/VV, VV_dB, VH_dB
 Valid pixel counts
 Monthly image counts
 Missing data flags
***************************************************************/


// =============================================================
// STEP 1: LOAD FARM BOUNDARIES
// =============================================================

var farms = ee.FeatureCollection(table);

print('NUMBER OF FARMS:', farms.size());

Map.centerObject(farms, 11);

Map.addLayer(
  farms,
  {color: 'yellow'},
  'Mvomero Six Farms'
);


// =============================================================
// STEP 2: DATE SETTINGS
// =============================================================

var startDate = ee.Date('2021-01-01');
var endDate = ee.Date('2026-03-01');


// =============================================================
// STEP 3: ORBIT SETTINGS
// =============================================================

var PASS = 'ASCENDING';
var ORBIT = 130;


// =============================================================
// STEP 4: LOAD SENTINEL-1 GRD FLOAT
// =============================================================

var s1 = ee.ImageCollection(
  'COPERNICUS/S1_GRD_FLOAT'
)
.filterBounds(farms)
.filterDate(startDate, endDate)
.filter(
  ee.Filter.eq('instrumentMode', 'IW')
)
.filter(
  ee.Filter.eq('orbitProperties_pass', PASS)
)
.filter(
  ee.Filter.eq(
    'relativeOrbitNumber_start',
    ORBIT
  )
)
.filter(
  ee.Filter.listContains(
    'transmitterReceiverPolarisation',
    'VV'
  )
)
.filter(
  ee.Filter.listContains(
    'transmitterReceiverPolarisation',
    'VH'
  )
)
.select(['VV', 'VH']);

print('SELECTED ORBIT:', ORBIT);
print('SELECTED PASS:', PASS);
print('SENTINEL-1 IMAGE COUNT:', s1.size());


// =============================================================
// STEP 5: CREATE MONTHLY TIME SERIES
// =============================================================

var numberOfMonths = endDate.difference(
  startDate,
  'month'
).round();

var monthNumbers = ee.List.sequence(
  0,
  numberOfMonths.subtract(1)
);


// Empty masked image for months without observations
var emptyImage = ee.Image.constant([0, 0])
  .rename(['VV', 'VH'])
  .toFloat()
  .updateMask(ee.Image.constant(0));


// =============================================================
// STEP 6: CALCULATE MONTHLY RADAR INDICATORS
// =============================================================

var monthlyTables = monthNumbers.map(function(monthNumber) {

  var monthStart = startDate.advance(
    monthNumber,
    'month'
  );

  var monthEnd = monthStart.advance(1, 'month');

  var monthlyCollection = s1.filterDate(
    monthStart,
    monthEnd
  );

  var imageCount = monthlyCollection.size();

  // Monthly median composite
  var monthlyImage = ee.Image(
    ee.Algorithms.If(
      imageCount.gt(0),
      monthlyCollection.median(),
      emptyImage
    )
  );

  var vv = monthlyImage.select('VV');
  var vh = monthlyImage.select('VH');

  // VH/VV ratio in linear units
  var ratio = vh.divide(vv)
    .updateMask(vv.gt(0).and(vh.gt(0)))
    .rename('VH_VV');

  // Convert backscatter to decibels
  var vvDb = vv.log10()
    .multiply(10)
    .updateMask(vv.gt(0))
    .rename('VV_dB');

  var vhDb = vh.log10()
    .multiply(10)
    .updateMask(vh.gt(0))
    .rename('VH_dB');

  // Combine all radar indicators
  var radarImage = ee.Image.cat([
    vv.rename('VV'),
    vh.rename('VH'),
    ratio,
    vvDb,
    vhDb
  ]);

  // Farm-level mean and valid pixel counts
  var reduced = radarImage.reduceRegions({

    collection: farms,

    reducer: ee.Reducer.mean().combine({

      reducer2: ee.Reducer.count(),

      sharedInputs: true

    }),

    scale: 10,

    tileScale: 4

  });

  // Attach monthly information to each farm
  var output = reduced.map(function(feature) {

    var vvCount = ee.Number(
      ee.Algorithms.If(
        ee.Algorithms.IsEqual(
          feature.get('VV_count'),
          null
        ),
        0,
        feature.get('VV_count')
      )
    );

    var vhCount = ee.Number(
      ee.Algorithms.If(
        ee.Algorithms.IsEqual(
          feature.get('VH_count'),
          null
        ),
        0,
        feature.get('VH_count')
      )
    );

    var missingFlag = ee.Number(
      ee.Algorithms.If(
        imageCount.eq(0)
          .or(vvCount.eq(0))
          .or(vhCount.eq(0)),
        1,
        0
      )
    );

    return feature.set({

      'date': monthStart.format('YYYY-MM'),

      'year': monthStart.get('year'),

      'month': monthStart.get('month'),

      'orbit_pass': PASS,

      'relative_orbit': ORBIT,

      'n_images': imageCount,

      'missing_flag': missingFlag

    });

  });

  return output;

});


// =============================================================
// STEP 7: MERGE MONTHLY RESULTS
// =============================================================

var radarTimeSeries = ee.FeatureCollection(
  monthlyTables
).flatten();

print(
  'TOTAL FARM-MONTH RECORDS:',
  radarTimeSeries.size()
);

print(
  'SAMPLE RADAR RECORD:',
  radarTimeSeries.first()
);


// =============================================================
// STEP 8: CHECK MISSING DATA
// =============================================================

var missingRecords = radarTimeSeries.filter(
  ee.Filter.eq('missing_flag', 1)
);

print(
  'MISSING FARM-MONTH RECORDS:',
  missingRecords.size()
);

print(
  'MISSING DATA EXAMPLES:',
  missingRecords.limit(20)
);


// =============================================================
// STEP 9: EXPORT CSV TO GOOGLE DRIVE
// =============================================================

Export.table.toDrive({

  collection: radarTimeSeries,

  description: 'AGE418_Sentinel1_Radar',

  folder: 'AGE418_Mvomero_Results',

  fileNamePrefix: 'AGE418_Sentinel1_Radar',

  fileFormat: 'CSV'

});

print('====================================');

print('SENTINEL-1 EXPORT TASK CREATED');

print('OPEN TASKS AND CLICK RUN');

print('====================================');
