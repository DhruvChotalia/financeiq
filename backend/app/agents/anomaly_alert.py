"""
Capability 3 — Anomaly Alert
Compares 2019 vs 2020 KPIs → Claude flags deviations and recommends action.
"""

import anthropic
from app.config import settings
from app.data.loader import get_historical_kpis, get_current_kpis


def build_prompt(historical: dict, current: dict) -> str:
    def pct_change(curr, hist):
        if hist == 0:
            return 0.0
        return ((curr - hist) / hist) * 100

    rate_change = pct_change(current["fraud_rate_pct"], historical["fraud_rate_pct"])
    loss_change = pct_change(current["fraud_loss_per_txn"], historical["fraud_loss_per_txn"])
    amt_change  = pct_change(current["avg_fraud_amt"], historical["avg_fraud_amt"])

    return f"""You are a fraud risk monitoring system at a Canadian bank. Analyse the KPI changes
below and write a 2-paragraph alert memo. Flag any metric that changed by more than 5%.
Be direct and specific. Recommend one concrete action if warranted.
No markdown formatting. No bold text. No asterisks. No headers. Plain prose only.

HISTORICAL BASELINE (2019):
- Fraud rate: {historical['fraud_rate_pct']}%
- Fraud loss per transaction: ${historical['fraud_loss_per_txn']}
- Average fraud transaction amount: ${historical['avg_fraud_amt']}

CURRENT PERIOD (2020):
- Fraud rate: {current['fraud_rate_pct']}% ({rate_change:+.1f}% vs baseline)
- Fraud loss per transaction: ${current['fraud_loss_per_txn']} ({loss_change:+.1f}% vs baseline)
- Average fraud transaction amount: ${current['avg_fraud_amt']} ({amt_change:+.1f}% vs baseline)

Write paragraph 1: summarise what changed and by how much.
Write paragraph 2: assess severity and recommend one action.
"""


def generate_anomaly_alert() -> dict:
    historical = get_historical_kpis()
    current    = get_current_kpis()

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.model,
        max_tokens=300,
        messages=[{"role": "user", "content": build_prompt(historical, current)}],
    )

    def pct_change(curr, hist):
        return round(((curr - hist) / hist) * 100, 1) if hist != 0 else 0.0

    import re
    text = response.content[0].text
    text = re.sub(r'^#+\s.*\n?', '', text, flags=re.MULTILINE)
    text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
    text = re.sub(r'\*(.+?)\*', r'\1', text)
    text = text.strip()

    return {
        "alert":    text,
        "baseline": historical,
        "current":  current,
        "changes": {
            "fraud_rate_pct_change":      pct_change(current["fraud_rate_pct"],      historical["fraud_rate_pct"]),
            "fraud_loss_per_txn_change":  pct_change(current["fraud_loss_per_txn"],  historical["fraud_loss_per_txn"]),
            "avg_fraud_amt_change":       pct_change(current["avg_fraud_amt"],        historical["avg_fraud_amt"]),
        },
        "model_used":  settings.model,
        "tokens_used": response.usage.input_tokens + response.usage.output_tokens,
    }
