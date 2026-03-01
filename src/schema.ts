import { z } from "zod";

export const LimbTypeSchema = z.enum(["right hand", "left hand"]);

export const JIFLimbSchema = z.object({
  juggler: z.number().int().nonnegative(),
  type: LimbTypeSchema,
});

export const JIFJugglerSchema = z.object({
  name:     z.string().optional(),
  position: z.array(z.number()).length(3).optional(),  // [x, y, z]
  lookAt:   z.array(z.number()).length(3).optional(),
});

export const JIFPropSchema = z.object({
  color: z.string().optional(),
  type:  z.string().optional(),
});

export const JIFThrowSchema = z.object({
  time:     z.number().nonnegative(),
  duration: z.number().positive(),
  from:     z.number().int().nonnegative(),
  to:       z.number().int().nonnegative(),
  label:    z.string().optional(),
  prop:     z.number().int().nonnegative().optional(),
});

export const JIFRepetitionSchema = z.object({
  period:          z.number().positive().optional(),
  limbPermutation: z.array(z.number().int().nonnegative()).optional(),
}).optional();

export const JIFMetaSchema = z.object({
  name:        z.string().optional(),
  type:        z.string().optional(),
  description: z.string().optional(),
  generator:   z.string().optional(),
  version:     z.string().optional(),
}).optional();

export const JIFSchema = z.object({
  meta:              JIFMetaSchema,
  timeStretchFactor: z.number().positive().optional().default(1),
  jugglers:          z.array(JIFJugglerSchema),
  limbs:             z.array(JIFLimbSchema),
  props:             z.array(JIFPropSchema),
  throws:            z.array(JIFThrowSchema),
  repetition:        JIFRepetitionSchema,
});

// FilledJIF: tighter type returned by fillJIF (no optionals on key fields)
export const FilledJIFSchema = JIFSchema.extend({
  timeStretchFactor: z.number().positive(),
  repetition: z.object({
    period:          z.number().positive(),
    limbPermutation: z.array(z.number().int().nonnegative()),
  }),
  props:    z.array(JIFPropSchema.extend({ color: z.string(), type: z.string() })),
  jugglers: z.array(JIFJugglerSchema.extend({
    name:     z.string(),
    position: z.array(z.number()).length(3),
    lookAt:   z.array(z.number()).length(3),
  })),
});

// Inferred TS types
export type LimbType      = z.infer<typeof LimbTypeSchema>;  // "right hand" | "left hand"
export type JIFLimb       = z.infer<typeof JIFLimbSchema>;
export type JIFJuggler    = z.infer<typeof JIFJugglerSchema>;
export type JIFProp       = z.infer<typeof JIFPropSchema>;
export type JIFThrow      = z.infer<typeof JIFThrowSchema>;
export type JIFRepetition = z.infer<typeof JIFRepetitionSchema>;
export type JIFMeta       = z.infer<typeof JIFMetaSchema>;
export type JIF           = z.infer<typeof JIFSchema>;
export type FilledJIF     = z.infer<typeof FilledJIFSchema>;
