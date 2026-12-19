import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from 'recharts'
import { getTransactions, explainTransaction, type Transaction, type AgentResponse } from '../api/client'

const RiskBadge = ({ prob }: { prob: number }) => {
  const pct = prob * 100
  const color = pct >= 60 ? 'var(--red)' : pct >= 30 ? 'var(--amber)' : 'var(--green)'
  const bg   = pct >= 60 ? 'var(--red-dim)' : pct >= 30 ? '#2d1f06' : 'var(--green-dim)'
  const border = pct >= 60 ? '#7f1d1d' : pct >= 30 ? '#713f12' : '#166534'
  const label  = pct >= 60 ? 'HIGH RISK' : pct >= 30 ? 'MEDIUM' : 'LOW RISK'
  return (
    <span style={{
      padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 700,
      background: bg, color, border: `1px solid ${border}`, letterSpacing: '0.5px',
    }}>{label}</span>
  )
}

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: { feature: string; val: number } }[] }) => {
  if (!active || !payload?.length) return null
  const { feature, val } = payload[0].payload
  return (
    <div style={{
      background: 'var(--bg-surface)', border: '1px solid var(--border)',
      borderRadius: '6px', padding: '8px 12px', fontSize: '12px',
    }}>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '2px' }}>{feature}</p>
      <p style={{ color: val > 0 ? 'var(--red)' : 'var(--green)', fontFamily: 'monospace', fontWeight: 600 }}>
        {val > 0 ? '+' : ''}{val.toFixed(4)}
      </p>
    </div>
  )
}

export default function TransactionExplainer() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [selected, setSelected] = useState<Transaction | null>(null)
  const [result, setResult] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getTransactions(25).then(setTransactions).catch(() => setError('Failed to load transactions'))
  }, [])

  const explain = async () => {
    if (!selected) return
    setLoading(true); setError(null); setResult(null)
    try {
      setResult(await explainTransaction(selected))
    } catch {
      setError('Explanation failed. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const shap = result?.data?.shap_contributions as Record<string, number> | undefined
  const shapChartData = shap
    ? Object.entries(shap)
        .map(([feature, val]) => ({ feature: feature.length > 22 ? feature.slice(0, 22) + '…' : feature, val }))
        .sort((a, b) => Math.abs(b.val) - Math.abs(a.val))
    : []

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '16px', alignItems: 'start' }}>

      {/* Left — transaction list */}
      <div>
        <div style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
          borderRadius: '10px', overflow: 'hidden',
        }}>
          <div style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border-dim)',
            background: 'var(--bg-surface)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>TRANSACTIONS</span>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>{transactions.length} loaded</span>
          </div>

          {error && (
            <div style={{ padding: '12px 16px', color: 'var(--red)', fontSize: '12px' }}>{error}</div>
          )}

          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {transactions.map(txn => (
              <div
                key={txn.trans_num}
                onClick={() => { setSelected(txn); setResult(null) }}
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border-dim)',
                  cursor: 'pointer',
                  background: selected?.trans_num === txn.trans_num ? 'var(--accent-dim)' : 'transparent',
                  borderLeft: selected?.trans_num === txn.trans_num ? '3px solid var(--accent)' : '3px solid transparent',
                  transition: 'all 0.1s',
                }}
                onMouseEnter={e => { if (selected?.trans_num !== txn.trans_num) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-hover)' }}
                onMouseLeave={e => { if (selected?.trans_num !== txn.trans_num) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                      ${txn.amt.toFixed(2)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                      {txn.category} · {txn.hour}:00h
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <RiskBadge prob={txn.fraud_prob} />
                    <div style={{
                      fontSize: '12px', fontFamily: 'monospace', fontWeight: 600,
                      color: txn.fraud_prob >= 0.6 ? 'var(--red)' : 'var(--text-dim)',
                      marginTop: '3px',
                    }}>
                      {(txn.fraud_prob * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {selected && (
          <button
            onClick={explain}
            disabled={loading}
            style={{
              width: '100%', marginTop: '10px',
              background: loading ? 'var(--accent-dim)' : 'var(--accent)',
              color: '#fff', border: 'none', borderRadius: '8px',
              padding: '11px', fontSize: '13px', fontWeight: 600,
              cursor: loading ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            }}
          >
            {loading ? (
              <>
                <span style={{ display: 'inline-block', width: '12px', height: '12px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                Analysing...
              </>
            ) : '▶ Explain This Transaction'}
          </button>
        )}
      </div>

      {/* Right — explanation */}
      <div>
        {!result && !loading && (
          <div style={{
            background: 'var(--bg-card)', border: '1px dashed var(--border)',
            borderRadius: '10px', padding: '48px 24px', textAlign: 'center',
          }}>
            <p style={{ color: 'var(--text-dim)', fontSize: '13px' }}>
              Select a transaction on the left, then click Explain.
            </p>
          </div>
        )}

        {result && (
          <>
            {/* Decision header */}
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
              borderRadius: '10px', padding: '20px', marginBottom: '12px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{
                      padding: '3px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: 700,
                      background: result.data.decision === 'FLAGGED FOR REVIEW' ? 'var(--red-dim)' : 'var(--green-dim)',
                      color: result.data.decision === 'FLAGGED FOR REVIEW' ? 'var(--red)' : 'var(--green)',
                      border: `1px solid ${result.data.decision === 'FLAGGED FOR REVIEW' ? '#7f1d1d' : '#166534'}`,
                      letterSpacing: '0.5px',
                    }}>
                      {result.data.decision as string}
                    </span>
                    <span style={{ color: 'var(--text-dim)', fontSize: '11px', fontFamily: 'monospace' }}>
                      {result.latency_ms}ms
                    </span>
                  </div>
                  <div style={{ fontSize: '28px', fontWeight: 700, fontFamily: 'monospace', letterSpacing: '-1px',
                    color: (result.data.fraud_prob as number) >= 0.6 ? 'var(--red)' : 'var(--green)' }}>
                    {((result.data.fraud_prob as number) * 100).toFixed(1)}%
                    <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--text-dim)', marginLeft: '6px' }}>fraud probability</span>
                  </div>
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: '13px' }}>
                {result.data.explanation as string}
              </p>
            </div>

            {/* SHAP chart */}
            {shapChartData.length > 0 && (
              <div style={{
                background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
                borderRadius: '10px', overflow: 'hidden',
              }}>
                <div style={{
                  padding: '12px 16px', borderBottom: '1px solid var(--border-dim)',
                  background: 'var(--bg-surface)',
                  display: 'flex', justifyContent: 'space-between',
                }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    SHAP FEATURE CONTRIBUTIONS
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    <span style={{ color: 'var(--red)' }}>■</span> toward fraud &nbsp;
                    <span style={{ color: 'var(--green)' }}>■</span> toward legitimate
                  </span>
                </div>
                <div style={{ padding: '16px' }}>
                  <ResponsiveContainer width="100%" height={shapChartData.length * 36}>
                    <BarChart data={shapChartData} layout="vertical" margin={{ left: 0, right: 20, top: 0, bottom: 0 }}>
                      <XAxis type="number" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="feature" width={160} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine x={0} stroke="var(--border)" />
                      <Bar dataKey="val" radius={[2, 2, 2, 2]}>
                        {shapChartData.map((entry, i) => (
                          <Cell key={i} fill={entry.val > 0 ? '#ef4444' : '#22c55e'} fillOpacity={0.8} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
