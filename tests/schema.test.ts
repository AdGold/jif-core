import { expect } from "chai";
import {
  JIFSchema,
  FilledJIFSchema,
  JIFThrowSchema,
  JIFLimbSchema,
} from "../src/schema";

const minimalJIF = {
  jugglers: [],
  limbs: [],
  props: [],
  throws: [],
};

describe("JIFSchema", () => {
  it("accepts a minimal valid JIF", () => {
    const result = JIFSchema.safeParse(minimalJIF);
    expect(result.success).to.be.true;
  });

  it("defaults timeStretchFactor to 1 when not provided", () => {
    const result = JIFSchema.safeParse(minimalJIF);
    expect(result.success).to.be.true;
    if (result.success) {
      expect(result.data.timeStretchFactor).to.equal(1);
    }
  });

  it("accepts a full JIF with all fields", () => {
    const full = {
      meta: { name: "3-cascade", type: "solo", generator: "test", version: "1.0" },
      timeStretchFactor: 2,
      jugglers: [{ name: "A", position: [0, 0, 0], lookAt: [0, 0, 1] }],
      limbs: [
        { juggler: 0, type: "right hand" },
        { juggler: 0, type: "left hand" },
      ],
      props: [{ color: "#ff0000", type: "ball" }],
      throws: [
        { time: 0, duration: 3, from: 0, to: 1, prop: 0 },
      ],
      repetition: { period: 3, limbPermutation: [1, 0], propPermutation: [0] },
    };
    const result = JIFSchema.safeParse(full);
    expect(result.success).to.be.true;
  });

  it("accepts 2-coord position (x, z only)", () => {
    const result = JIFSchema.safeParse({
      jugglers: [{ position: [1.5, 0] }],
      limbs: [], props: [], throws: [],
    });
    expect(result.success).to.be.true;
  });

  it("rejects negative duration", () => {
    const result = JIFThrowSchema.safeParse({
      time: 0, duration: -1, from: 0, to: 1,
    });
    expect(result.success).to.be.false;
  });

  it("rejects zero duration", () => {
    const result = JIFThrowSchema.safeParse({
      time: 0, duration: 0, from: 0, to: 1,
    });
    expect(result.success).to.be.false;
  });

  it("rejects negative time", () => {
    const result = JIFThrowSchema.safeParse({
      time: -1, duration: 1, from: 0, to: 1,
    });
    expect(result.success).to.be.false;
  });

  it("rejects invalid limb type string", () => {
    const result = JIFLimbSchema.safeParse({ juggler: 0, type: "right" });
    expect(result.success).to.be.false;
  });

  it("accepts 'right hand' and 'left hand' limb types", () => {
    expect(JIFLimbSchema.safeParse({ juggler: 0, type: "right hand" }).success).to.be.true;
    expect(JIFLimbSchema.safeParse({ juggler: 0, type: "left hand" }).success).to.be.true;
  });

  it("rejects non-integer throw indices", () => {
    const result = JIFThrowSchema.safeParse({
      time: 0, duration: 1, from: 0.5, to: 1,
    });
    expect(result.success).to.be.false;
  });

  it("rejects negative throw indices", () => {
    const result = JIFThrowSchema.safeParse({
      time: 0, duration: 1, from: -1, to: 1,
    });
    expect(result.success).to.be.false;
  });

  it("rejects zero timeStretchFactor", () => {
    const result = JIFSchema.safeParse({ ...minimalJIF, timeStretchFactor: 0 });
    expect(result.success).to.be.false;
  });

  it("rejects negative timeStretchFactor", () => {
    const result = JIFSchema.safeParse({ ...minimalJIF, timeStretchFactor: -1 });
    expect(result.success).to.be.false;
  });

  it("accepts JIF with optional fields omitted", () => {
    const result = JIFSchema.safeParse({
      jugglers: [{}],
      limbs: [{ juggler: 0, type: "right hand" }],
      props: [{}],
      throws: [],
    });
    expect(result.success).to.be.true;
  });

  it("accepts JIF with repetition having only period", () => {
    const result = JIFSchema.safeParse({
      ...minimalJIF,
      repetition: { period: 3 },
    });
    expect(result.success).to.be.true;
  });
});

describe("FilledJIFSchema", () => {
  it("rejects missing required fields in FilledJIF", () => {
    // Missing name in juggler
    const result = FilledJIFSchema.safeParse({
      jugglers: [{ position: [0, 0, 0], lookAt: [0, 0, 1] }],
      limbs: [],
      props: [],
      throws: [],
      timeStretchFactor: 1,
      repetition: { period: 1, limbPermutation: [] },
    });
    expect(result.success).to.be.false;
  });
});
