import { t } from '@/lib/i18n'
import { usePresentation } from '@/store/presentation'
import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'
import type { Core, ElementDefinition, EventObject, StylesheetJson } from 'cytoscape'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Focus, GitFork, Minus, Network, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Facts, Field, PageHeader, Panel } from '@/components/shared'
import { entityHref } from '@/lib/entities'
import { parseAlgorithm } from '@/lib/algorithms'
import { queryPath, useApi } from '@/lib/api'
import { date, number, propertyValue, titleCase } from '@/lib/format'
import { entityTypes, relationshipTypes } from '@/lib/types'
import type { EntityType, Graph, GraphNode, RelationshipType, SearchType } from '@/lib/types'

const nodeColors: Record<EntityType, string> = {
  Customer: '#23836c', Product: '#5366b2', Order: '#ab682d',
  Review: '#a45280', Category: '#287d91', Brand: '#876ba9',
}
const prefixes: Record<EntityType, string> = {
  Customer: 'C', Product: 'P', Order: 'ORD', Review: 'REV', Category: 'CAT', Brand: 'BR',
}

function graphStyle(): StylesheetJson {
  const theme = getComputedStyle(document.documentElement)
  const css = (name: string) => theme.getPropertyValue(name).trim()
  return [
    { selector: 'node', style: {
      'background-color': 'data(color)', 'border-width': 2, 'border-color': css('--card'),
      width: 22, height: 22, label: 'data(id)', 'font-family': 'Inter Variable, sans-serif', 'font-size': 12,
      'font-weight': 600, color: css('--foreground'), 'text-margin-y': 5, 'text-valign': 'bottom',
      'text-outline-width': 2, 'text-outline-color': css('--card'),
    } },
    { selector: '.root', style: { width: 34, height: 34, 'border-width': 3, 'border-color': css('--primary'), 'font-weight': 800 } },
    { selector: '.selected-node', style: { 'border-width': 4, 'border-color': css('--ring'), 'z-index': 5 } },
    { selector: 'edge', style: {
      width: 1.5, 'curve-style': 'bezier', 'line-color': css('--graph-edge'),
      'target-arrow-color': css('--graph-edge'), 'target-arrow-shape': 'triangle', 'arrow-scale': 0.75,
    } },
    { selector: '.selected-edge', style: { width: 2.5, 'line-color': css('--primary'), 'target-arrow-color': css('--primary') } },
  ]
}

export function GraphCanvas({ data, selected, onSelect }: { data: Graph; selected: string; onSelect: (id: string) => void }) {
  const target = useRef<HTMLDivElement>(null)
  const instance = useRef<Core | null>(null)
  const isPath = data.paths.length > 0

  useEffect(() => {
    if (!target.current) return
    const elements: ElementDefinition[] = [
      ...data.nodes.map((node) => ({
        data: { id: node.id, color: nodeColors[node.type] },
        classes: node.id === data.root_id ? 'root' : '',
      })),
      ...data.edges.map((edge) => ({
        data: { id: edge.id, source: edge.source, target: edge.target },
      })),
    ]
    const graph = cytoscape({
      container: target.current, elements, style: graphStyle(),
      minZoom: 0.2, maxZoom: 2.6, wheelSensitivity: 1,
      layout: isPath
        ? { name: 'breadthfirst', roots: [data.root_id], directed: false, spacingFactor: 1.2, padding: 52 }
        : { name: 'concentric', concentric: (node) => node.id() === data.root_id ? 3 : 1, levelWidth: () => 1, minNodeSpacing: 30, padding: 48 },
    })
    instance.current = graph
    if (graph.zoom() > 1.8) graph.zoom({ level: 1.8, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } })
    graph.on('tap', 'node', (event: EventObject) => onSelect(event.target.id()))
    const theme = new MutationObserver(() => graph.style(graphStyle()))
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => { theme.disconnect(); graph.destroy(); instance.current = null }
  }, [data, isPath, onSelect])

  useEffect(() => {
    const graph = instance.current
    if (!graph) return
    graph.batch(() => {
      graph.nodes().removeClass('selected-node')
      graph.edges().removeClass('selected-edge')
      const node = graph.getElementById(selected)
      node.addClass('selected-node')
      node.connectedEdges().addClass('selected-edge')
    })
  }, [data, selected])

  function zoom(factor: number) {
    const graph = instance.current
    if (graph) graph.zoom({ level: graph.zoom() * factor, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } })
  }
  function fit() {
    const graph = instance.current
    if (!graph) return
    graph.fit(undefined, 48)
    if (graph.zoom() > 1.8) graph.zoom({ level: 1.8, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } })
  }

  return <div className="graph-stage">
    <div className="graph-controls" aria-label={t("Graph viewport controls")}>
      <Button type="button" variant="outline" size="icon-sm" onClick={() => zoom(1.2)} aria-label={t("Zoom in")}><Plus /></Button>
      <Button type="button" variant="outline" size="icon-sm" onClick={() => zoom(1 / 1.2)} aria-label={t("Zoom out")}><Minus /></Button>
      <Button type="button" variant="outline" size="icon-sm" onClick={fit} aria-label={t("Fit graph")}><Focus /></Button>
    </div>
    <div ref={target} className="graph-canvas" role="img" aria-label={t("Interactive Neo4j graph")} />
  </div>
}

