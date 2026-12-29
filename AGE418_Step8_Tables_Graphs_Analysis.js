

/***************************************************************
 AGE 418 - MVOMERO FARM-LEVEL ANALYSIS
 TABLES AND TEMPORAL GRAPHS
 Period: 2021-2025
 Farms: F01-F06
 Seasons: Masika and Vuli

 Data source: AGE418_Step7_Master_Analysis
 Output: CSV tables and Console graphs
****************************************************************/


// =============================================================
// 1. LOAD MASTER DATA
// =============================================================

var master = ee.FeatureCollection(
  'projects/age418-mvomero-2026/assets/AGE418_Step7_Master_Analysis'
);

var farms = ['F01', 'F02', 'F03', 'F04', 'F05', 'F06'];
var years = [2021, 2022, 2023, 2024, 2025];
var seasons = ['Masika', 'Vuli'];

print('MASTER DATA:', master);
print('TOTAL RECORDS:', master.size());


// =============================================================
// 2. CHECK AVAILABLE COLUMNS
// =============================================================

var columns = master.first().propertyNames().getInfo();

print('AVAILABLE COLUMNS:', columns);

function hasColumn(name) {
  return columns.indexOf(name) !== -1;
}


// Sentinel-2 indices
var s2Candidates = [
  'NDVI_mean',
  'EVI_mean',
  'SAVI_mean',
  'MSAVI2_mean',
  'GNDVI_mean',
  'NDRE_mean',
  'CIre_mean',
  'NDMI_mean'
];

var s2Indices = s2Candidates.filter(hasColumn);


// Sentinel-1 variables
var s1Candidates = [
  'S1_VV_mean',
  'S1_VH_mean',
  'S1_VV_dB_mean',
  'S1_VH_dB_mean',
  'S1_VV_VH_mean',
  'S1_VH_VV_mean',
  'S1_RVI_mean'
];

var s1Indices = s1Candidates.filter(hasColumn);


// CHIRPS
var chirpsField = 'CHIRPS_rainfall_mm';

print('AVAILABLE SENTINEL-2 INDICES:', s2Indices);
print('AVAILABLE SENTINEL-1 VARIABLES:', s1Indices);
print('CHIRPS COLUMN EXISTS:', hasColumn(chirpsField));

print('FARM IDs:', master.aggregate_array('Farm_ID').distinct());
print('YEARS:', master.aggregate_array('year').distinct());
print('SEASONS:', master.aggregate_array('season').distinct());


// =============================================================
// 3. DATA QUALITY AND MISSING VALUES
// =============================================================

var allVariables = s2Indices.concat(s1Indices);

if (hasColumn(chirpsField)) {
  allVariables.push(chirpsField);
}

var qualityTable = ee.FeatureCollection(
  allVariables.map(function(variable) {

    var valid = master.filter(
      ee.Filter.notNull([variable])
    );

    return ee.Feature(null, {
      Variable: variable,
      Total_records: master.size(),
      Valid_records: valid.size(),
      Missing_records: master.size().subtract(valid.size())
    });

  })
);

print('DATA QUALITY TABLE:', qualityTable);

Export.table.toDrive({
  collection: qualityTable,
  description: 'AGE418_Data_Quality',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Data_Quality',
  fileFormat: 'CSV'
});


// =============================================================
// 4. FARM x YEAR x SEASON COMPARISON TABLE
// =============================================================

var comparisonFields = [
  'Farm_ID',
  'Farm_Name',
  'Ward',
  'year',
  'season'
].filter(hasColumn);

var comparisonTable = master.select(
  comparisonFields.concat(allVariables)
);

print('FARM YEAR SEASON COMPARISON:', comparisonTable);

Export.table.toDrive({
  collection: comparisonTable,
  description: 'AGE418_Farm_Year_Season_Comparison',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Farm_Year_Season_Comparison',
  fileFormat: 'CSV'
});


// =============================================================
// 5. FUNCTION FOR SEASONAL STATISTICS
// =============================================================

