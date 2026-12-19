"""
Capability 1 — Weekly Fraud Brief
Reads KPIs + SHAP importances → Claude generates executive summary.
"""

import json
import anthropic
from app.config import settings
from app.data.loader import (
    get_overall_kpis, get_category_kpis,
    get_hourly_kpis, get_model_summary, get_shap_importance,
)


def build_prompt(overall: dict, categories, hourly, model: dict, shap) -> str:
    top_cats  = categories.head(3).to_dict(orient="records")
    top_hours = hourly.head(3).to_dict(orient="records")
    top_feats = shap.head(4)["feature"].tolist()

    return f"""You are a senior fraud risk analyst at a Canadian bank preparing a weekly briefing
for the Head of Fraud Risk Management. Write a concise, professional 3-paragraph executive summary
based on the data below. Use specific numbers. No bullet points. No headers. No markdown formatting.
No bold text. No asterisks. Plain prose only. Write in the tone of a bank internal memo.

PORTFOLIO OVERVIEW:
- Total transactions: {int(overall['total_transactions']):,}
- Total fraud count: {int(overall['total_fraud_count']):,}
- Overall fraud rate: {overall['overall_fraud_rate_pct']}%
- Total fraud losses: ${overall['total_fraud_losses_usd']:,.2f}
- Average fraud transaction: ${overall['avg_fraud_txn_usd']:,.2f}

TOP RISK CATEGORIES (by fraud loss):
{json.dumps(top_cats, indent=2)}

HIGHEST FRAUD-RATE HOURS:
{json.dumps(top_hours, indent=2)}

DETECTION MODEL PERFORMANCE:
- AUC-ROC: {model['auc_roc']}
- Operating threshold: {model['optimal_threshold']} (cost-optimised)
- Recall (fraud caught): {float(model['recall']) * 100:.1f}%
- False declines: {int(model['false_declines']):,}

TOP SHAP FEATURES DRIVING MODEL DECISIONS:
{', '.join(top_feats)}

Write paragraph 1: overall fraud picture and losses.
Write paragraph 2: key risk concentrations (category, hour).
Write paragraph 3: model performance and recommended actions.
"""


def generate_weekly_brief() -> dict:
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    prompt = build_prompt(
        get_overall_kpis(),
        get_category_kpis(),
        get_hourly_kpis(),
        get_model_summary(),
        get_shap_importance(),
    )

    response = client.messages.create(
        model=settings.model,
        max_tokens=600,
        messages=[{"role": "user", "content": prompt}],
    )

    import re
    text = response.content[0].text
    # Strip any markdown the model adds despite instructions
    text = re.sub(r'^#+\s.*\n?', '', text, flags=re.MULTILINE)
    text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
    text = re.sub(r'\*(.+?)\*', r'\1', text)
    text = text.strip()

    return {
        "brief": text,
        "kpis": {
            "total_transactions": int(get_overall_kpis()["total_transactions"]),
            "total_fraud_count":  int(get_overall_kpis()["total_fraud_count"]),
            "fraud_rate_pct":     get_overall_kpis()["overall_fraud_rate_pct"],
            "total_losses_usd":   float(get_overall_kpis()["total_fraud_losses_usd"]),
            "avg_fraud_txn_usd":  float(get_overall_kpis()["avg_fraud_txn_usd"]),
        },
        "model_used": settings.model,
        "tokens_used": response.usage.input_tokens + response.usage.output_tokens,
    }
