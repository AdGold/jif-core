import { expect } from "chai";
import { validateJIF } from "../src/validate";
import { JIF } from "../src/schema";

function makeJIF(overrides: Partial<JIF> = {}): JIF {
  return {
    jugglers: [{}],
    limbs: [
      { juggler: 0, type: "right hand" },
      { juggler: 0, type: "left hand" },
    ],
    props: [{}],
    throws: [],
    timeStretchFactor: 1,
    ...overrides,
  };
}

describe("validateJIF", () => {
  it("validates a valid empty JIF", () => {
    const result = validateJIF(makeJIF());
    expect(result.valid).to.be.true;
    expect(result.errors).to.be.empty;
  });

  it("detects out-of-range throw.from", () => {
    const jif = makeJIF({
      throws: [{ time: 0, duration: 1, from: 5, to: 0 }],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("from"))).to.be.true;
  });

  it("detects out-of-range throw.to", () => {
    const jif = makeJIF({
      throws: [{ time: 0, duration: 1, from: 0, to: 5 }],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("to"))).to.be.true;
  });

  it("detects out-of-range throw.prop", () => {
    const jif = makeJIF({
      throws: [{ time: 0, duration: 1, from: 0, to: 1, prop: 5 }],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("prop"))).to.be.true;
  });

  it("detects out-of-range limb.juggler", () => {
    const jif = makeJIF({
      jugglers: [],
      limbs: [{ juggler: 0, type: "right hand" }],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("juggler"))).to.be.true;
  });

  it("detects limbPermutation wrong length", () => {
    const jif = makeJIF({
      repetition: { limbPermutation: [0] }, // should be length 2
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("limbPermutation"))).to.be.true;
  });

  it("detects limbPermutation duplicate values", () => {
    const jif = makeJIF({
      repetition: { limbPermutation: [0, 0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("Duplicate"))).to.be.true;
  });

  it("detects limbPermutation out-of-range values", () => {
    const jif = makeJIF({
      repetition: { limbPermutation: [0, 5] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("limbPermutation"))).to.be.true;
  });

  it("accepts valid limbPermutation [1, 0]", () => {
    const jif = makeJIF({
      repetition: { limbPermutation: [1, 0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.true;
  });

  it("detects overlapping throws for same prop", () => {
    const jif = makeJIF({
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
        { time: 2, duration: 3, from: 1, to: 0, prop: 0 }, // starts before first throw ends
      ],
      repetition: { period: 6, limbPermutation: [1, 0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("overlap"))).to.be.true;
  });

  it("detects discontinuity between adjacent throws", () => {
    const jif = makeJIF({
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
        { time: 3, duration: 3, from: 0, to: 1, prop: 0 }, // should start from limb 1, not 0
      ],
      repetition: { period: 6, limbPermutation: [1, 0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("Continuity"))).to.be.true;
  });

  it("detects wrap-around discontinuity", () => {
    const jif = makeJIF({
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
        { time: 3, duration: 3, from: 1, to: 1, prop: 0 }, // last.to=1, perm[1]=0 != first.from=0 -> wait, perm[0]=1 != first.from=0
      ],
      repetition: { period: 6, limbPermutation: [0, 1] }, // identity perm, last.to=1, perm[1]=1 != first.from=0
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("Wrap-around") || e.message.includes("Continuity"))).to.be.true;
  });

  it("detects two throws from same limb at same time", () => {
    const jif = makeJIF({
      throws: [
        { time: 0, duration: 1, from: 0, to: 1 },
        { time: 0, duration: 2, from: 0, to: 1 },
      ],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("same time"))).to.be.true;
  });

  it("accumulates multiple errors", () => {
    const jif = makeJIF({
      throws: [
        { time: 0, duration: 1, from: 10, to: 20, prop: 5 }, // all out of range
      ],
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.length).to.be.greaterThan(1);
  });

  it("validates a valid cascade-like throw sequence", () => {
    // 3 props, one each — non-overlapping, no continuity check needed (not adjacent)
    const jif = makeJIF({
      props: [{}, {}, {}],
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
        { time: 1, duration: 3, from: 1, to: 0, prop: 1 },
        { time: 2, duration: 3, from: 0, to: 1, prop: 2 },
      ],
      repetition: { period: 3, limbPermutation: [1, 0], propPermutation: [0, 1, 2] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.true;
  });

  it("detects propPermutation wrong length", () => {
    const jif = makeJIF({
      props: [{}, {}],
      repetition: { propPermutation: [0] }, // should be length 2
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("propPermutation"))).to.be.true;
  });

  it("detects propPermutation duplicate values", () => {
    const jif = makeJIF({
      props: [{}, {}],
      repetition: { propPermutation: [0, 0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.message.includes("Duplicate"))).to.be.true;
  });

  it("detects propPermutation out-of-range values", () => {
    const jif = makeJIF({
      props: [{}, {}],
      repetition: { propPermutation: [0, 5] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.false;
    expect(result.errors.some(e => e.path.includes("propPermutation"))).to.be.true;
  });

  it("accepts valid propPermutation [0]", () => {
    const jif = makeJIF({
      repetition: { propPermutation: [0] },
    });
    const result = validateJIF(jif);
    expect(result.valid).to.be.true;
  });
});