function createSeasonalStatistics(variable) {

  var output = [];

  years.forEach(function(year) {

    seasons.forEach(function(season) {

      var subset = master
        .filter(ee.Filter.eq('year', year))
        .filter(ee.Filter.eq('season', season))
        .filter(ee.Filter.notNull([variable]));

      var count = subset.size();

      output.push(
        ee.Feature(null, {

          Variable: variable,
          Year: year,
          Season: season,

          Mean: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_mean(variable),
            null
          ),

          Minimum: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_min(variable),
            null
          ),

          Maximum: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_max(variable),
            null
          ),

          SD: ee.Algorithms.If(
            count.gt(1),
            subset.aggregate_total_sd(variable),
            null
          ),

          Records: count

        })
      );

    });

  });

  return ee.FeatureCollection(output);
}


// =============================================================
// 6. SENTINEL-2 TABLES AND GRAPHS
// =============================================================

var s2Statistics = ee.FeatureCollection([]);

s2Indices.forEach(function(index) {

  var stats = createSeasonalStatistics(index);

  s2Statistics = s2Statistics.merge(stats);

  var chartData = stats.filter(
    ee.Filter.notNull(['Mean'])
  );

  var chart = ui.Chart.feature.groups({

    features: chartData,
    xProperty: 'Year',
    yProperty: 'Mean',
    seriesProperty: 'Season'

  })
  .setChartType('LineChart')
  .setOptions({

    title: index + ' - Seasonal Temporal Trend (2021-2025)',

    hAxis: {
      title: 'Year',
      format: '####'
    },

    vAxis: {
      title: index
    },

    lineWidth: 2,
    pointSize: 5,

    legend: {
      position: 'bottom'
    }

  });

  print(index + ' TEMPORAL GRAPH:', chart);

});

print('SENTINEL-2 SEASONAL STATISTICS:', s2Statistics);

Export.table.toDrive({
  collection: s2Statistics,
  description: 'AGE418_Sentinel2_Seasonal_Statistics',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Sentinel2_Seasonal_Statistics',
  fileFormat: 'CSV'
});


// =============================================================
// 7. SENTINEL-1 TABLES AND GRAPHS
// =============================================================

var s1Statistics = ee.FeatureCollection([]);

s1Indices.forEach(function(index) {

  var stats = createSeasonalStatistics(index);

  s1Statistics = s1Statistics.merge(stats);

  var chartData = stats.filter(
    ee.Filter.notNull(['Mean'])
  );

  var chart = ui.Chart.feature.groups({

    features: chartData,
    xProperty: 'Year',
    yProperty: 'Mean',
    seriesProperty: 'Season'

  })
  .setChartType('LineChart')
  .setOptions({

    title: index + ' - Seasonal Temporal Trend (2021-2025)',

    hAxis: {
      title: 'Year',
      format: '####'
    },

    vAxis: {
      title: index
    },

    lineWidth: 2,
    pointSize: 5,

    legend: {
      position: 'bottom'
    }

  });

  print(index + ' TEMPORAL GRAPH:', chart);

});

print('SENTINEL-1 SEASONAL STATISTICS:', s1Statistics);

Export.table.toDrive({
  collection: s1Statistics,
  description: 'AGE418_Sentinel1_Seasonal_Statistics',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Sentinel1_Seasonal_Statistics',
  fileFormat: 'CSV'
});


// =============================================================
// 8. CHIRPS RAINFALL TABLE AND GRAPH
// =============================================================

