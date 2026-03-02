import { JIF, FilledJIF, JIFThrow } from "./schema";

const DEFAULT_PROP_COLORS = [
  '#c0392b', // red
  '#0c0d5d', // blue
  '#f45d20', // orange
  '#ed4694', // pink
  '#6f5499', // violet
  '#00dc3c', // green
  '#ffd700', // yellow
  '#f2f2f2', // white
];
const DEFAULT_PROP_TYPE = "club";

// Excel-column-style naming: A, B, ..., Z, AA, AB, ...  (matches passist)
function jugglerName(i: number): string {
  i++;
  let name = '';
  do {
    const mod = (i - 1) % 26;
    name = String.fromCharCode(65 + mod) + name;
    i = Math.floor((i - mod) / 26);
  } while (i);
  return name;
}

function computeJugglerPositions(count: number): [number, number, number][] {
  if (count === 1) return [[0, 0, 0]];
  // XZ plane (y=0 is ground), adaptive radius (same formula as passist)
  const radius = 1.2 + count * 0.2;
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return Array.from({ length: count }, (_, i) => {
    const a = (Math.PI * 2 * i) / count;
    return [round(radius * Math.cos(a)), 0, round(radius * Math.sin(a))];
  });
}

function normaliseCoords(arr: number[]): [number, number, number] {
  if (arr.length >= 3) return [arr[0], arr[1], arr[2]];
  // 2-coord form: interpret as x/z, y=0 (matches passist)
  return [arr[0], 0, arr[1]];
}

// --- Prop assignment and propPermutation computation ---

interface CatchEvent { time: number; to: number; prop: number; }

function insertCatchSorted(arr: CatchEvent[], event: CatchEvent): void {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].time <= event.time) lo = mid + 1;
    else hi = mid;
  }
  arr.splice(lo, 0, event);
}

/**
 * Assign prop indices to throws (when not already set) and compute propPermutation.
 *
 * For `allHaveProps=true`: skips assignment, only computes propPermutation by running
 * a catch-queue simulation over two iterations.
 *
 * For `allHaveProps=false`: runs the full passist-style assignment (simulation with
 * lazy prop creation) plus two iterations for propPermutation.
 *
 * Returns updated throws array and propPermutation (undefined if no period).
 */
function assignPropsAndPermutation(
  inputThrows: JIFThrow[],
  numLimbs: number,
  period: number | undefined,
  limbPermutation: number[]
): { throws: JIFThrow[]; propPermutation: number[] | undefined; totalProps: number } {
  if (inputThrows.length === 0) {
    return { throws: [], propPermutation: period !== undefined ? [] : undefined, totalProps: 0 };
  }

  const allHaveProps = inputThrows.every(t => t.prop !== undefined);
  const sorted = [...inputThrows].sort((a, b) => a.time - b.time);

  if (allHaveProps) {
    // --- Strategy A: props already assigned, just compute propPermutation ---
    const nProps = 1 + Math.max(...sorted.map(t => t.prop!));
    const propOrder: number[] = [];

    if (period === undefined) {
      return { throws: sorted, propPermutation: undefined, totalProps: nProps };
    }

    // Build catch queue from iteration 0 (identity limbPerm)
    const catches: CatchEvent[] = [];
    for (const t of sorted) {
      propOrder.push(t.prop!);
      insertCatchSorted(catches, { time: t.time + t.duration, to: t.to, prop: t.prop! });
    }

    // Iteration 1: simulate with permuted limbs to find propPermutation
    const holding: number[][] = Array.from({ length: numLimbs }, () => []);
    const propPermutation: (number | undefined)[] = [];
    let permutationCount = 0;

    for (let i = 0; i < sorted.length; i++) {
      const t = sorted[i];
      const time = period + t.time;
      const from = limbPermutation[t.from];
      const to = limbPermutation[t.to];

      while (catches.length > 0 && catches[0].time <= time) {
        const c = catches.shift()!;
        holding[c.to].push(c.prop);
      }

      let prop: number;
      if (holding[from].length > 0) {
        prop = holding[from].shift()!;
      } else {
        prop = nProps; // shouldn't occur for valid JIF; treated as identity
      }

      insertCatchSorted(catches, { time: time + t.duration, to, prop });

      const fromProp = propOrder[i];
      if (propPermutation[fromProp] === undefined) {
        propPermutation[fromProp] = prop < nProps ? prop : fromProp; // guard bad JIF
        permutationCount++;
      }
      if (permutationCount === nProps) break;
    }

    // Fill any gaps with identity
    const finalPropPerm: number[] = Array.from({ length: nProps }, (_, i) =>
      propPermutation[i] !== undefined ? propPermutation[i]! : i
    );
    return { throws: sorted, propPermutation: finalPropPerm, totalProps: nProps };

  } else {
    // --- Strategy B: assign props via simulation, then compute propPermutation ---
    const holding: number[][] = Array.from({ length: numLimbs }, () => []);
    const catches: CatchEvent[] = [];
    const resultThrows: JIFThrow[] = sorted.map(t => ({ ...t }));

    let nProps = 0;
    let currentLimbPerm = [...Array(numLimbs).keys()];
    const propOrder: number[] = [];
    const propPermutation: (number | undefined)[] = [];
    let permutationCount = 0;

    const maxIter = period !== undefined ? 2 : 1;

    outer: for (let iteration = 0; iteration < maxIter; iteration++) {
      const baseTime = iteration * (period ?? 0);

      for (let i = 0; i < sorted.length; i++) {
        const t = sorted[i];
        const time = baseTime + t.time;
        const from = currentLimbPerm[t.from];
        const to = currentLimbPerm[t.to];

        while (catches.length > 0 && catches[0].time <= time) {
          const c = catches.shift()!;
          holding[c.to].push(c.prop);
        }

        let prop: number;
        if (holding[from].length > 0) {
          prop = holding[from].shift()!;
        } else {
          prop = nProps++;
        }

        insertCatchSorted(catches, { time: time + t.duration, to, prop });

        if (iteration === 0) {
          resultThrows[i] = { ...resultThrows[i], prop };
          propOrder.push(prop);
        } else {
          const fromProp = propOrder[i];
          if (propPermutation[fromProp] === undefined) {
            propPermutation[fromProp] = prop;
            permutationCount++;
          }
          if (permutationCount === nProps) break outer;
        }
      }

      if (period !== undefined) {
        currentLimbPerm = currentLimbPerm.map(v => limbPermutation[v]);
      }
    }

    const finalPropPerm: number[] = Array.from({ length: nProps }, (_, i) =>
      propPermutation[i] !== undefined ? propPermutation[i]! : i
    );
    return {
      throws: resultThrows,
      propPermutation: period !== undefined ? finalPropPerm : undefined,
      totalProps: nProps,
    };
  }
}

