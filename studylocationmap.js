/************************************************************
 AGE 418 – Mvomero Precision Agriculture
 STEP 1: STUDY AREA LOCATION MAP
 Study Area: Mvomero District, Morogoro, Tanzania
 Farms: F01–F06
************************************************************/

// ==========================================================
// 1. LOAD FARM BOUNDARIES
// ==========================================================

var farms = ee.FeatureCollection(
  'projects/age418-mvomero-2026/assets/AGE418_Farms_GEE'
);

print('FARM BOUNDARIES:', farms);
print('TOTAL FARMS:', farms.size());
print('FARM IDs:', farms.aggregate_array('Farm_ID').distinct());

// ==========================================================
// 2. LOAD ADMINISTRATIVE BOUNDARIES
// FAO GAUL LEVEL 0, 1 AND 2
// ==========================================================

var gaul0 = ee.FeatureCollection(
  'FAO/GAUL/2015/level0'
);

var gaul1 = ee.FeatureCollection(
  'FAO/GAUL/2015/level1'
);

var gaul2 = ee.FeatureCollection(
  'FAO/GAUL/2015/level2'
);

// Tanzania
var tanzania = gaul0.filter(
  ee.Filter.eq('ADM0_NAME', 'United Republic of Tanzania')
);

// Morogoro Region
var morogoro = gaul1
  .filter(ee.Filter.eq('ADM0_NAME', 'United Republic of Tanzania'))
  .filter(ee.Filter.eq('ADM1_NAME', 'Morogoro'));

// Mvomero District
var mvomero = gaul2
  .filter(ee.Filter.eq('ADM0_NAME', 'United Republic of Tanzania'))
  .filter(ee.Filter.eq('ADM1_NAME', 'Morogoro'))
  .filter(ee.Filter.stringContains('ADM2_NAME', 'Mvomero'));

print('TANZANIA:', tanzania.size());
print('MOROGORO REGION:', morogoro.size());
print('MVOMERO DISTRICT:', mvomero.size());

// ==========================================================
// 3. MAP DISPLAY
// ==========================================================

Map.setOptions('HYBRID');

Map.centerObject(farms, 10);

// Tanzania
Map.addLayer(
  tanzania.style({
    color: 'FFFFFF',
    fillColor: '00000000',
    width: 2
  }),
  {},
  '01 – Tanzania Boundary',
  false
);

// Morogoro
Map.addLayer(
  morogoro.style({
    color: 'FFFF00',
    fillColor: 'FFFF0010',
    width: 2
  }),
  {},
  '02 – Morogoro Region',
  false
);

// Mvomero
Map.addLayer(
  mvomero.style({
    color: 'FF0000',
    fillColor: 'FF000020',
    width: 3
  }),
  {},
  '03 – Mvomero District',
  true
);

// Farm boundaries
Map.addLayer(
  farms.style({
    color: '00FFFF',
    fillColor: '00FFFF20',
    width: 2
  }),
  {},
  '04 – Farm Boundaries F01–F06',
  true
);

// ==========================================================
// 4. FARM LABELS
// ==========================================================

var farmLabels = farms.map(function(feature) {
  var center = feature.geometry().centroid(1);

  return ee.Feature(center, {
    Farm_ID: feature.get('Farm_ID'),
    Ward: feature.get('Ward')
  });
});

Map.addLayer(
  farmLabels,
  {color: 'FFFFFF'},
  '05 – Farm Locations',
  true
);

// ==========================================================
// 5. STUDY AREA INFORMATION
// ==========================================================

print('STUDY AREA:', 'Mvomero District, Morogoro, Tanzania');
print('STUDY WARDS:', ['Mtibwa', 'Dakawa', 'Mvomero']);
print('FARM DISTRIBUTION:', farms.aggregate_histogram('Ward'));

// ==========================================================
// 6. EXPORT STUDY AREA MAP
// ==========================================================

var studyArea = farms.geometry().bounds();

Export.image.toDrive({
  image: ee.Image().byte().paint({
    featureCollection: farms,
    color: 1
  }),
  description: 'AGE418_Step1_Study_Area_Map',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Step1_Study_Area_Map',
  region: studyArea,
  scale: 10,
  maxPixels: 1e13
});

print('STEP 1 COMPLETED – CHECK MAP AND EXPORT TASK.');



  