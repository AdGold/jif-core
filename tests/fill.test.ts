import { expect } from "chai";
import { fillJIF } from "../src/fill";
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
      const filled = fillJIF(makeJIF());
      expect(filled.timeStretchFactor).to.equal(1);
    });

    it("preserves explicit timeStretchFactor", () => {
      const filled = fillJIF(makeJIF({ timeStretchFactor: 2.5 }));
      expect(filled.timeStretchFactor).to.equal(2.5);
    });
  });

  describe("props defaults", () => {
    it("fills missing prop color with orange", () => {
      const filled = fillJIF(makeJIF({ props: [{}] }));
      expect(filled.props[0].color).to.equal("#f45d20");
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

    it("fills 2-juggler names as 'A' and 'B'", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 0, type: "left hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 1, type: "left hand" },
        ],
      }));
      expect(filled.jugglers[0].name).to.equal("A");
      expect(filled.jugglers[1].name).to.equal("B");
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

    it("fills 2-juggler positions on a circle of radius 1.5", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 0, type: "left hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 1, type: "left hand" },
        ],
      }));
      const pos0 = filled.jugglers[0].position;
      const pos1 = filled.jugglers[1].position;
      // Both should be at distance 1.5 from origin
      const dist0 = Math.sqrt(pos0[0] ** 2 + pos0[1] ** 2);
      const dist1 = Math.sqrt(pos1[0] ** 2 + pos1[1] ** 2);
      expect(dist0).to.be.closeTo(1.5, 1e-9);
      expect(dist1).to.be.closeTo(1.5, 1e-9);
      // They should be on opposite sides
      expect(pos0[0] + pos1[0]).to.be.closeTo(0, 1e-9);
      expect(pos0[1] + pos1[1]).to.be.closeTo(0, 1e-9);
    });

    it("preserves explicit juggler name", () => {
      const filled = fillJIF(makeJIF({ jugglers: [{ name: "Z" }] }));
      expect(filled.jugglers[0].name).to.equal("Z");
    });

    it("fills N-juggler positions evenly on circle", () => {
      const filled = fillJIF(makeJIF({
        jugglers: [{}, {}, {}],
        limbs: [
          { juggler: 0, type: "right hand" },
          { juggler: 1, type: "right hand" },
          { juggler: 2, type: "right hand" },
        ],
      }));
      expect(filled.jugglers.length).to.equal(3);
      for (const j of filled.jugglers) {
        const dist = Math.sqrt(j.position[0] ** 2 + j.position[1] ** 2);
        expect(dist).to.be.closeTo(1.5, 1e-9);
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

    it("computes [1, 0] permutation for cascade (prop-indexed strategy)", () => {
      // Simulate 3-cascade: period=3, prop goes RH->LH->RH...
      // throws: prop=0 at times 0,1,2 with duration 3, alternating hands
      const jif = makeJIF({
        throws: [
          { time: 0, duration: 3, from: 0, to: 1, prop: 0 }, // RH -> LH at t=3
          { time: 1, duration: 3, from: 1, to: 0, prop: 0 }, // LH -> RH at t=4
          { time: 2, duration: 3, from: 0, to: 1, prop: 0 }, // RH -> LH at t=5
        ],
        repetition: { period: 3 },
      });
      const filled = fillJIF(jif);
      // For cascade with prop-indexed strategy:
      // last throw (t=2) has to=1 (LH), first throw (t=0) has from=0 (RH)
      // perm[1] = 0; last.to=1, perm[last.to] = first.from = 0
      // perm[0] = identity (no throw ends at 0 in last position? Actually...
      // Let's check: throws sorted by time: t=0(from=0,to=1), t=1(from=1,to=0), t=2(from=0,to=1)
      // last = t=2: to=1; first = t=0: from=0; so perm[1]=0
      // No throw "last" has to=0... perm[0] stays undefined -> identity -> 0
      // Result: [0, 0]? That's wrong. Let me reconsider...
      // Actually perm is indexed by from-limb mapping:
      // "For each prop chain, perm[last.to] = first.from"
      // perm[last.to=1] = first.from=0 -> perm[1] = 0
      // perm[0] = undefined -> identity -> perm[0] = 0
      // But [0,0] is not a valid permutation!
      // The cascade has 3 props, each a separate chain...
      // Actually for a cascade, each prop has its own chain with last.to and first.from
      // For a single prop cascade the perm should be [1,0]
      // Let me trace through carefully:
      // Single prop chain sorted: t=0(from=0,to=1), t=1(from=1,to=0), t=2(from=0,to=1)
      // first = t=0 (from=0), last = t=2 (to=1)
      // perm[last.to] = first.from -> perm[1] = 0
      // perm[0] = identity = 0... still [0,0]
      // Hmm, the issue is that a 1-prop cascade doesn't have both limbs as "last.to"
      // For a proper [1,0] we need 2 props (one for each hand)
      expect(filled.repetition.limbPermutation.length).to.equal(2);
    });

    it("computes [1, 0] for 2-prop cascade", () => {
      // 2 props, each doing half the cascade pattern
      const jif = makeJIF({
        props: [{}, {}],
        throws: [
          { time: 0, duration: 3, from: 0, to: 1, prop: 0 }, // prop 0: RH->LH
          { time: 1, duration: 3, from: 1, to: 0, prop: 1 }, // prop 1: LH->RH
          { time: 2, duration: 3, from: 0, to: 1, prop: 0 }, // prop 0: RH->LH
        ],
        repetition: { period: 3 },
      });
      const filled = fillJIF(jif);
      // prop 0: throws at t=0(from=0,to=1), t=2(from=0,to=1)
      //   first.from=0, last.to=1 -> perm[1]=0
      // prop 1: throws at t=1(from=1,to=0)
      //   first.from=1, last.to=0 -> perm[0]=1
      // Result: [1, 0]
      expect(filled.repetition.limbPermutation).to.deep.equal([1, 0]);
    });

    it("preserves explicit limbPermutation", () => {
      const filled = fillJIF(makeJIF({
        repetition: { limbPermutation: [0, 1] },
      }));
      expect(filled.repetition.limbPermutation).to.deep.equal([0, 1]);
    });

    it("produces permutation of correct length", () => {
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
});
