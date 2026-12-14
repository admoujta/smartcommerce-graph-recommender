import { t } from '@/lib/i18n'
import { useState } from 'react'
import { Activity, CircleAlert, Database, FlaskConical, Network, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataState, Facts, PageHeader, Panel } from '@/components/shared'
import { algorithms } from '@/lib/algorithms'
import { useApi } from '@/lib/api'
import { date, dateTime, decimal, number, percent } from '@/lib/format'
import type { Algorithm, BenchmarkPlan, Benchmarks, DatabaseName, Evaluation, Metrics, SystemHealth } from '@/lib/types'

const metricRows: { key: keyof Metrics; label: string; format: (value: number) => string }[] = [
  { key: 'precision_at_10', label: 'Precision@10', format: percent },
  { key: 'recall_at_10', label: 'Recall@10', format: percent },
  { key: 'f1_at_10', label: 'F1-score@10', format: percent },
  { key: 'hit_rate_at_10', label: 'Hit Rate@10', format: percent },
  { key: 'coverage', label: 'Catalog coverage', format: percent },
  { key: 'average_execution_ms', label: 'Mean execution time', format: (value) => `${decimal(value, 4)} ms` },
]
const strategies = Object.keys(algorithms) as Algorithm[]

export function AlgorithmComparison() {
  const query = useApi<Evaluation>('/evaluation')
  return <>
    <PageHeader title={t("Algorithm Comparison")} description={t("Review ranking quality, catalog coverage, and measured execution time.")} />
    <div className="notice"><FlaskConical size={18} /><span>{t("This experiment used synthetic purchases. The observed results do not establish real-world commercial effectiveness.")}</span></div>
    <DataState query={query} label={t("Loading evaluation")}>{(data) => {
      const results = [data.user_based, data.item_based, data.hybrid]
      return <>
        <Panel title={t("Temporal evaluation")} description={t("Top {{v1}} · Cutoff {{v2}} UTC · Hybrid α = {{v3}}", { v1: data.top_k, v2: date(data.cutoff), v3: data.hybrid_alpha })}>
          <div className="experiment-summary">
            <div><strong>{number(data.user_based.evaluated_customers)}</strong><span>{t("Eligible customers")}</span></div>
            <div><strong>{number(data.training_interactions)}</strong><span>{t("Training interactions")}</span></div>
            <div><strong>{number(data.test_interactions)}</strong><span>{t("Held-out interactions")}</span></div>
          </div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Temporal evaluation")}><table className="data-table">
            <thead><tr><th scope="col">{t("Metric")}</th>{strategies.map((id) => <th scope="col" key={id} className="numeric">{t(algorithms[id].name)}</th>)}</tr></thead>
            <tbody>{metricRows.map(({ key, label, format }) => {
              const best = (key === 'average_execution_ms' ? Math.min : Math.max)(...results.map((result) => result[key]))
              return <tr key={key}><th scope="row">{t(label)}</th>
                {results.map((result, index) => <td className="numeric" key={strategies[index]}>
                  <span className={result[key] === best ? 'best-metric' : undefined}>{format(result[key])}{result[key] === best && <span className="sr-only">{t(", best observed")}</span>}</span>
                </td>)}
              </tr>
            })}</tbody>
          </table></div>
        </Panel>
        <div className="method-grid">{strategies.map((id) => <Panel key={id} title={t(algorithms[id].name)}>
          <div className="method-copy"><p>{t(algorithms[id].method)}</p><p>{t(algorithms[id].tradeoff)}</p></div>
        </Panel>)}</div>
        <Panel title={t("Evaluation methodology")}>
          <div className="method-copy">
            <p>{t("The temporal holdout uses the first completed purchase of each customer–product pair. The evaluation keeps customers with both a training history and at least one later unseen, in-stock product.")}</p>
            <p>{t("Precision divides hits by 10. Recall divides hits by relevant products. F1 is calculated per customer before averaging; hit rate counts customers with at least one correct suggestion. Coverage measures the share of in-stock catalog items recommended at least once. Execution time measures the Python ranking function per eligible customer.")}</p>
          </div>
        </Panel>
      </>
    }}</DataState>
  </>
}

const databaseLabels = { mongodb: 'MongoDB', neo4j: 'Neo4j' }

const variants = ['Scan baseline', 'Planner selected', 'Forced index'] as const

function PlanComparison({ values, label, unit }: { values: number[]; label: string; unit?: string }) {
  const max = Math.max(1, ...values)
  return <figure className="plan-comparison">
    <figcaption>{label}</figcaption>
    {values.map((value, index) => <div key={variants[index]}>
      <span>{t(variants[index])}</span><span className="plan-track" aria-hidden="true"><i style={{ width: `${value / max * 100}%` }} /></span>
      <strong>{unit ? `${number(value)} ${unit}` : number(value)}</strong>
    </div>)}
  </figure>
}

