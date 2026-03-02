import { JIF } from "./schema";

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

const EPSILON = 1e-9;

export function validateJIF(jif: JIF): ValidationResult {
  const errors: ValidationError[] = [];

  const numJugglers = jif.jugglers.length;
  const numLimbs = jif.limbs.length;
  const numProps = jif.props.length;

  // 1. Reference checks
  for (let i = 0; i < numLimbs; i++) {
    if (jif.limbs[i].juggler >= numJugglers) {
      errors.push({
        path: `limbs[${i}].juggler`,
        message: `Juggler index ${jif.limbs[i].juggler} out of range (${numJugglers} jugglers)`,
      });
    }
  }

  for (let i = 0; i < jif.throws.length; i++) {
    const t = jif.throws[i];
    if (t.from >= numLimbs) {
      errors.push({
        path: `throws[${i}].from`,
        message: `Limb index ${t.from} out of range (${numLimbs} limbs)`,
      });
    }
    if (t.to >= numLimbs) {
      errors.push({
        path: `throws[${i}].to`,
        message: `Limb index ${t.to} out of range (${numLimbs} limbs)`,
      });
    }
    if (t.prop !== undefined && t.prop >= numProps) {
      errors.push({
        path: `throws[${i}].prop`,
        message: `Prop index ${t.prop} out of range (${numProps} props)`,
      });
    }
  }

  // 2. limbPermutation structural checks
  const perm = jif.repetition?.limbPermutation;
  if (perm !== undefined) {
    if (perm.length !== numLimbs) {
      errors.push({
        path: "repetition.limbPermutation",
        message: `Length ${perm.length} does not match limbs length ${numLimbs}`,
      });
    } else {
      const seen = new Set<number>();
      for (let i = 0; i < perm.length; i++) {
        if (perm[i] >= numLimbs) {
          errors.push({
            path: `repetition.limbPermutation[${i}]`,
            message: `Value ${perm[i]} out of range (${numLimbs} limbs)`,
          });
        } else if (seen.has(perm[i])) {
          errors.push({
            path: `repetition.limbPermutation[${i}]`,
            message: `Duplicate value ${perm[i]} (not a valid permutation)`,
          });
        } else {
          seen.add(perm[i]);
        }
      }
    }
  }

  // 2b. propPermutation structural checks
  const propPerm = jif.repetition?.propPermutation;
  if (propPerm !== undefined) {
    if (propPerm.length !== numProps) {
      errors.push({
        path: "repetition.propPermutation",
        message: `Length ${propPerm.length} does not match props length ${numProps}`,
      });
    } else {
      const seen = new Set<number>();
      for (let i = 0; i < propPerm.length; i++) {
        if (propPerm[i] >= numProps) {
          errors.push({
            path: `repetition.propPermutation[${i}]`,
            message: `Value ${propPerm[i]} out of range (${numProps} props)`,
          });
        } else if (seen.has(propPerm[i])) {
          errors.push({
            path: `repetition.propPermutation[${i}]`,
            message: `Duplicate value ${propPerm[i]} (not a valid permutation)`,
          });
        } else {
          seen.add(propPerm[i]);
        }
      }
    }
  }

  // 3. Per-prop path checks (only when throw.prop fields are set)
  const allHaveProp = jif.throws.length > 0 && jif.throws.every(t => t.prop !== undefined);
  if (allHaveProp) {
    const period = jif.repetition?.period;

    // Group throws by prop
    const throwsByProp = new Map<number, typeof jif.throws>();
    for (const t of jif.throws) {
      const propIdx = t.prop!;
      if (!throwsByProp.has(propIdx)) throwsByProp.set(propIdx, []);
      throwsByProp.get(propIdx)!.push(t);
    }

    for (const [propIdx, propThrows] of throwsByProp) {
      // Sort by time
      const sorted = [...propThrows].sort((a, b) => a.time - b.time);

      for (let k = 0; k < sorted.length - 1; k++) {
        const curr = sorted[k];
        const next = sorted[k + 1];

        // No overlap: curr.time + curr.duration <= next.time (with epsilon)
        if (curr.time + curr.duration > next.time + EPSILON) {
          errors.push({
            path: `props[${propIdx}]`,
            message: `Throws overlap: throw at time ${curr.time} with duration ${curr.duration} overlaps throw at time ${next.time}`,
          });
        }

        // Continuity: where adjacent in time, to === next.from
        if (Math.abs(curr.time + curr.duration - next.time) < EPSILON) {
          if (curr.to !== next.from) {
            errors.push({
              path: `props[${propIdx}]`,
              message: `Continuity break: throw at time ${curr.time} lands at limb ${curr.to} but next throw at time ${next.time} starts from limb ${next.from}`,
            });
          }
        }
      }

      // Wrap-around check (requires both period and limbPermutation)
      if (period !== undefined && perm !== undefined && sorted.length > 0) {
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const wrappedTime = (last.time + last.duration) % period;

        if (Math.abs(wrappedTime - first.time) < EPSILON) {
          // Adjacent at wrap-around: check continuity via permutation
          if (perm[last.to] !== first.from) {
            errors.push({
              path: `props[${propIdx}]`,
              message: `Wrap-around continuity break: last throw lands at limb ${last.to} but permutation maps it to ${perm[last.to]}, expected ${first.from}`,
            });
          }
        }
      }
    }
  }

  // 4. Single-limb exclusivity: no two throws from the same limb at the same time
  const limbTimeSet = new Set<string>();
  for (let i = 0; i < jif.throws.length; i++) {
    const key = `${jif.throws[i].from}:${jif.throws[i].time}`;
    if (limbTimeSet.has(key)) {
      errors.push({
        path: `throws[${i}]`,
        message: `Two throws from limb ${jif.throws[i].from} at the same time ${jif.throws[i].time}`,
      });
    } else {
      limbTimeSet.add(key);
    }
  }

  return { valid: errors.length === 0, errors };
}
