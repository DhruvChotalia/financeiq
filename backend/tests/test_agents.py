"""
Unit tests for agent logic — no Claude API calls, no live data.
"""

import pytest
from app.eval.evaluator import evaluate_brief, evaluate_explanation


def test_brief_eval_passes_good_response():
    good = (
        "The fraud portfolio recorded 1,296,675 transactions with $3.99M in losses "
        "at a 0.579% fraud rate. Shopping_net leads with $412,000 in losses. "
        "The model achieves AUC-ROC 0.9952 with 87% recall. "
        "Recommend increasing monitoring on late-night shopping_net transactions."
    )
    kpis = {
        "total_transactions": 1296675,
        "total_fraud_count":  7506,
        "fraud_rate_pct":     0.579,
        "total_losses_usd":   3988088.61,
    }
    result = evaluate_brief(good, kpis)
    assert result.passed is True
    assert result.score >= 0.6
    assert len(result.flags) == 0


def test_brief_eval_fails_short_response():
    result = evaluate_brief("ok", {"total_transactions": 1000, "total_fraud_count": 5,
                                   "fraud_rate_pct": 0.5, "total_losses_usd": 1000})
    assert result.passed is False
    assert "response_too_short" in result.flags


def test_explanation_eval_passes():
    result = evaluate_explanation(
        "This transaction was flagged due to its high amount and late-night timing, "
        "both strong fraud indicators. The merchant category also contributed. "
        "Overall probability of fraud is 91%.",
        fraud_prob=0.91,
    )
    assert result.passed is True


def test_explanation_eval_flags_bullet_format():
    result = evaluate_explanation(
        "- High amount\n- Late hour\n- Suspicious category",
        fraud_prob=0.91,
    )
    assert "formatting_violation_bullets_used" in result.flags


def test_explanation_eval_flags_direction_mismatch():
    result = evaluate_explanation(
        "This transaction appears completely legitimate with no fraud indicators.",
        fraud_prob=0.95,
    )
    assert "decision_direction_mismatch" in result.flags
