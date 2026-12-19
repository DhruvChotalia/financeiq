"""
Capability 2 — Transaction Explainer
Takes a transaction + computes SHAP contributions on the fly → plain English explanation.
"""

import json
import numpy as np
import pandas as pd
import anthropic
from app.config import settings
from app.data.loader import (
    get_model,
    get_model_features, get_category_map,
)

FEATURE_DISPLAY_NAMES = {
    "amt":           "Transaction Amount ($)",
    "hour":          "Hour of Day",
    "city_pop":      "City Population",
    "geo_distance":  "Customer–Merchant Distance",
    "is_weekend":    "Is Weekend",
    "gender_enc":    "Gender",
    "category_enc":  "Merchant Category",
}


def compute_shap_for_transaction(txn: dict) -> tuple[float, dict]:
    """Returns (fraud_prob, feature_contributions_dict) using perturbation-based importance."""
    cat_map  = get_category_map()
    features = get_model_features()
    model    = get_model()

    row = {
        "amt":          txn["amt"],
        "hour":         txn["hour"],
        "city_pop":     txn.get("city_pop", 50000),
        "geo_distance": txn.get("geo_distance", 0.0),
        "is_weekend":   txn.get("is_weekend", 0),
        "gender_enc":   1 if txn.get("gender", "M") == "M" else 0,
        "category_enc": cat_map.get(txn.get("category", "misc_net"), 0),
    }

    X = pd.DataFrame([row])[features]
    fraud_prob = float(model.predict_proba(X)[0][1])

    # Baseline: median values for each feature
    medians = {"amt": 50.0, "hour": 13, "city_pop": 150000,
               "geo_distance": 20.0, "is_weekend": 0, "gender_enc": 1, "category_enc": 5}
    baseline_row = {f: medians.get(f, 0) for f in features}
    baseline_prob = float(model.predict_proba(pd.DataFrame([baseline_row])[features])[0][1])

    contributions = {}
    for feat in features:
        perturbed = baseline_row.copy()
        perturbed[feat] = row[feat]
        p = float(model.predict_proba(pd.DataFrame([perturbed])[features])[0][1])
        contributions[FEATURE_DISPLAY_NAMES.get(feat, feat)] = round(p - baseline_prob, 4)

    return fraud_prob, contributions


def explain_transaction(txn: dict) -> dict:
    fraud_prob, shap_contributions = compute_shap_for_transaction(txn)

    sorted_feats = sorted(shap_contributions.items(), key=lambda x: abs(x[1]), reverse=True)
    top_drivers  = sorted_feats[:4]
    fraud_factors = [(f, v) for f, v in top_drivers if v > 0]
    legit_factors = [(f, v) for f, v in top_drivers if v < 0]

    decision = "FLAGGED FOR REVIEW" if fraud_prob >= 0.60 else "APPROVED"

    prompt = f"""You are a fraud analyst at a Canadian bank explaining a transaction decision
to a colleague in plain, professional English. Be specific about which factors mattered.
Keep it to 3–4 sentences. Do not use bullet points.

TRANSACTION DETAILS:
- Amount: ${txn['amt']:.2f}
- Hour: {txn['hour']}:00
- Merchant category: {txn.get('category', 'unknown')}
- Customer-merchant distance: {txn.get('geo_distance', 0):.1f} km
- Model fraud probability: {fraud_prob:.1%}
- Decision: {decision}

FACTORS THAT INCREASED FRAUD SCORE:
{json.dumps([{{"feature": f, "shap_contribution": v}} for f, v in fraud_factors], indent=2)}

FACTORS THAT DECREASED FRAUD SCORE (toward legitimate):
{json.dumps([{{"feature": f, "shap_contribution": v}} for f, v in legit_factors], indent=2)}

Explain in 3–4 sentences why this transaction received this score.
"""

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.model,
        max_tokens=200,
        messages=[{"role": "user", "content": prompt}],
    )

    return {
        "trans_num":   txn.get("trans_num", "unknown"),
        "fraud_prob":  round(fraud_prob, 4),
        "decision":    decision,
        "explanation": response.content[0].text,
        "shap_contributions": shap_contributions,
        "model_used":  settings.model,
        "tokens_used": response.usage.input_tokens + response.usage.output_tokens,
    }
