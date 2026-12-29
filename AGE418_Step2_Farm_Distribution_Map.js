
/************************************************************
 AGE 418 – MVOMERO PRECISION AGRICULTURE
 STEP 2: FARM DISTRIBUTION MAP

 Study Area: Mvomero District, Morogoro, Tanzania
 Wards: Mtibwa, Dakawa and Mvomero
 Farms: F01–F06
************************************************************/

// ==========================================================
// 1. LOAD FARM BOUNDARIES
// ==========================================================

var farms = ee.FeatureCollection(
  'projects/age418-mvomero-2026/assets/AGE418_Farms_GEE'
);

print('FARM DATA:', farms);
print('TOTAL FARMS:', farms.size());

// ==========================================================
// 2. CHECK FARM IDs AND WARD DISTRIBUTION
// ==========================================================

print('FARM IDs:',
  farms.aggregate_array('Farm_ID').distinct().sort()
);

print('FARM DISTRIBUTION BY WARD:',
  farms.aggregate_histogram('Ward')
);

// Prepare farm information table
var farmInformation = farms.map(function(feature) {
  return ee.Feature(null, {
    Farm_ID: feature.get('Farm_ID'),
    Ward: feature.get('Ward'),
    Area_ha: feature.get('Area_ha'),
    Area_acres: feature.get('Area_acres')
  });
});

print('FARM INFORMATION TABLE:', farmInformation);

// ==========================================================
// 3. SEPARATE FARMS BY WARD
// ==========================================================

var mtibwaFarms = farms.filter(
  ee.Filter.eq('Ward', 'Mtibwa')
);

var dakawaFarms = farms.filter(
  ee.Filter.eq('Ward', 'Dakawa')
);

var mvomeroFarms = farms.filter(
  ee.Filter.eq('Ward', 'Mvomero')
);

print('MTIBWA FARMS:', mtibwaFarms.size());
print('DAKAWA FARMS:', dakawaFarms.size());
print('MVOMERO FARMS:', mvomeroFarms.size());

// ==========================================================
// 4. MAP DISPLAY
// ==========================================================

Map.setOptions('HYBRID');
Map.centerObject(farms, 12);

// Mtibwa – Red
Map.addLayer(
  mtibwaFarms.style({
    color: 'FF0000',
    fillColor: 'FF000040',
    width: 3
  }),
  {},
  '01 – Mtibwa Farms',
  true
);

// Dakawa – Yellow
Map.addLayer(
  dakawaFarms.style({
    color: 'FFFF00',
    fillColor: 'FFFF0040',
    width: 3
  }),
  {},
  '02 – Dakawa Farms',
  true
);

// Mvomero – Cyan
Map.addLayer(
  mvomeroFarms.style({
    color: '00FFFF',
    fillColor: '00FFFF40',
    width: 3
  }),
  {},
  '03 – Mvomero Farms',
  true
);

// ==========================================================
// 5. FARM CENTROID LOCATIONS
// ==========================================================

var farmCentroids = farms.map(function(feature) {
  var centroid = feature.geometry().centroid(1);

  return ee.Feature(centroid, {
    Farm_ID: feature.get('Farm_ID'),
    Ward: feature.get('Ward')
  });
});

// Centroid points
Map.addLayer(
  farmCentroids.filter(ee.Filter.eq('Ward', 'Mtibwa')),
  {color: 'FF0000', pointSize: 7},
  '04 – Mtibwa Farm Locations',
  true
);

Map.addLayer(
  farmCentroids.filter(ee.Filter.eq('Ward', 'Dakawa')),
  {color: 'FFFF00', pointSize: 7},
  '05 – Dakawa Farm Locations',
  true
);

Map.addLayer(
  farmCentroids.filter(ee.Filter.eq('Ward', 'Mvomero')),
  {color: '00FFFF', pointSize: 7},
  '06 – Mvomero Farm Locations',
  true
);

// ==========================================================
// 6. MAP LEGEND
// ==========================================================

var legend = ui.Panel({
  style: {
    position: 'bottom-left',
    padding: '10px',
    width: '190px'
  }
});

legend.add(ui.Label({
  value: 'FARM DISTRIBUTION MAP',
  style: {
    fontWeight: 'bold',
    fontSize: '13px',
    margin: '0 0 8px 0'
  }
}));

function addLegendItem(color, name) {
  var colorBox = ui.Label('', {
    backgroundColor: '#' + color,
    padding: '8px',
    margin: '0 8px 5px 0'
  });

  var description = ui.Label(name, {
    margin: '0 0 5px 0'
  });

  legend.add(ui.Panel({
    widgets: [colorBox, description],
    layout: ui.Panel.Layout.Flow('horizontal')
  }));
}

addLegendItem('FF0000', 'Mtibwa – Farms');
addLegendItem('FFFF00', 'Dakawa – Farms');
addLegendItem('00FFFF', 'Mvomero – Farms');

Map.add(legend);

// ==========================================================
// 7. EXPORT FARM DISTRIBUTION DATA
// ==========================================================

// Export farm polygons as Shapefile
Export.table.toDrive({
  collection: farms,
  description: 'AGE418_Step2_Farm_Distribution',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Step2_Farm_Distribution',
  fileFormat: 'SHP'
});

// Export farm centroid locations as CSV
Export.table.toDrive({
  collection: farmCentroids,
  description: 'AGE418_Step2_Farm_Centroids',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Step2_Farm_Centroids',
  fileFormat: 'CSV',
  selectors: ['Farm_ID', 'Ward', '.geo']
});

// ==========================================================
// 8. COMPLETION CHECK
// ==========================================================

print('------------------------------------');
print('STEP 2: FARM DISTRIBUTION MAP');
print('TOTAL FARMS:', farms.size());
print('MTIBWA:', mtibwaFarms.size());
print('DAKAWA:', dakawaFarms.size());
print('MVOMERO:', mvomeroFarms.size());
print('STEP 2 COMPLETED – CHECK MAP AND TASKS.');
print('------------------------------------');
