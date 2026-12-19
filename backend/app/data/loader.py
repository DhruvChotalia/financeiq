"""
Loads pre-computed CSVs once at startup and caches them in memory.
Replaces Databricks spark.sql() with local pandas reads.
"""

import pandas as pd
import joblib
import json
from functools import lru_cache
from pathlib import Path

from app.config import settings


@lru_cache(maxsize=1)
def get_overall_kpis() -> dict:
    return pd.read_csv(settings.data_dir / "overall_kpis.csv").iloc[0].to_dict()


@lru_cache(maxsize=1)
def get_category_kpis() -> pd.DataFrame:
    return pd.read_csv(settings.data_dir / "category_kpis.csv")


@lru_cache(maxsize=1)
def get_hourly_kpis() -> pd.DataFrame:
    return pd.read_csv(settings.data_dir / "hourly_kpis.csv")


@lru_cache(maxsize=1)
def get_model_summary() -> dict:
    return pd.read_csv(settings.data_dir / "model_summary.csv").iloc[0].to_dict()


@lru_cache(maxsize=1)
def get_shap_importance() -> pd.DataFrame:
    return pd.read_csv(settings.data_dir / "shap_feature_importance.csv")


@lru_cache(maxsize=1)
def get_historical_kpis() -> dict:
    return pd.read_csv(settings.data_dir / "historical_kpis.csv").iloc[0].to_dict()


@lru_cache(maxsize=1)
def get_current_kpis() -> dict:
    return pd.read_csv(settings.data_dir / "current_kpis.csv").iloc[0].to_dict()


@lru_cache(maxsize=1)
def get_transactions_sample() -> pd.DataFrame:
    return pd.read_csv(settings.data_dir / "transactions_sample.csv")


@lru_cache(maxsize=1)
def get_model():
    return joblib.load(settings.data_dir / "gbt_model.pkl")


@lru_cache(maxsize=1)
def get_shap_explainer():
    import shap
    model = get_model()
    return shap.TreeExplainer(model)


@lru_cache(maxsize=1)
def get_model_features() -> list[str]:
    with open(settings.data_dir / "model_features.json") as f:
        return json.load(f)


@lru_cache(maxsize=1)
def get_category_map() -> dict:
    with open(settings.data_dir / "category_map.json") as f:
        return json.load(f)
