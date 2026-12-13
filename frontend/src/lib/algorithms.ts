import type { Algorithm } from '@/lib/types'

export const algorithms: Record<Algorithm, { name: string; method: string; tradeoff: string }> = {
  jaccard: {
    name: 'Jaccard',
    method: 'Compares customers by the intersection and union of their purchase sets. Unseen products are ranked by the sum of similarities across up to 20 neighbors.',
    tradeoff: 'Led precision, recall, F1 and execution time in this experiment. Sparse or new customer histories offer fewer neighbor signals.',
  },
  cosine: {
    name: 'Cosine',
    method: 'Compares products by the overlap in their buyer sets, adjusted for the size of each set. It sums similarities to products the customer has purchased.',
    tradeoff: 'Reached the widest catalog coverage in this experiment. Products with few buyers offer weaker evidence, and scoring requires more comparisons.',
  },
  hybrid: {
    name: 'Hybrid',
    method: 'Normalizes both rankings by their respective maximum scores, then blends Jaccard and cosine using α and 1 − α.',
    tradeoff: 'Lets you adjust the mix of customer and product evidence. It runs both strategies, and α = 0.5 trailed Jaccard on ranking accuracy in this experiment.',
  },
}

export function parseAlgorithm(value: string | null): Algorithm {
  return value === 'cosine' || value === 'hybrid' ? value : 'jaccard'
}
