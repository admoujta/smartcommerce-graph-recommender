import { useState } from 'react'
import { Activity, CircleAlert, Database, FlaskConical, Network, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataState, Facts, PageHeader, Panel } from '@/components/shared'
import { algorithms } from '@/lib/algorithms'
import { useApi } from '@/lib/api'
import { date, number, percent } from '@/lib/format'
import type { Algorithm, BenchmarkPlan, Benchmarks, DatabaseName, Evaluation, Metrics, SystemHealth } from '@/lib/types'

const metricRows: { key: keyof Metrics; label: string; format: (value: number) => string }[] = [
  { key: 'precision_at_10', label: 'Precision@10', format: percent },
  { key: 'recall_at_10', label: 'Recall@10', format: percent },
  { key: 'f1_at_10', label: 'F1-score@10', format: percent },
  { key: 'hit_rate_at_10', label: 'Hit Rate@10', format: percent },
  { key: 'coverage', label: 'Catalog coverage', format: percent },
  { key: 'average_execution_ms', label: 'Mean execution time', format: (value) => `${value.toFixed(4)} ms` },
]
const strategies = Object.keys(algorithms) as Algorithm[]

export function AlgorithmComparison() {
  const query = useApi<Evaluation>('/evaluation')
  return <>
    <PageHeader title="Algorithm Comparison" description="Review ranking quality, catalog coverage, and measured execution time." />
    <div className="notice"><FlaskConical size={18} /><span>This experiment used synthetic purchases. The observed results do not establish real-world commercial effectiveness.</span></div>
    <DataState query={query} label="Loading evaluation">{(data) => {
      const results = [data.user_based, data.item_based, data.hybrid]
      return <>
        <Panel title="Temporal evaluation" description={`Top ${data.top_k} · Cutoff ${date(data.cutoff)} UTC · Hybrid α = ${data.hybrid_alpha}`}>
          <div className="experiment-summary">
            <div><strong>{number(data.user_based.evaluated_customers)}</strong><span>Eligible customers</span></div>
            <div><strong>{number(data.training_interactions)}</strong><span>Training interactions</span></div>
            <div><strong>{number(data.test_interactions)}</strong><span>Held-out interactions</span></div>
          </div>
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">Metric</th>{strategies.map((id) => <th scope="col" key={id} className="numeric">{algorithms[id].name}</th>)}</tr></thead>
            <tbody>{metricRows.map(({ key, label, format }) => {
              const best = (key === 'average_execution_ms' ? Math.min : Math.max)(...results.map((result) => result[key]))
              return <tr key={key}><th scope="row">{label}</th>
                {results.map((result, index) => <td className="numeric" key={strategies[index]}>
                  <span className={result[key] === best ? 'best-metric' : undefined}>{format(result[key])}{result[key] === best && <span className="sr-only">, best observed</span>}</span>
                </td>)}
              </tr>
            })}</tbody>
          </table></div>
        </Panel>
        <div className="method-grid">{strategies.map((id) => <Panel key={id} title={algorithms[id].name}>
          <div className="method-copy"><p>{algorithms[id].method}</p><p>{algorithms[id].tradeoff}</p></div>
        </Panel>)}</div>
        <Panel title="Evaluation methodology">
          <div className="method-copy">
            <p>The temporal holdout uses the first completed purchase of each customer–product pair. The evaluation keeps customers with both a training history and at least one later unseen, in-stock product.</p>
            <p>Precision divides hits by 10. Recall divides hits by relevant products. F1 is calculated per customer before averaging; hit rate counts customers with at least one correct suggestion. Coverage measures the share of in-stock catalog items recommended at least once. Execution time measures the Python ranking function per eligible customer.</p>
          </div>
        </Panel>
      </>
    }}</DataState>
  </>
}

const databaseLabels = { mongodb: 'MongoDB', neo4j: 'Neo4j' }