function EntityForm({ kind, seed, onExplore }: { kind: EntityType; seed: string; onExplore: (kind: EntityType, id: string) => void }) {
  const [draftKind, setDraftKind] = useState(kind)
  const [draftId, setDraftId] = useState(seed)
  return <form className="filter-bar graph-search" onSubmit={(event) => {
    event.preventDefault()
    onExplore(draftKind, draftId.trim().toUpperCase())
  }}>
    <Field label={t("Entity type")}><select value={draftKind} onChange={(event) => {
      setDraftKind(event.target.value as EntityType)
      setDraftId('')
    }}>{entityTypes.map((label) => <option key={label} value={label}>{t(label)}</option>)}</select></Field>
    <Field label={t("Business ID")}><Input value={draftId} placeholder={`${prefixes[draftKind]}…`} required maxLength={13}
      onChange={(event) => setDraftId(event.target.value)} /></Field>
    <Button type="submit" disabled={!draftId.trim()}><Network size={15} />{t("Explore")}</Button>
  </form>
}

function GraphResult({ data, onExplore, paths }: { data: Graph; onExplore: (type: EntityType, id: string) => void; paths: boolean }) {
  const presentation = usePresentation()
  const [selection, setSelection] = useState(data.root_id)
  const selected = data.nodes.find((node) => node.id === selection) ?? data.nodes[0]
  if (!selected) return <Empty title={t('No visible nodes')} />
  const kind = selected.type.toLowerCase() as SearchType

  function nodeLabel(node: GraphNode) {
    const label = presentation.data?.[node.id]?.name ?? t(node.label)
    return node.id === label ? node.id : `${label} · ${node.id}`
  }

  return <div className="graph-layout">
    <Panel title={paths ? t("Recommendation paths") : t("Graph neighborhood")} description={
      t("{{v1}} nodes · {{v2}} relationships{{v3}}", { v1: number(data.nodes.length), v2: number(data.edges.length), v3: data.truncated ? t(' · bounded view') : '' })
    }>
      {paths && !data.paths.length && <Empty title={t("No supporting paths")} description={t("Select a recommended product with purchase evidence.")} />}
      <GraphCanvas data={data} selected={selected.id} onSelect={setSelection} />
      <div className="graph-node-legend" aria-label={t("Node legend")}>{entityTypes.map((type) => <span key={type}><i className="legend-dot" style={{ background: nodeColors[type] }} />{t(type)}</span>)}</div>
      {data.paths.length > 0 && <details className="chart-data">
        <summary>{t("Path sequences")}</summary>
        <ol>{data.paths.map((path) => <li key={path.join(' ')}>{path.join(' → ')}</li>)}</ol>
      </details>}
    </Panel>
    <Panel title={t("Node details")} description={t("Select a node in the graph or from the list.")}>
      <div className="graph-node-picker"><Field label={t("Visible nodes")}><select value={selected.id} onChange={(event) => setSelection(event.target.value)}>
        {data.nodes.map((node) => <option key={node.id} value={node.id}>{nodeLabel(node)}</option>)}
      </select></Field></div>
      <header className="graph-node-header">
        <Badge variant="secondary"><i className="legend-dot" style={{ background: nodeColors[selected.type] }} />{t(selected.type)}</Badge>
        <strong>{presentation.data?.[selected.id]?.name ?? t(selected.label)}</strong>
        <small>{selected.id}</small>
      </header>
      <Facts values={Object.entries(selected.properties).filter(([key]) => key !== 'name' && key !== `${kind}_id`)
        .map(([key, value]) => [titleCase(key), key === 'created_at' && typeof value === 'string' ? date(value) : propertyValue(value)])} />
      <div className="graph-node-actions">
        <Button variant="outline" type="button" onClick={() => onExplore(selected.type, selected.id)}><GitFork size={15} />{t("Explore this node")}</Button>
        {kind !== 'category' && kind !== 'brand' && <Link to={entityHref(kind, selected.id)} className="text-link">{t("Open record")} <ArrowUpRight size={14} /></Link>}
      </div>
    </Panel>
  </div>
}

