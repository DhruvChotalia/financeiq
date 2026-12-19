"""
Data preparation pipeline — runs once to generate all processed CSVs
from fraudTrain.csv + fraudTest.csv.

Produces:
  data/processed/overall_kpis.csv
  data/processed/category_kpis.csv
  data/processed/hourly_kpis.csv
  data/processed/model_summary.csv
  data/processed/shap_feature_importance.csv
  data/processed/transactions_sample.csv   (500 rows for demo UI)
"""

import pandas as pd
import numpy as np
from pathlib import Path
import json

RAW_DIR = Path(__file__).parent / "raw"
OUT_DIR = Path(__file__).parent / "processed"
OUT_DIR.mkdir(exist_ok=True)

# ── 1. Load data ──────────────────────────────────────────────────────────────
print("Loading data...")
train = pd.read_csv(RAW_DIR / "fraudTrain.csv")
test  = pd.read_csv(RAW_DIR / "fraudTest.csv")
df    = pd.concat([train, test], ignore_index=True)

df["trans_date_trans_time"] = pd.to_datetime(df["trans_date_trans_time"])
df["hour"]       = df["trans_date_trans_time"].dt.hour
df["year"]       = df["trans_date_trans_time"].dt.year
df["is_weekend"] = df["trans_date_trans_time"].dt.day_of_week.isin([5, 6]).astype(int)

# geo distance (Haversine approximation)
def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371
    phi1, phi2 = np.radians(lat1), np.radians(lat2)
    dphi  = np.radians(lat2 - lat1)
    dlam  = np.radians(lon2 - lon1)
    a = np.sin(dphi/2)**2 + np.cos(phi1)*np.cos(phi2)*np.sin(dlam/2)**2
    return R * 2 * np.arctan2(np.sqrt(a), np.sqrt(1 - a))

df["geo_distance"] = haversine_km(df["lat"], df["long"], df["merch_lat"], df["merch_long"])

print(f"Total rows: {len(df):,}")

# ── 2. Overall KPIs ───────────────────────────────────────────────────────────
overall = pd.DataFrame([{
    "total_transactions":    len(df),
    "total_fraud_count":     int(df["is_fraud"].sum()),
    "overall_fraud_rate_pct": round(df["is_fraud"].mean() * 100, 3),
    "total_fraud_losses_usd": round(df.loc[df["is_fraud"]==1, "amt"].sum(), 2),
    "avg_fraud_txn_usd":      round(df.loc[df["is_fraud"]==1, "amt"].mean(), 2),
    "avg_legit_txn_usd":      round(df.loc[df["is_fraud"]==0, "amt"].mean(), 2),
}])
overall.to_csv(OUT_DIR / "overall_kpis.csv", index=False)
print("overall_kpis.csv saved")

# ── 3. Category KPIs ──────────────────────────────────────────────────────────
cat = (
    df.groupby("category")
    .agg(
        total_txns=("is_fraud", "count"),
        fraud_count=("is_fraud", "sum"),
        fraud_losses_usd=("amt", lambda x: round(x[df.loc[x.index,"is_fraud"]==1].sum(), 2)),
    )
    .reset_index()
)
cat["fraud_rate_pct"] = round(cat["fraud_count"] / cat["total_txns"] * 100, 2)
cat = cat.sort_values("fraud_losses_usd", ascending=False)
cat.to_csv(OUT_DIR / "category_kpis.csv", index=False)
print("category_kpis.csv saved")

# ── 4. Hourly KPIs ────────────────────────────────────────────────────────────
hourly = (
    df.groupby("hour")
    .agg(
        total_txns=("is_fraud", "count"),
        fraud_count=("is_fraud", "sum"),
    )
    .reset_index()
)
hourly["fraud_rate_pct"] = round(hourly["fraud_count"] / hourly["total_txns"] * 100, 2)
hourly = hourly.sort_values("fraud_rate_pct", ascending=False)
hourly.to_csv(OUT_DIR / "hourly_kpis.csv", index=False)
print("hourly_kpis.csv saved")

# ── 5. Historical vs current KPIs (2019 vs 2020) ─────────────────────────────
def period_kpis(frame):
    fraud = frame[frame["is_fraud"] == 1]
    return {
        "fraud_rate_pct":      round(frame["is_fraud"].mean() * 100, 3),
        "fraud_loss_per_txn":  round(fraud["amt"].sum() / len(frame), 4),
        "avg_fraud_amt":       round(fraud["amt"].mean(), 2),
    }