function BenchmarkTable({ data }: { data: Benchmarks }) {
  function rows(plans: [string, BenchmarkPlan][]) {
    return plans.map(([name, plan]) => <tr key={name}>
      <th scope="row">{name}</th>
      <td><div className="plan-operators">{plan.operators.map((operator) => <code key={operator}>{operator}</code>)}</div></td>
      <td className="numeric">{number(plan.returned)}</td>
      {data.database === 'mongodb' ? <>
        <td className="numeric">{number(plan.documents_examined ?? 0)}</td>
        <td className="numeric">{number(plan.keys_examined ?? 0)}</td>
      </> : <td className="numeric">{number(plan.db_hits ?? 0)}</td>}
      <td className="numeric">{number(plan.execution_ms)} ms</td>
    </tr>)
  }

  return <>
    <p className="measurement-note">{databaseLabels[data.database]} {data.version} · Measured {new Date(data.measured_at).toLocaleString()}</p>
    {data.comparisons.map((item) => <Panel key={item.query} title={item.query}
      action={<Badge variant={item.same_results ? 'secondary' : 'destructive'}>
        {item.same_results ? (data.database === 'mongodb' ? 'Matching row counts' : 'Matching rows') : 'Result mismatch'}
      </Badge>}>
      <div className="table-wrap"><table className="data-table benchmark-table">
        <thead><tr><th scope="col">Variant</th><th scope="col">Plan operators</th><th scope="col" className="numeric">Rows</th>
          {data.database === 'mongodb'
            ? <><th scope="col" className="numeric">Documents examined</th><th scope="col" className="numeric">Keys examined</th></>
            : <th scope="col" className="numeric">DB Hits</th>}
          <th scope="col" className="numeric">Measured time</th></tr></thead>
        <tbody>{rows([['Scan baseline', item.scan], ['Planner selected', item.automatic], ['Forced index', item.index]])}</tbody>
      </table></div>
    </Panel>)}
  </>
}

export function DatabasePerformance() {
  const [database, setDatabase] = useState<DatabaseName>('mongodb')
  const query = useApi<Benchmarks>(`/benchmarks/${database}`)
  return <>
    <PageHeader title="Database Performance" description="Inspect how scan and index plans access the live datasets.">
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />Run benchmark</Button>
    </PageHeader>
    <div className="database-switch" aria-label="Database to benchmark">
      {(Object.keys(databaseLabels) as DatabaseName[]).map((id) => {
        const Icon = id === 'mongodb' ? Database : Network
        return <Button key={id} variant={id === database ? 'default' : 'outline'} aria-pressed={id === database} onClick={() => setDatabase(id)}><Icon size={16} />{databaseLabels[id]}</Button>
      })}
    </div>
    <div className="notice"><CircleAlert size={17} /><span>{database === 'mongodb'
      ? 'MongoDB reports documents and index keys examined, plus server execution time. A 0 ms reading is possible at millisecond resolution.'
      : 'Neo4j DB Hits count low-level accesses summed across the plan. Time is the driver-reported server result availability and consumption total.'} Each row is a single profiled run. Timing varies with cache and workload.</span></div>
    <DataState query={query} label="Running benchmark">{(data) => <BenchmarkTable data={data} />}</DataState>
  </>
}

export function SystemHealthPage() {
  const query = useApi<SystemHealth>('/health', { health: true, poll: 30000 })
  return <>
    <PageHeader title="System Health" description="Check API connectivity to the document database and the graph database.">
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />Refresh checks</Button>
    </PageHeader>
    <DataState query={query} label="Checking system health">{(health) => <>
      <div className="notice"><Activity size={18} /><span>{health.status === 'ok' ? 'The API can reach both database services.' : 'One or more database connections are unavailable.'} Checks refresh every 30 seconds.</span></div>
      <div className="detail-grid">{(Object.keys(databaseLabels) as DatabaseName[]).map((name) => {
        const service = health[name]
        return <Panel key={name} title={databaseLabels[name]} description={name === 'mongodb' ? 'Document database' : 'Graph database'}
          action={<Badge variant="outline" className={`status-badge ${service.status === 'ok' ? 'completed' : 'cancelled'}`}><span className="status-dot" />{service.status === 'ok' ? 'Operational' : 'Unavailable'}</Badge>}>
          <Facts values={[['Status', service.status === 'ok' ? 'Responding' : 'Connection failed'],
            ['Probe duration', `${service.latency_ms.toFixed(2)} ms`]]} />
        </Panel>
      })}</div>
      <p className="measurement-note">Last checked {new Date(query.dataUpdatedAt).toLocaleString()}</p>
    </>}</DataState>
  </>
}
