---
label: Project · PRiSMA
url: /projects/10_project/
---

## prisma-overview | PRiSMA: recidivism risk prediction for pretrial detention (2018 to 2022)
Built at the Office of the Attorney General of Colombia to support prosecutors deciding on about 230,000 pretrial detention requests each year. Problem: in 2018, 54.3% of low-risk defendants were requested for detention while 39.3% of high-risk defendants were not, because decisions weighed current offense severity over criminal history. Data: 5,943,122 criminal events (2005 to 2019), of which 994,141 charged events across 744,255 individuals were analyzed, integrating 3 national databases: SPOA (prosecutor case management), SIEDCO (police arrests), and SISIPEC (penitentiary system). Within a 3-person team, Andrés built the initial model and the data pipeline across the three databases, implemented the selective labels correction, developed the XGBoost models, and co-wrote the technical paper. In 2026 he re-estimated it as PRiSMA v3 with new court and prosecutor data.

## prisma-models | PRiSMA: models and results
Four XGBoost models by crime category (general, economic, violent, other), trained in R with caret, 70/30 split and 5-fold cross-validation. AUC: 0.7735 general, 0.8874 economic, 0.7406 violent, 0.7765 other. The highest-risk decile re-offends at 65.23% within 2 years versus 3.57% in the lowest-risk decile. The selective labels problem was addressed with the Kleinberg et al. (2018) contraction method using 1,256 prosecutor severity quintile cells. Feature importance was audited for bias (gender ranked low). Applied to 2018 decisions, the tool could have delivered up to a 25% reduction in recidivism at the same detention rate, or a 36% reduction in detentions (about 9,000 fewer prison spaces a year) at the same crime level. Predictions are decision support, not automated decisions.
