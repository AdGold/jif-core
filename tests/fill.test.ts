import { expect } from "chai";
import { fillJIF, generateThrows } from "../src/fill";
import { JIF } from "../src/schema";

function makeJIF(overrides: Partial<JIF> = {}): JIF {
  return {
    timeStretchFactor: 1,
    jugglers: [{}],
    limbs: [
      { juggler: 0, type: "right hand" },
      { juggler: 0, type: "left hand" },
    ],
    props: [{}],
    throws: [],
    ...overrides,
  };
}

describe("fillJIF", () => {
  describe("timeStretchFactor", () => {
    it("defaults timeStretchFactor to 1 when not set", () => {
      // timeStretchFactor=1 is the Zod default; fillJIF preserves it
      expect(fillJIF(makeJIF()).timeStretchFactor).to.equal(1);
    });

    it("preserves explicit timeStretchFactor", () => {
      const filled = fillJIF(makeJIF({ timeStretchFactor: 2.5 }));
      expect(filled.timeStretchFactor).to.equal(2.5);
    });
  });

  describe("props defaults", () => {
    it("fills first prop color as red (first in palette)", () => {
      const filled = fillJIF(makeJIF({ props: [{}] }));
      expect(filled.props[0].color).to.equal('#c0392b');
    });

    it("cycles through color palette for multiple props", () => {
      const filled = fillJIF(makeJIF({ props: [{}, {}, {}] }));
      expect(filled.props[0].color).to.equal('#c0392b');  // red
      expect(filled.props[1].color).to.equal('#0c0d5d');  // blue
      expect(filled.props[2].color).to.equal('#f45d20');  // orange
    });

    it("fills missing prop type with 'club'", () => {
      const filled = fillJIF(makeJIF({ props: [{}] }));
      expect(filled.props[0].type).to.equal("club");
    });

    it("preserves explicit prop color", () => {
      const filled = fillJIF(makeJIF({ props: [{ color: "#ff0000" }] }));
      expect(filled.props[0].color).to.equal("#ff0000");
    });

    it("preserves explicit prop type", () => {
      const filled = fillJIF(makeJIF({ props: [{ type: "ball" }] }));
      expect(filled.props[0].type).to.equal("ball");
    });
  });

  describe("juggler defaults", () => {
    it("fills solo juggler name as 'A'", () => {
      const filled = fillJIF(makeJIF({ jugglers: [{}] }));
      expect(filled.jugglers[0].name).to.equal("A");
    });

    it("fills juggler names using excel-column style (A, B, ..., Z, AA, ...)", () => {
      const jugglers = Array.from({ length: 28 }, () => ({}));
      const limbs = Array.from({ length: 28 * 2 }, (_, i) => ({
        juggler: Math.floor(i / 2),
        type: (i % 2 === 0 ? "right hand" : "left hand") as "right hand" | "left hand",
      }));
      const filled = fillJIF({ timeStretchFactor: 1, jugglers, limbs, props: [], throws: [] });
      expect(filled.jugglers[0].name).to.equal("A");
      expect(filled.jugglers[25].name).to.equal("Z");
      expect(filled.jugglers[26].name).to.equal("AA");
      expect(filled.jugglers[27].name).to.equal("AB");
    });

    it("fills solo juggler lookAt as [0,0,1]", () => {
      const filled = fillJIF(makeJIF({ jugglers: [{}] }));
      expect(filled.jugglers[0].lookAt).to.deep.equal([0, 0, 1]);
    });

    it("fills 2-juggler lookAt as [0,0,0]", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 0, type: "left hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 1, type: "left hand" },
        ],
      }));
      expect(filled.jugglers[0].lookAt).to.deep.equal([0, 0, 0]);
      expect(filled.jugglers[1].lookAt).to.deep.equal([0, 0, 0]);
    });

    it("fills solo juggler position as [0,0,0]", () => {
      const filled = fillJIF(makeJIF({ jugglers: [{}] }));
      expect(filled.jugglers[0].position).to.deep.equal([0, 0, 0]);
    });

    it("fills 2-juggler positions in XZ plane (y=0) on adaptive-radius circle", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 0, type: "left hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 1, type: "left hand" },
        ],
      }));
      const radius = 1.2 + 2 * 0.2; // 1.6
      // y=0 for both
      expect(filled.jugglers[0].position[1]).to.equal(0);
      expect(filled.jugglers[1].position[1]).to.equal(0);
      // distance from origin = radius in XZ plane
      const pos0 = filled.jugglers[0].position;
      const pos1 = filled.jugglers[1].position;
      const dist0 = Math.sqrt(pos0[0] ** 2 + pos0[2] ** 2);
      const dist1 = Math.sqrt(pos1[0] ** 2 + pos1[2] ** 2);
      expect(dist0).to.be.closeTo(radius, 1e-3);
      expect(dist1).to.be.closeTo(radius, 1e-3);
      // Opposite sides: sum ≈ [0,0,0]
      expect(pos0[0] + pos1[0]).to.be.closeTo(0, 1e-3);
      expect(pos0[2] + pos1[2]).to.be.closeTo(0, 1e-3);
    });

    it("normalises 2-coord position to [x, 0, z]", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{ position: [1, 2] }],
      }));
      expect(filled.jugglers[0].position).to.deep.equal([1, 0, 2]);
    });

    it("preserves explicit juggler name", () => {
      const filled = fillJIF(makeJIF({ jugglers: [{ name: "Z" }] }));
      expect(filled.jugglers[0].name).to.equal("Z");
    });

    it("fills N-juggler positions evenly on circle in XZ plane", () => {
      const filled = fillJIF({
        timeStretchFactor: 1,
        jugglers: [{}, {}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 2, type: "right hand" },
        ],
        props: [],
        throws: [],
      });
      const radius = 1.2 + 3 * 0.2; // 1.8
      for (const j of filled.jugglers) {
        expect(j.position[1]).to.equal(0); // y=0 (XZ plane)
        const dist = Math.sqrt(j.position[0] ** 2 + j.position[2] ** 2);
        expect(dist).to.be.closeTo(radius, 1e-3);
      }
    });
  });

  describe("repetition.period", () => {
    it("defaults period to 1 for empty throws", () => {
      const filled = fillJIF(makeJIF({ throws: [] }));
      expect(filled.repetition.period).to.equal(1);
    });

    it("computes period as max(time + duration)", () => {
      const filled = fillJIF(makeJIF({
        throws: [
          { time: 0, duration: 3, from: 0, to: 1 },
          { time: 1, duration: 3, from: 1, to: 0 },
          { time: 2, duration: 3, from: 0, to: 1 },
        ],
      }));
      expect(filled.repetition.period).to.equal(5); // max is 2+3=5
    });

    it("preserves explicit period", () => {
      const filled = fillJIF(makeJIF({
        throws: [{ time: 0, duration: 1, from: 0, to: 1 }],
        repetition: { period: 10 },
      }));
      expect(filled.repetition.period).to.equal(10);
    });
  });

  describe("repetition.limbPermutation", () => {
    it("computes identity permutation for no throws", () => {
      const filled = fillJIF(makeJIF({ throws: [] }));
      expect(filled.repetition.limbPermutation).to.deep.equal([0, 1]);
    });

    it("preserves explicit limbPermutation", () => {
      const filled = fillJIF(makeJIF({
        repetition: { limbPermutation: [0, 1] },
      }));
      expect(filled.repetition.limbPermutation).to.deep.equal([0, 1]);
    });

    it("produces limbPermutation of correct length", () => {
      const jif: JIF = {
        timeStretchFactor: 1,
        jugglers: [{}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 0, type: "left hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 1, type: "left hand" },
        ],
        props: [],
        throws: [],
      };
      const filled = fillJIF(jif);
      expect(filled.repetition.limbPermutation.length).to.equal(4);
    });
  });

  describe("repetition.propPermutation", () => {
    it("computes identity propPermutation for no throws (1 prop)", () => {
      const filled = fillJIF(makeJIF({ throws: [], props: [{}] }));
      expect(filled.repetition.propPermutation).to.deep.equal([0]);
    });

    it("preserves explicit propPermutation", () => {
      const filled = fillJIF(makeJIF({
        props: [{}, {}],
        repetition: { propPermutation: [1, 0] },
      }));
      expect(filled.repetition.propPermutation).to.deep.equal([1, 0]);
    });

    it("computes identity propPermutation for 3-cascade", () => {
      // 3 props, each thrown once per period, identity because each prop
      // returns to the same "slot" each period
      const jif = makeJIF({
        props: [{}, {}, {}],
        throws: [
          { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
          { time: 1, duration: 3, from: 1, to: 0, prop: 1 },
          { time: 2, duration: 3, from: 0, to: 1, prop: 2 },
        ],
        repetition: { period: 3, limbPermutation: [1, 0] },
      });
      const filled = fillJIF(jif);
      expect(filled.repetition.propPermutation).to.deep.equal([0, 1, 2]);
    });

    it("computes [1, 0] propPermutation for sync-hold with hand-swap", () => {
      // Each hand holds its prop for a full period; with limbPermutation=[1,0]
      // prop 0 moves from RH slot to LH slot → propPermutation[0]=1
      // prop 1 moves from LH slot to RH slot → propPermutation[1]=0
      const jif = makeJIF({
        props: [{}, {}],
        throws: [
          { time: 0, duration: 2, from: 0, to: 0, prop: 0 }, // RH holds prop 0
          { time: 0, duration: 2, from: 1, to: 1, prop: 1 }, // LH holds prop 1
        ],
        repetition: { period: 2, limbPermutation: [1, 0] },
      });
      const filled = fillJIF(jif);
      expect(filled.repetition.propPermutation).to.deep.equal([1, 0]);
    });

    it("produces propPermutation of correct length", () => {
      const jif = makeJIF({ props: [{}, {}, {}], throws: [] });
      const filled = fillJIF(jif);
      expect(filled.repetition.propPermutation.length).to.equal(3);
    });
  });

  describe("prop assignment (when prop not set on throws)", () => {
    it("assigns prop 0 to a single throw", () => {
      const jif = makeJIF({
        throws: [{ time: 0, duration: 1, from: 0, to: 1 }],
      });
      const filled = fillJIF(jif);
      expect(filled.throws[0].prop).to.equal(0);
    });

    it("assigns separate props to concurrent throws from different limbs", () => {
      const jif = makeJIF({
        props: [{}, {}],
        throws: [
          { time: 0, duration: 2, from: 0, to: 0 },
          { time: 0, duration: 2, from: 1, to: 1 },
        ],
        repetition: { period: 2, limbPermutation: [1, 0] },
      });
      const filled = fillJIF(jif);
      const props = filled.throws.map(t => t.prop);
      expect(props).to.have.length(2);
      expect(new Set(props).size).to.equal(2); // distinct
    });

    it("creates enough props to cover all throws", () => {
      const jif = makeJIF({
        props: [],
        throws: [
          { time: 0, duration: 3, from: 0, to: 1 },
          { time: 1, duration: 3, from: 1, to: 0 },
          { time: 2, duration: 3, from: 0, to: 1 },
        ],
      });
      const filled = fillJIF(jif);
      expect(filled.props.length).to.be.greaterThan(0);
      expect(filled.throws.every(t => t.prop !== undefined)).to.be.true;
    });
  });
});

