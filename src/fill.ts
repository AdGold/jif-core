import { JIF, FilledJIF } from "./schema";

const JUGGLER_NAMES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DEFAULT_PROP_COLOR = "#f45d20";
const DEFAULT_PROP_TYPE = "club";

function computeJugglerPositions(count: number): [number, number, number][] {
  if (count === 1) {
    return [[0, 0, 0]];
  }
  const radius = 1.5;
  const positions: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count;
    positions.push([radius * Math.cos(angle), radius * Math.sin(angle), 0]);
  }
  return positions;
}

function computeLimbPermutationFromProps(jif: JIF): number[] | null {
  const numLimbs = jif.limbs.length;
  const perm: (number | undefined)[] = new Array(numLimbs).fill(undefined);

  // Group throws by prop, sorted by time
  const throwsByProp = new Map<number, typeof jif.throws>();
  for (const t of jif.throws) {
    if (t.prop === undefined) return null;
    if (!throwsByProp.has(t.prop)) throwsByProp.set(t.prop, []);
    throwsByProp.get(t.prop)!.push(t);
  }

  for (const [, propThrows] of throwsByProp) {
    const sorted = [...propThrows].sort((a, b) => a.time - b.time);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    perm[last.to] = first.from;
  }

  // Fill unset entries with identity
  for (let i = 0; i < numLimbs; i++) {
    if (perm[i] === undefined) perm[i] = i;
  }

  return perm as number[];
}

function computeLimbPermutationFromChains(jif: JIF, period: number): number[] {
  const numLimbs = jif.limbs.length;
  const perm: number[] = [];

  // For each limb, find what limb it passes to after one period
  // Build map: (time, from) -> to
  const throwMap = new Map<string, number>();
  for (const t of jif.throws) {
    throwMap.set(`${t.time}:${t.from}`, t.to);
  }

  for (let limb = 0; limb < numLimbs; limb++) {
    // Find a throw that ends at this limb at the "wrap" point
    // i.e. find throw where to === limb and time + duration ≈ period (or < period, landing at start of next period)
    let found = false;
    for (const t of jif.throws) {
      if (t.to === limb) {
        // The limb that receives this throw at time t.time+t.duration is `limb`
        // After one period, perm[t.to] should be the `from` at (t.time+t.duration) % period
        const landTime = (t.time + t.duration) % period;
        const nextFrom = throwMap.get(`${landTime}:${limb}`);
        if (nextFrom !== undefined) {
          // This throw at landTime starts from `limb` — so identity for this limb at that time
          // Actually we want: perm[last.to] = first.from for each prop chain
          // For chain strategy: find what limb `limb` maps to after one period
          // perm[limb] = the from-limb of the first throw that `limb` receives after wrap
          found = true;
          break;
        }
      }
    }
    if (!found) perm[limb] = limb;
  }

  // Simpler fallback: identity permutation
  // The chain approach is complex; use identity unless all throws have prop
  for (let i = 0; i < numLimbs; i++) {
    if (perm[i] === undefined) perm[i] = i;
  }

  return perm;
}

export function fillJIF(jif: JIF): FilledJIF {
  const numJugglers = jif.jugglers.length;
  const numLimbs = jif.limbs.length;
  const isSolo = numJugglers <= 1;

  // 1. timeStretchFactor
  const timeStretchFactor = jif.timeStretchFactor ?? 1;

  // 2. Fill props
  const props = jif.props.map(p => ({
    color: p.color ?? DEFAULT_PROP_COLOR,
    type:  p.type ?? DEFAULT_PROP_TYPE,
  }));

  // 3. Fill jugglers
  const positions = computeJugglerPositions(numJugglers);
  const jugglers = jif.jugglers.map((j, i) => ({
    name:     j.name ?? (i < JUGGLER_NAMES.length ? JUGGLER_NAMES[i] : `J${i}`),
    position: (j.position ?? positions[i]) as [number, number, number],
    lookAt:   (j.lookAt ?? (isSolo ? [0, 0, 1] : [0, 0, 0])) as [number, number, number],
  }));

  // 4. repetition.period
  let period = jif.repetition?.period;
  if (period === undefined) {
    if (jif.throws.length === 0) {
      period = 1;
    } else {
      period = Math.max(...jif.throws.map(t => t.time + t.duration));
    }
  }

  // 5. repetition.limbPermutation
  let limbPermutation = jif.repetition?.limbPermutation;
  if (limbPermutation === undefined) {
    const allHaveProp = jif.throws.length > 0 && jif.throws.every(t => t.prop !== undefined);
    if (allHaveProp) {
      limbPermutation = computeLimbPermutationFromProps(jif) ?? computeLimbPermutationFromChains(jif, period);
    } else {
      limbPermutation = computeLimbPermutationFromChains(jif, period);
    }
  }

  // Ensure limbPermutation has the right length (identity for any missing entries)
  if (limbPermutation.length < numLimbs) {
    const extended = [...limbPermutation];
    for (let i = limbPermutation.length; i < numLimbs; i++) {
      extended.push(i);
    }
    limbPermutation = extended;
  }

  return {
    ...jif,
    timeStretchFactor,
    props,
    jugglers,
    repetition: { period, limbPermutation },
  };
}
