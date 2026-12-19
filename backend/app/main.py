"""
FinanceIQ — Fraud Analytics AI Platform
FastAPI backend: 3 agent endpoints + health + transaction listing
"""

from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import time
import logging

from app.agents.fraud_brief import generate_weekly_brief
from app.agents.transaction_explainer import explain_transaction
from app.agents.anomaly_alert import generate_anomaly_alert
from app.eval.evaluator import evaluate_brief, evaluate_explanation
from app.data.loader import get_transactions_sample

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ── Rate limiting (in-memory, per-IP) ────────────────────────────────────────
_rate_store: dict[str, list[float]] = {}
RATE_WINDOW  = 60   # seconds
RATE_LIMIT   = 20   # requests per window


def check_rate_limit(ip: str) -> None:
    now = time.time()
    hits = [t for t in _rate_store.get(ip, []) if now - t < RATE_WINDOW]
    if len(hits) >= RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again in a minute.")
    hits.append(now)
    _rate_store[ip] = hits


# ── Lifespan: pre-warm data at startup ───────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Pre-warming data loaders...")
    get_transactions_sample()
    logger.info("Startup complete.")
    yield


app = FastAPI(
    title="FinanceIQ — Fraud Analytics AI",
    description="Production fraud intelligence platform powered by Claude API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://financeiq-dhruv.netlify.app",
        "https://financeiq-production-71bdbbbb.up.railway.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request/response models ───────────────────────────────────────────────────
class TransactionRequest(BaseModel):
    trans_num:    str   = Field(default="demo-txn-001")
    amt:          float = Field(..., gt=0, description="Transaction amount in USD")
    hour:         int   = Field(..., ge=0, le=23)
    category:     str   = Field(default="misc_net")
    geo_distance: float = Field(default=0.0, ge=0)
    city_pop:     int   = Field(default=50000, gt=0)
    gender:       str   = Field(default="F")
    is_weekend:   int   = Field(default=0, ge=0, le=1)


class AgentResponse(BaseModel):
    success:    bool
    data:       dict
    eval:       dict
    latency_ms: int
    timestamp:  str


# ── Endpoints ─────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.get("/api/transactions", summary="Sample transactions for the UI demo")
def list_transactions(limit: int = 50):
    df = get_transactions_sample()
    return df.head(limit).to_dict(orient="records")


@app.post("/api/agents/brief", response_model=AgentResponse,
          summary="Generate weekly fraud executive brief")
def weekly_brief(request: Request):
    check_rate_limit(request.client.host)
    t0 = time.time()
    try:
        result = generate_weekly_brief()
        eval_result = evaluate_brief(result["brief"], result["kpis"])
        return AgentResponse(
            success=True,
            data=result,
            eval={"passed": eval_result.passed, "score": eval_result.score, "flags": eval_result.flags},
            latency_ms=int((time.time() - t0) * 1000),
            timestamp=datetime.utcnow().isoformat(),
        )
    except Exception as e:
        logger.error(f"Brief generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/agents/explain", response_model=AgentResponse,
          summary="Explain why a transaction was flagged")
def transaction_explain(txn: TransactionRequest, request: Request):
    check_rate_limit(request.client.host)
    t0 = time.time()
    try:
        result = explain_transaction(txn.model_dump())
        eval_result = evaluate_explanation(result["explanation"], result["fraud_prob"])
        return AgentResponse(
            success=True,
            data=result,
            eval={"passed": eval_result.passed, "score": eval_result.score, "flags": eval_result.flags},
            latency_ms=int((time.time() - t0) * 1000),
            timestamp=datetime.utcnow().isoformat(),
        )
    except Exception as e:
        import traceback
        logger.error(f"Explanation failed: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/agents/anomaly", response_model=AgentResponse,
          summary="Run KPI anomaly detection (2019 vs 2020)")
def anomaly_alert(request: Request):
    check_rate_limit(request.client.host)
    t0 = time.time()
    try:
        result = generate_anomaly_alert()
        return AgentResponse(
            success=True,
            data=result,
            eval={"passed": True, "score": 1.0, "flags": []},
            latency_ms=int((time.time() - t0) * 1000),
            timestamp=datetime.utcnow().isoformat(),
        )
    except Exception as e:
        logger.error(f"Anomaly alert failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