historical = period_kpis(df[df["year"] == 2019])
current    = period_kpis(df[df["year"] == 2020])
pd.DataFrame([historical]).to_csv(OUT_DIR / "historical_kpis.csv", index=False)
pd.DataFrame([current]).to_csv(OUT_DIR / "current_kpis.csv", index=False)
print("historical/current_kpis.csv saved")

# ── 6. Train GBT model + compute SHAP ────────────────────────────────────────
print("Training GBT model...")
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score
import shap

FEATURES = ["amt", "hour", "city_pop", "geo_distance", "is_weekend"]

# encode gender + category
df["gender_enc"] = (df["gender"] == "M").astype(int)
cat_map = {c: i for i, c in enumerate(df["category"].unique())}
df["category_enc"] = df["category"].map(cat_map)
json.dump(cat_map, open(OUT_DIR / "category_map.json", "w"))

MODEL_FEATURES = FEATURES + ["gender_enc", "category_enc"]
X = df[MODEL_FEATURES].fillna(0)
y = df["is_fraud"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

model = GradientBoostingClassifier(
    n_estimators=100, max_depth=4, learning_rate=0.1, random_state=42
)
model.fit(X_train, y_train)

y_prob = model.predict_proba(X_test)[:, 1]
auc    = round(roc_auc_score(y_test, y_prob), 4)
print(f"AUC-ROC: {auc}")

# optimal threshold (cost-based: FN costs 10x FP)
thresholds = np.arange(0.1, 0.9, 0.01)
costs = []
for t in thresholds:
    pred = (y_prob >= t).astype(int)
    fn   = ((pred == 0) & (y_test == 1)).sum()
    fp   = ((pred == 1) & (y_test == 0)).sum()
    costs.append(fn * 10 + fp)
opt_thresh = round(thresholds[np.argmin(costs)], 2)

y_pred_opt = (y_prob >= opt_thresh).astype(int)
recall     = round(y_test[y_test==1].shape[0] and
                   ((y_pred_opt == 1) & (y_test == 1)).sum() / y_test.sum(), 4)
fp_count   = int(((y_pred_opt == 1) & (y_test == 0)).sum())

model_summary = pd.DataFrame([{
    "auc_roc":           auc,
    "optimal_threshold": opt_thresh,
    "recall":            recall,
    "false_declines":    fp_count,
    "total_cost":        round(min(costs), 2),
}])
model_summary.to_csv(OUT_DIR / "model_summary.csv", index=False)
print("model_summary.csv saved")

# SHAP
print("Computing SHAP values (this takes ~1 min)...")
explainer  = shap.TreeExplainer(model)
shap_vals  = explainer.shap_values(X_test.sample(500, random_state=42))
feat_names = ["Transaction Amount ($)", "Hour of Day", "City Population",
              "Customer–Merchant Distance", "Is Weekend", "Gender", "Merchant Category"]
shap_importance = pd.DataFrame({
    "feature":    feat_names,
    "mean_shap":  np.abs(shap_vals).mean(axis=0).round(4),
}).sort_values("mean_shap", ascending=False)
shap_importance.to_csv(OUT_DIR / "shap_feature_importance.csv", index=False)
print("shap_feature_importance.csv saved")

# Save model + explainer for the transaction explainer endpoint
import joblib
joblib.dump(model,     OUT_DIR / "gbt_model.pkl")
joblib.dump(explainer, OUT_DIR / "shap_explainer.pkl")
json.dump(MODEL_FEATURES, open(OUT_DIR / "model_features.json", "w"))
print("model artifacts saved")

# ── 7. Transaction sample for UI demo ────────────────────────────────────────
# Stratified sample: ~50 fraud + ~450 non-fraud for balanced training
fraud_rows    = df[df["is_fraud"] == 1].sample(min(50, (df["is_fraud"]==1).sum()), random_state=42)
non_fraud_rows = df[df["is_fraud"] == 0].sample(450, random_state=42)
sample = pd.concat([fraud_rows, non_fraud_rows]).sample(frac=1, random_state=42)[
    ["trans_num", "amt", "hour", "category", "geo_distance", "city_pop",
     "gender", "is_fraud", "is_weekend", "trans_date_trans_time"]
].copy()
# add fraud probability from model
sample_X = sample.copy()
sample_X["gender_enc"]   = (sample_X["gender"] == "M").astype(int)
sample_X["category_enc"] = sample_X["category"].map(cat_map)
sample["fraud_prob"] = model.predict_proba(sample_X[MODEL_FEATURES].fillna(0))[:, 1].round(4)
sample.to_csv(OUT_DIR / "transactions_sample.csv", index=False)
print("transactions_sample.csv saved")

print("\nAll data ready. Run the backend.")