if (hasColumn(chirpsField)) {

  var chirpsValid = master.filter(
    ee.Filter.notNull([chirpsField])
  );

  print('CHIRPS VALID RECORDS:', chirpsValid.size());

  print(
    'CHIRPS MISSING RECORDS:',
    master.size().subtract(chirpsValid.size())
  );

  var chirpsStatistics = createSeasonalStatistics(
    chirpsField
  );

  print('CHIRPS SEASONAL TABLE:', chirpsStatistics);

  var chirpsChartData = chirpsStatistics.filter(
    ee.Filter.notNull(['Mean'])
  );

  if (chirpsValid.size().getInfo() > 0) {

    var rainfallChart = ui.Chart.feature.groups({

      features: chirpsChartData,
      xProperty: 'Year',
      yProperty: 'Mean',
      seriesProperty: 'Season'

    })
    .setChartType('ColumnChart')
    .setOptions({

      title: 'CHIRPS Seasonal Rainfall (2021-2025)',

      hAxis: {
        title: 'Year'
      },

      vAxis: {
        title: 'Rainfall (mm)'
      },

      legend: {
        position: 'bottom'
      }

    });

    print('CHIRPS RAINFALL GRAPH:', rainfallChart);

    Export.table.toDrive({
      collection: chirpsStatistics,
      description: 'AGE418_CHIRPS_Seasonal_Statistics',
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_CHIRPS_Seasonal_Statistics',
      fileFormat: 'CSV'
    });

  } else {

    print(
      'WARNING: CHIRPS column exists but contains no valid values.'
    );

  }

} else {

  print('WARNING: CHIRPS COLUMN NOT FOUND.');

}


// =============================================================
// 9. FARM-LEVEL DESCRIPTIVE STATISTICS
// =============================================================

var farmStatistics = ee.FeatureCollection([]);

allVariables.forEach(function(variable) {

  farms.forEach(function(farm) {

    years.forEach(function(year) {

      seasons.forEach(function(season) {

        var subset = master
          .filter(ee.Filter.eq('Farm_ID', farm))
          .filter(ee.Filter.eq('year', year))
          .filter(ee.Filter.eq('season', season))
          .filter(ee.Filter.notNull([variable]));

        var count = subset.size();

        var feature = ee.Feature(null, {

          Farm_ID: farm,
          Year: year,
          Season: season,
          Variable: variable,

          Mean: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_mean(variable),
            null
          ),

          Minimum: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_min(variable),
            null
          ),

          Maximum: ee.Algorithms.If(
            count.gt(0),
            subset.aggregate_max(variable),
            null
          ),

          SD: ee.Algorithms.If(
            count.gt(1),
            subset.aggregate_total_sd(variable),
            null
          ),

          Records: count

        });

        farmStatistics = farmStatistics.merge(
          ee.FeatureCollection([feature])
        );

      });

    });

  });

});

print('FARM-LEVEL STATISTICS:', farmStatistics.limit(20));

Export.table.toDrive({
  collection: farmStatistics,
  description: 'AGE418_Farm_Level_Statistics',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Farm_Level_Statistics',
  fileFormat: 'CSV'
});


// =============================================================
// 10. PEARSON CORRELATION
// =============================================================

var correlationVariables = s2Indices.concat(s1Indices);

var correlationFeatures = [];

for (var i = 0; i < correlationVariables.length; i++) {

  for (var j = i + 1; j < correlationVariables.length; j++) {

    var x = correlationVariables[i];
    var y = correlationVariables[j];

    var validPairs = master.filter(
      ee.Filter.notNull([x, y])
    );

    var result = validPairs.reduceColumns({

      reducer: ee.Reducer.pearsonsCorrelation(),

      selectors: [x, y]

    });

    correlationFeatures.push(
      ee.Feature(null, {

        Variable_1: x,
        Variable_2: y,

        Pearson_r: result.get('correlation'),
        P_value: result.get('p-value'),

        N: validPairs.size()

      })
    );

  }

}

var correlationTable = ee.FeatureCollection(
  correlationFeatures
);

print('PEARSON CORRELATION TABLE:', correlationTable);

Export.table.toDrive({
  collection: correlationTable,
  description: 'AGE418_Pearson_Correlation',
  folder: 'AGE418_Results',
  fileNamePrefix: 'AGE418_Pearson_Correlation',
  fileFormat: 'CSV'
});


// =============================================================
// 11. FINISH
// =============================================================

print('==============================================');
print('AGE418 TABLES AND GRAPHS SCRIPT COMPLETED');
print('Check Console for temporal graphs.');
print('Check Tasks for CSV exports.');
print('==============================================');