describe("generateThrows", () => {
  it("yields all throws exactly once without repetition", () => {
    const jif: JIF = {
      timeStretchFactor: 1,
      jugglers: [{}],
      limbs: [{ juggler: 0, type: "right hand" }, { juggler: 0, type: "left hand" }],
      props: [{}],
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
        { time: 1, duration: 3, from: 1, to: 0, prop: 0 },
      ],
    };
    const gen = generateThrows(jif);
    const results = [gen.next().value, gen.next().value];
    expect(gen.next().done).to.be.true;
    expect(results[0].iteration).to.equal(0);
    expect(results[0].time).to.equal(0);
    expect(results[1].time).to.equal(1);
  });

  it("offsets time by period in each iteration", () => {
    const jif: JIF = {
      timeStretchFactor: 1,
      jugglers: [{}],
      limbs: [{ juggler: 0, type: "right hand" }, { juggler: 0, type: "left hand" }],
      props: [{}],
      throws: [{ time: 0, duration: 3, from: 0, to: 1, prop: 0 }],
      repetition: { period: 3, limbPermutation: [0, 1], propPermutation: [0] },
    };
    const results: ReturnType<typeof generateThrows> extends Generator<infer T> ? T[] : never = [];
    const gen = generateThrows(jif);
    for (let i = 0; i < 3; i++) results.push(gen.next().value);
    expect(results[0].time).to.equal(0);
    expect(results[1].time).to.equal(3);
    expect(results[2].time).to.equal(6);
    expect(results[0].iteration).to.equal(0);
    expect(results[1].iteration).to.equal(1);
    expect(results[2].iteration).to.equal(2);
  });

  it("applies limbPermutation each iteration", () => {
    const jif: JIF = {
      timeStretchFactor: 1,
      jugglers: [{}],
      limbs: [{ juggler: 0, type: "right hand" }, { juggler: 0, type: "left hand" }],
      props: [{}, {}],
      throws: [{ time: 0, duration: 2, from: 0, to: 1, prop: 0 }],
      repetition: { period: 2, limbPermutation: [1, 0], propPermutation: [0] },
    };
    const gen = generateThrows(jif);
    const t0 = gen.next().value; // iteration 0: from=0, to=1
    const t1 = gen.next().value; // iteration 1: from=limbPerm[0]=1, to=limbPerm[1]=0
    expect(t0.from).to.equal(0);
    expect(t0.to).to.equal(1);
    expect(t1.from).to.equal(1);
    expect(t1.to).to.equal(0);
  });

  it("applies propPermutation each iteration", () => {
    const jif: JIF = {
      timeStretchFactor: 1,
      jugglers: [{}],
      limbs: [{ juggler: 0, type: "right hand" }, { juggler: 0, type: "left hand" }],
      props: [{}, {}],
      throws: [
        { time: 0, duration: 2, from: 0, to: 0, prop: 0 },
        { time: 0, duration: 2, from: 1, to: 1, prop: 1 },
      ],
      repetition: { period: 2, limbPermutation: [1, 0], propPermutation: [1, 0] },
    };
    const gen = generateThrows(jif);
    const t0 = gen.next().value; // iter 0, throw 0: prop=propPerm[0]=0
    const t1 = gen.next().value; // iter 0, throw 1: prop=propPerm[1]=1
    const t2 = gen.next().value; // iter 1, throw 0: prop=propPerm[0] after one perm: propPerm[0]=1
    expect(t0.prop).to.equal(0);
    expect(t1.prop).to.equal(1);
    expect(t2.prop).to.equal(1); // propPerm applied: [1,0][0]=1
  });
});
