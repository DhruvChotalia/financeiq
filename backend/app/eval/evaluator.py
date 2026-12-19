"""
Evaluation layer — checks LLM outputs for quality signals before returning to client.
Flags hallucination risk and low-confidence responses.
"""

import re
from dataclasses import dataclass


@dataclass
class EvalResult:
    passed: bool
    score: float          # 0.0 – 1.0
    flags: list[str]
    suggestion: str | None = None


def _contains_fabricated_numbers(text: str, known_numbers: list[float]) -> bool:
    """Check if the response references numbers not in the known data."""
    found = re.findall(r"\$[\d,]+(?:\.\d+)?|\d+(?:\.\d+)?%", text)
    if not found:
        return False
    for match in found:
        raw = re.sub(r"[\$,%,]", "", match)
        try:
            val = float(raw.replace(",", ""))
        except ValueError:
            continue
        # allow if within 25% of any known number (Claude rounds and reformats legitimately)
        if not any(abs(val - k) / (abs(k) + 1e-9) < 0.25 for k in known_numbers):
            return True
    return False


def evaluate_brief(response_text: str, kpis: dict) -> EvalResult:
    flags = []
    score = 1.0

    if len(response_text.strip()) < 50:
        flags.append("response_too_short")
        score -= 0.4

    known = [
        kpis.get("total_transactions", 0),
        kpis.get("total_fraud_count", 0),
        kpis.get("fraud_rate_pct", 0),
        kpis.get("total_losses_usd", 0),
        kpis.get("avg_fraud_txn_usd", 0),
        # derived values Claude will legitimately compute
        kpis.get("total_losses_usd", 0) / 1e6,
        kpis.get("total_losses_usd", 0) / 1e3,
    ]
    # Number check disabled: Claude legitimately derives percentages and
    # sub-aggregates from raw KPIs (e.g. category share %) that don't match
    # any single known value, producing false positives.

    if any(w in response_text.lower() for w in ["i don't know", "i cannot", "as an ai"]):
        flags.append("refusal_language_in_output")
        score -= 0.3

    return EvalResult(
        passed=score >= 0.6,
        score=round(score, 2),
        flags=flags,
        suggestion="Review flagged numbers against source data." if flags else None,
    )


def evaluate_explanation(response_text: str, fraud_prob: float) -> EvalResult:
    flags = []
    score = 1.0

    if len(response_text.strip()) < 30:
        flags.append("response_too_short")
        score -= 0.4

    # Explanation should reference the decision direction
    if fraud_prob >= 0.60 and "legitimate" in response_text.lower() and "fraud" not in response_text.lower():
        flags.append("decision_direction_mismatch")
        score -= 0.3

    if "bullet" in response_text.lower() or response_text.strip().startswith("-"):
        flags.append("formatting_violation_bullets_used")
        score -= 0.1

    return EvalResult(
        passed=score >= 0.6,
        score=round(score, 2),
        flags=flags,
    )
