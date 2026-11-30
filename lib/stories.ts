import { coverTypeSchema, genderIdentities, storyStatuses } from "@/lib/properties";
import { z } from "@/lib/zod";

export const storyStatusLabels: Record<StoryStatus, string> = {
  PENDING: "Em análise",
  APPROVED: "Aprovado",
  REJECTED: "Recusado",
};

export type StoryStatus = (typeof storyStatuses)[number];

export const MAX_STORY_MEDIA = 3;

const storyMediaSchema = z.object({
  id: z.string(),
  type: z.enum(["IMAGE", "VIDEO"]),
  url: z.string(),
});

export const storySchema = z.object({
  roomId: z.string(),
  propertyId: z.string(),
  title: z.string(),
  priceCents: z.number(),
  capacity: z.number(),
  acceptedAudiences: z.array(z.enum(genderIdentities)),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  viewed: z.boolean(),
  media: z.array(storyMediaSchema).min(1),
});

export const storyListSchema = z.object({ items: z.array(storySchema) });

export type Story = z.infer<typeof storySchema>;

export const StoryStatusKind = { PENDING: "PENDING", APPROVED: "APPROVED", REJECTED: "REJECTED" } as const satisfies Record<StoryStatus, StoryStatus>;

export const storyStatusTones = { PENDING: "warning", APPROVED: "success", REJECTED: "danger" } as const satisfies Record<StoryStatus, string>;

export const ownerStorySchema = z.object({
  roomId: z.string(),
  title: z.string(),
  propertyId: z.string(),
  propertyTitle: z.string(),
  coverUrl: z.string().nullable(),
  coverType: coverTypeSchema,
  storyMediaCount: z.number(),
  storyStatus: z.enum(storyStatuses),
  storyRejectedReason: z.string().nullable(),
  storyExpiresAt: z.string().nullable(),
});

export const ownerStoryListSchema = z.object({ items: z.array(ownerStorySchema) });

export type OwnerStory = z.infer<typeof ownerStorySchema>;

export function isStoryExpired(expiresAt: string | null): boolean {
  return expiresAt !== null && new Date(expiresAt).getTime() <= Date.now();
}
