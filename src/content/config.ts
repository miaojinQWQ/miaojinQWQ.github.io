import { defineCollection, z } from 'astro:content';

const bilingualTextSchema = z.object({
  zh: z.string().min(1),
  en: z.string().min(1),
});

const architectureStageSchema = z.object({
  step: z.string().min(1),
  title: bilingualTextSchema,
  detail: bilingualTextSchema,
});

const projectVisualSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('single'),
    src: z.string().min(1),
    alt: bilingualTextSchema,
    caption: bilingualTextSchema.optional(),
    aspect: z.enum(['16/9', '4/3', '3/2', 'auto']).default('16/9'),
  }),
  z.object({
    kind: z.literal('compare'),
    beforeSrc: z.string().min(1),
    afterSrc: z.string().min(1),
    beforeLabel: bilingualTextSchema,
    afterLabel: bilingualTextSchema,
    alt: bilingualTextSchema,
    caption: bilingualTextSchema.optional(),
  }),
]);

const projects = defineCollection({
  type: 'content',
  schema: z.object({
    order: z.number().int().min(1),
    tier: z.number().int().min(1).max(3).default(1),
    indexTag: bilingualTextSchema,
    domain: bilingualTextSchema,
    title: bilingualTextSchema,
    summary: bilingualTextSchema,
    stack: z.array(z.string().min(1)).min(1),
    repoUrl: z.string().url().optional(),
    details: z.object({
      context: bilingualTextSchema,
      architecture: bilingualTextSchema,
      methodology: bilingualTextSchema,
      architectureStages: z.array(architectureStageSchema).optional(),
      deliverable: bilingualTextSchema,
    }),
    visuals: z.array(projectVisualSchema).default([]),
  }),
});

const notes = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string().min(1),
    title_en: z.string().min(1).optional(),
    summary: z.string().min(1),
    summary_en: z.string().min(1).optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    category: z.string().min(1).default('Engineering'),
    tags: z.array(z.string().min(1)).default([]),
    lang: z.enum(['zh', 'en']).default('zh'),
    draft: z.boolean().default(false),
  }),
});

export const collections = {
  projects,
  notes,
};
