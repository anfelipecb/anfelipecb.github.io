---
label: Projects · Geospatial and visualization
url: /projects/
---

## conflict-ml | ML and satellite imagery for conflict prediction in Africa
Project page: /projects/3_project/. Predicts violent conflict across Africa on 50km by 50km grid cells, 2019 to 2023 (34,015 grid-year observations). Integrates UCDP conflict events, ERA5 climate reanalysis, Meta Relative Wealth Index, Hansen forest change, and NASA VIIRS nighttime lights, processed with Google Earth Engine, GeoPandas, Rasterio, and Parquet. Models: ElasticNet logistic regression, KNN, random forest (500 trees), a PyTorch neural network, and a weighted conservative ensemble. The ensemble reached 92.3% accuracy, 0.929 ROC AUC, 72.3% recall and 52.0% precision on the conflict class. Class imbalance (92% non-conflict) handled with SMOTE and 5-fold stratified cross-validation. Historical conflict was the dominant feature (0.40+ importance), followed by climate stressors and wealth and nighttime lights. Public repo and live site.

## roots-removals | From Roots to Removals: migration and deportation visualization (award winner)
Project page: /projects/0_project/. Winner of the UChicago Mind Bytes Data Visualization Challenge. A scrollytelling story on U.S. immigration enforcement, from historical immigration (1850 to 2024) to ICE arrests, detentions, and removals (September 2023 to July 2025, FOIA records via the Deportation Data Project). Components: an animated historical timeline, a D3-Sankey deportation pipeline, a monthly enforcement timeline, a MapLibre GL removal-flows map with particle animations, and a detention-transfer network. He built the whole Python ETL pipeline (cleaning, cached geocoding, flow aggregation, Parquet, JSON outputs) and the frontend (D3 v7, MapLibre GL, Scrollama, Turf.js) solo. Public repo, live on GitHub Pages.

## climate-heat | Heat, Households, and Human Development
Project page: /projects/1_project/. Interactive D3 data story (2025) on how rising temperatures affect parenting and early childhood development, with Jorge Cuartas as lead researcher and Andrés as data scientist and visualization developer. Links ERA5-Land climate grids (about 0.1 degree, 1950 to present) to UNICEF MICS household surveys from 6 countries (about 21,000 children, about 3,600 geographic clusters), a pipeline over 250+ GB of climate data. Heat impacts concentrate among poorer, urban, and water and sanitation-poor households. The pipeline supports two peer-reviewed papers (Psychology of Violence 2025; Journal of Child Psychology and Psychiatry 2025).

## green-space | Green Space Accessibility for Affordable Housing (Chicago)
Project page: /projects/2_project/. Team course project (2025, with Begum Akkas, Evan Fantozzi, and Grace Kluender). An Accessibility Index combining park ratings, size, and proximity to affordable housing buildings in Chicago, shown in a Python Dash dashboard and Kepler.gl maps. Andrés designed the pipeline architecture joining City of Chicago affordable housing data, OpenStreetMap parks (OSMnx), Yelp and Google Places ratings, and ACS census tracts, and the pytest suite.