function BenchmarkTable({ data }: { data: Benchmarks }) {
  function rows(plans: [string, BenchmarkPlan][]) {
    return plans.map(([name, plan]) => <tr key={name}>
      <th scope="row">{t(name)}</th>
      <td><div className="plan-operators">{plan.operators.map((operator) => <code key={operator}>{operator}</code>)}</div></td>
      <td className="numeric">{number(plan.returned)}</td>
      {data.database === 'mongodb' ? <>
        <td className="numeric">{number(plan.documents_examined ?? 0)}</td>
        <td className="numeric">{number(plan.keys_examined ?? 0)}</td>
      </> : <td className="numeric">{number(plan.db_hits ?? 0)}</td>}
      <td className="numeric">{number(plan.execution_ms)} {t("ms")}</td>
    </tr>)
  }

  return <>
    <p className="measurement-note">{databaseLabels[data.database]} {data.version} {t("· Measured")} {dateTime(data.measured_at)}</p>
    {data.comparisons.map((item) => <Panel key={item.query} title={t(item.query)}
      action={<Badge variant={item.same_results ? 'secondary' : 'destructive'}>
        {item.same_results ? (data.database === 'mongodb' ? t("Matching row counts") : t("Matching rows")) : t("Result mismatch")}
      </Badge>}>
      <div className="benchmark-comparison">
        <PlanComparison label={t('Measured time')} unit="ms" values={[item.scan, item.automatic, item.index].map((plan) => plan.execution_ms)} />
        {data.database === 'mongodb' ? <>
          <PlanComparison label={t('Documents examined')} values={[item.scan, item.automatic, item.index].map((plan) => plan.documents_examined ?? 0)} />
          <PlanComparison label={t('Keys examined')} values={[item.scan, item.automatic, item.index].map((plan) => plan.keys_examined ?? 0)} />
        </> : <PlanComparison label={t('DB Hits')} values={[item.scan, item.automatic, item.index].map((plan) => plan.db_hits ?? 0)} />}
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t(item.query)}><table className="data-table benchmark-table">
        <thead><tr><th scope="col">{t("Variant")}</th><th scope="col">{t("Plan operators")}</th><th scope="col" className="numeric">{t("Rows")}</th>
          {data.database === 'mongodb'
            ? <><th scope="col" className="numeric">{t("Documents examined")}</th><th scope="col" className="numeric">{t("Keys examined")}</th></>
            : <th scope="col" className="numeric">{t("DB Hits")}</th>}
          <th scope="col" className="numeric">{t("Measured time")}</th></tr></thead>
        <tbody>{rows([['Scan baseline', item.scan], ['Planner selected', item.automatic], ['Forced index', item.index]])}</tbody>
      </table></div>
    </Panel>)}
  </>
}

export function DatabasePerformance() {
  const [database, setDatabase] = useState<DatabaseName>('mongodb')
  const query = useApi<Benchmarks>(`/benchmarks/${database}`)
  return <>
    <PageHeader title={t("Database Performance")} description={t("Inspect how scan and index plans access the live datasets.")}>
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />{t("Run benchmark")}</Button>
    </PageHeader>
    <div className="database-switch" aria-label={t("Database to benchmark")}>
      {(Object.keys(databaseLabels) as DatabaseName[]).map((id) => {
        const Icon = id === 'mongodb' ? Database : Network
        return <Button key={id} variant={id === database ? 'default' : 'outline'} aria-pressed={id === database} onClick={() => setDatabase(id)}><Icon size={16} />{databaseLabels[id]}</Button>
      })}
    </div>
    <div className="notice"><CircleAlert size={17} /><span>{database === 'mongodb'
      ? t("MongoDB reports documents and index keys examined, plus server execution time. A 0 ms reading is possible at millisecond resolution.")
      : t("Neo4j DB Hits count low-level accesses summed across the plan. Time is the driver-reported server result availability and consumption total.")} {t("Each row is a single profiled run. Timing varies with cache and workload.")}</span></div>
    <DataState query={query} label={t("Running benchmark")}>{(data) => <BenchmarkTable data={data} />}</DataState>
  </>
}

export function SystemHealthPage() {
  const query = useApi<SystemHealth>('/health', { health: true, poll: 30000 })
  return <>
    <PageHeader title={t("System Health")} description={t("Check API connectivity to the document database and the graph database.")}>
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />{t("Refresh checks")}</Button>
    </PageHeader>
    <DataState query={query} label={t("Checking system health")}>{(health) => <>
      <div className="notice"><Activity size={18} /><span>{health.status === 'ok' ? t("The API can reach both database services.") : t("One or more database connections are unavailable.")} {t("Checks refresh every 30 seconds.")}</span></div>
      <div className="detail-grid">{(Object.keys(databaseLabels) as DatabaseName[]).map((name) => {
        const service = health[name]
        return <Panel key={name} title={databaseLabels[name]} description={name === 'mongodb' ? t("Document database") : t("Graph database")}
          action={<Badge variant="outline" className={`status-badge ${service.status === 'ok' ? 'completed' : 'cancelled'}`}><span className="status-dot" />{service.status === 'ok' ? t("Operational") : t("Unavailable")}</Badge>}>
          <Facts values={[[t("Status"), service.status === 'ok' ? t("Responding") : t("Connection failed")],
            [t("Probe duration"), t("{{v1}} ms", { v1: decimal(service.latency_ms) })]]} />
        </Panel>
      })}</div>
      <p className="measurement-note">{t("Last checked")} {dateTime(query.dataUpdatedAt)}</p>
    </>}</DataState>
  </>
}