export default function GraphExplorer() {
  const [params, setParams] = useSearchParams()
  const rawKind = params.get('kind')
  const kind = entityTypes.find((type) => type === rawKind) ?? 'Customer'
  const customer = params.get('customer')
  const product = params.get('product')
  const id = params.get('id') ?? customer ?? 'C0001'
  const inPaths = Boolean(customer && product)
  const algorithm = parseAlgorithm(params.get('algorithm'))
  const selectedTypes = params.getAll('relationship').filter((value): value is RelationshipType =>
    relationshipTypes.includes(value as RelationshipType))
  const activeTypes = selectedTypes.length ? selectedTypes : [...relationshipTypes]
  const query = useApi<Graph>(inPaths
    ? queryPath(`/graph/recommendation-paths/${encodeURIComponent(customer!)}/${encodeURIComponent(product!)}`, {
      algorithm, alpha: params.get('alpha'),
    })
    : queryPath(`/graph/neighborhood/${kind}/${encodeURIComponent(id)}`, { relationships: activeTypes }))
  function explore(type: EntityType, entityId: string) {
    const next = new URLSearchParams({ kind: type, id: entityId })
    for (const relation of selectedTypes) next.append('relationship', relation)
    setParams(next)
  }
  function setRelationships(types: RelationshipType[]) {
    const next = new URLSearchParams(params)
    next.delete('relationship')
    if (types.length !== relationshipTypes.length) {
      for (const type of types) next.append('relationship', type)
    }
    setParams(next, { replace: true })
  }
  return <>
    <PageHeader title={t("Graph Explorer")} description={t("Inspect Neo4j records, traverse their relationships, and follow recommendation paths.")}>
      {inPaths && <Link to={queryPath('/admin/recommendations', { customer, algorithm, alpha: params.get('alpha') })} className="outline-link">{t("Back to recommendations")}</Link>}
    </PageHeader>
    <Panel>
      <EntityForm key={`${kind}/${id}`} kind={kind} seed={id} onExplore={explore} />
      {!inPaths && <fieldset className="relationship-filters">
        <legend>{t("Relationship filters")}</legend>
        <div>{relationshipTypes.map((type) => <label key={type}>
          <input type="checkbox" checked={activeTypes.includes(type)} disabled={activeTypes.length === 1 && activeTypes.includes(type)}
            onChange={(event) => setRelationships(event.target.checked ? [...activeTypes, type] : activeTypes.filter((active) => active !== type))} />
          <span title={type}>{t(type)}</span>
        </label>)}
        <Button variant="ghost" size="sm" disabled={activeTypes.length === relationshipTypes.length} onClick={() => setRelationships([...relationshipTypes])}>{t("Reset filters")}</Button></div>
      </fieldset>}
      {inPaths && <div className="graph-path-context"><GitFork size={17} /><span>{customer} → {product} {t("· shared purchase evidence")}</span></div>}
    </Panel>
    <DataState query={query} label={t("Loading graph")}>{(data) => <GraphResult key={`${data.root_id}/${inPaths ? product : kind}`} data={data} onExplore={explore} paths={inPaths} />}</DataState>
  </>
}
