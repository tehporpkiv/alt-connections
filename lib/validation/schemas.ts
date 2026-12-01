import { HiddenColor } from "@prisma/client";
import { z } from "zod";

// Strip ASCII control chars and Unicode bidi/format overrides (homograph / display attacks).
const UNSAFE_CHARS = /[ -​-‏‪-‮⁦-⁩]/g;
const stripUnsafeChars = (s: string) => s.replace(UNSAFE_CHARS, "");

export const wordSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .transform((value) => stripUnsafeChars(value).toUpperCase());

const safeName = (min: number, max: number) =>
  z.string().trim().min(min).max(max).transform(stripUnsafeChars);

export const sourceWordsSchema = z
  .array(wordSchema)
  .length(16)
  .refine((words) => new Set(words).size === words.length, "Source words must be unique.");

export const groupSchema = z
  .object({
    label: safeName(1, 80),
    words: z
      .array(wordSchema)
      .length(4)
      .refine((words) => new Set(words).size === 4, "Group words must be unique."),
    hiddenColor: z.nativeEnum(HiddenColor).optional()
  })
  .strict();

type BoardLike = {
  sourceWords: string[];
  groups: Array<{ words: string[]; hiddenColor?: HiddenColor }>;
};

const groupsMatchSource = (payload: BoardLike) => {
  const allGrouped = payload.groups.flatMap((group) => group.words);
  if (allGrouped.length !== 16) return false;
  if (new Set(allGrouped).size !== 16) return false;
  const source = new Set(payload.sourceWords);
  return allGrouped.every((word) => source.has(word));
};

const colorsValid = (payload: BoardLike) => {
  const withColors = payload.groups.map((g) => g.hiddenColor).filter(Boolean);
  if (withColors.length === 0) return true;
  return new Set(withColors).size === 4;
};

export const boardPayloadSchema = z
  .object({
    title: safeName(1, 120).optional(),
    sourceWords: sourceWordsSchema,
    groups: z.array(groupSchema).length(4),
    difficulty: z.enum(["easy", "medium", "hard", "tricky"]),
    authorName: safeName(1, 80),
    notes: z.string().max(2000).transform(stripUnsafeChars).optional(),
    status: z.enum(["draft", "submission", "approved", "scheduled", "published", "rejected", "retired"])
  })
  .strict()
  .refine(groupsMatchSource, "Groups must use each source word exactly once.")
  .refine(colorsValid, "Each hidden color must be used once.");

export const submissionPayloadSchema = z
  .object({
    title: safeName(1, 120).optional(),
    sourceWords: sourceWordsSchema,
    groups: z.array(groupSchema).length(4),
    difficulty: z.enum(["easy", "medium", "hard", "tricky"]),
    authorName: safeName(1, 80),
    notes: z.string().max(2000).transform(stripUnsafeChars).optional(),
    status: z.enum(["draft", "submission", "approved", "scheduled", "published", "rejected", "retired"]),
    displayName: safeName(1, 60).optional(),
    email: z.string().email().max(254).optional().or(z.literal("")),
    originalWorkAck: z.boolean()
  })
  .strict()
  .refine(groupsMatchSource, "Groups must use each source word exactly once.")
  .refine(colorsValid, "Each hidden color must be used once.");

// Max round score = purple(13) + max bonus(6) = 19. 4 rounds, 60s each.
const MAX_ROUND_SCORE = 19;
const MAX_TOTAL_SCORE = MAX_ROUND_SCORE * 4;
const MAX_ROUND_SECONDS = 60;
const MAX_TOTAL_TIME_REMAINING = MAX_ROUND_SECONDS * 4;

export const scorePayloadSchema = z
  .object({
    playerName: safeName(1, 40),
    scoreTotal: z.number().int().min(0).max(MAX_TOTAL_SCORE),
    roundScores: z.array(z.number().int().min(0).max(MAX_ROUND_SCORE)).length(4),
    totalTimeRemaining: z.number().int().min(0).max(MAX_TOTAL_TIME_REMAINING),
    playDate: z.string().datetime().optional()
  })
  .strict()
  .refine(
    (p) => p.roundScores.reduce((a, b) => a + b, 0) === p.scoreTotal,
    "scoreTotal must equal sum of roundScores"
  );

export const schedulePayloadSchema = z
  .object({
    playDate: z.string().date(),
    boardIds: z.array(z.string().min(1).max(64)).length(4)
  })
  .strict()
  .refine((p) => new Set(p.boardIds).size === p.boardIds.length, "Board IDs must be unique");

export const workshopPetitionSchema = z
  .object({
    displayName: safeName(1, 60),
    contactEmail: z.string().email().max(254).optional().or(z.literal("")),
    message: z.string().trim().min(10).max(1200).transform(stripUnsafeChars),
    sourceWords: sourceWordsSchema
  })
  .strict();
