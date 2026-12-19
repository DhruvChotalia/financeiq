import axios from 'axios'

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? ''}/api`,
  timeout: 60000,
})

export interface AgentResponse {
  success: boolean
  data: Record<string, unknown>
  eval: { passed: boolean; score: number; flags: string[] }
  latency_ms: number
  timestamp: string
}

export interface Transaction {
  trans_num: string
  amt: number
  hour: number
  category: string
  geo_distance: number
  city_pop: number
  gender: string
  is_fraud: number
  fraud_prob: number
  trans_date_trans_time: string
}

export const getTransactions = (limit = 50) =>
  api.get<Transaction[]>(`/transactions?limit=${limit}`).then(r => r.data)

export const generateBrief = () =>
  api.post<AgentResponse>('/agents/brief').then(r => r.data)

export const explainTransaction = (txn: Partial<Transaction>) =>
  api.post<AgentResponse>('/agents/explain', txn).then(r => r.data)

export const getAnomalyAlert = () =>
  api.post<AgentResponse>('/agents/anomaly').then(r => r.data)