export function fillJIF(jif: JIF): FilledJIF {
  const numJugglers = jif.jugglers.length;
  const numLimbs = jif.limbs.length;
  const isSolo = numJugglers <= 1;

  // 1. timeStretchFactor
  const timeStretchFactor = jif.timeStretchFactor ?? 1;

  // 2. Fill jugglers (XZ-plane positions, adaptive radius, excel-column names)
  const positions = computeJugglerPositions(numJugglers);
  const defaultLookAt: [number, number, number] = isSolo ? [0, 0, 1] : [0, 0, 0];
  const jugglers = jif.jugglers.map((j, i) => ({
    name:     j.name ?? jugglerName(i),
    position: j.position != null ? normaliseCoords(j.position) : positions[i],
    lookAt:   j.lookAt   != null ? normaliseCoords(j.lookAt)   : defaultLookAt,
  }));

  // 3. repetition.period
  let period = jif.repetition?.period;
  if (period === undefined) {
    period = jif.throws.length === 0
      ? 1
      : Math.max(...jif.throws.map(t => t.time + t.duration));
  }

  // 4. repetition.limbPermutation (default: identity)
  let limbPermutation = jif.repetition?.limbPermutation ?? [...Array(numLimbs).keys()];
  if (limbPermutation.length < numLimbs) {
    limbPermutation = [...limbPermutation, ...Array.from(
      { length: numLimbs - limbPermutation.length },
      (_, k) => limbPermutation.length + k
    )];
  }

  // 5. Prop assignment + propPermutation
  let propPermutation = jif.repetition?.propPermutation;
  let finalThrows = jif.throws;

  if (propPermutation === undefined) {
    const result = assignPropsAndPermutation(jif.throws, numLimbs, period, limbPermutation);
    finalThrows = result.throws;
    propPermutation = result.propPermutation ?? [];
  }

  // Total number of props needed
  const numPropsFromThrows =
    finalThrows.length > 0 && finalThrows.every(t => t.prop !== undefined)
      ? 1 + Math.max(...finalThrows.map(t => t.prop!))
      : 0;
  const totalProps = Math.max(jif.props.length, numPropsFromThrows);

  // Extend propPermutation to correct length with identity
  if (propPermutation.length < totalProps) {
    propPermutation = [
      ...propPermutation,
      ...Array.from({ length: totalProps - propPermutation.length }, (_, k) => propPermutation!.length + k),
    ];
  }

  // 6. Fill props (cycle through color palette)
  const props = Array.from({ length: totalProps }, (_, i) => ({
    color: (jif.props[i]?.color) ?? DEFAULT_PROP_COLORS[i % DEFAULT_PROP_COLORS.length],
    type:  (jif.props[i]?.type)  ?? DEFAULT_PROP_TYPE,
  }));

  return {
    ...jif,
    timeStretchFactor,
    jugglers,
    props,
    throws: finalThrows,
    repetition: { period, limbPermutation, propPermutation },
  };
}

// --- generateThrows utility ---

export interface GeneratedThrow {
  time: number;
  duration: number;
  from: number;
  to: number;
  prop?: number;
  label?: string;
  iteration: number;
}

/**
 * Generate throws from a JIF across repetitions, applying limb and prop permutations each period.
 * Yields throws with absolute `time`, permuted `from`/`to`/`prop`, and `iteration` counter.
 * Without `repetition.period`, yields all throws exactly once (iteration=0).
 */
export function* generateThrows(jif: Pick<JIF, 'throws' | 'limbs' | 'props' | 'repetition'>): Generator<GeneratedThrow> {
  const period = jif.repetition?.period;
  const limbPerm0 = jif.repetition?.limbPermutation;
  const propPerm0 = jif.repetition?.propPermutation;
  const numLimbs = jif.limbs.length;
  const numProps = jif.props.length;

  let limbPermutation = [...Array(numLimbs).keys()];
  let propPermutation: number[] | undefined = propPerm0 ? [...Array(numProps).keys()] : undefined;

  let iteration = 0;
  let baseTime = 0;

  while (true) {
    for (const t of jif.throws) {
      const result: GeneratedThrow = {
        ...t,
        time:      baseTime + t.time,
        from:      limbPermutation[t.from],
        to:        limbPermutation[t.to],
        iteration,
      };
      if (propPermutation !== undefined && t.prop !== undefined) {
        result.prop = propPermutation[t.prop];
      }
      yield result;
    }

    if (!period) break;

    baseTime += period;
    if (limbPerm0) limbPermutation = limbPermutation.map(v => limbPerm0[v]);
    if (propPermutation && propPerm0) propPermutation = propPermutation.map(v => propPerm0[v]);
    iteration++;
  }
}
