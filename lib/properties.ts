import { z } from "@/lib/zod";

export const propertyTypes = ["HOUSE", "APARTMENT", "MOTEL"] as const;
export const propertyStatuses = ["DRAFT", "ACTIVE", "UNAVAILABLE"] as const;
export const roomStatuses = ["AVAILABLE", "UNAVAILABLE", "INACTIVE"] as const;
export const roomVerificationStatuses = ["PENDING", "VERIFIED", "REJECTED"] as const;
export const storyStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const bathroomTypes = ["PRIVATE", "SHARED"] as const;
export const cleaningFrequencies = ["DAILY", "SEVERAL_TIMES_WEEK", "WEEKLY", "BIWEEKLY", "MONTHLY", "ON_DEMAND"] as const;
export const smokingPolicies = ["NOT_ALLOWED", "OUTDOOR_ONLY", "ALLOWED"] as const;
export const genderIdentities = ["MAN", "WOMAN", "TRANS_WOMAN", "TRANS_MAN"] as const;
export const sharedAreaTypes = ["LIVING_ROOM", "KITCHEN", "DINING_ROOM", "LAUNDRY", "BALCONY", "OUTDOOR_AREA", "POOL", "BARBECUE", "GARAGE", "OFFICE", "OTHER"] as const;
export const propertyFeatures = ["WIFI", "ELEVATOR", "DOORMAN", "GATED_ACCESS", "SECURITY_CAMERAS", "ACCESSIBILITY", "PETS_ALLOWED", "SMOKING_ALLOWED", "CLEANING_SERVICE", "UTILITIES_INCLUDED"] as const;
export const roomAmenities = ["AIR_CONDITIONING", "FAN", "WARDROBE", "DESK", "TV", "MINIBAR", "WINDOW", "BALCONY", "BLACKOUT_CURTAINS", "DOOR_LOCK", "BED_LINEN", "TOWELS", "SAFE", "HAIR_DRYER"] as const;
export const publishRequirements = ["DESCRIPTION", "ADDRESS", "PHOTO", "ROOM"] as const;
export const completenessCriteria = [
  "ROOM_DESCRIPTION",
  "ROOM_PHOTOS",
  "ROOM_AMENITIES",
  "ROOM_ADDITIONAL_INFO",
  "PROPERTY_DESCRIPTION",
  "PROPERTY_PHOTOS",
  "PROPERTY_FEATURES",
  "HOUSE_RULES",
  "GENERAL_INFO",
  "SHARED_AREAS",
  "REFERENCE_POINTS",
] as const;
export const brazilianStates = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"] as const;
export const brazilianStateNames: Record<(typeof brazilianStates)[number], string> = {
  AC: "Acre",
  AL: "Alagoas",
  AM: "Amazonas",
  AP: "Amapá",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MG: "Minas Gerais",
  MS: "Mato Grosso do Sul",
  MT: "Mato Grosso",
  PA: "Pará",
  PB: "Paraíba",
  PE: "Pernambuco",
  PI: "Piauí",
  PR: "Paraná",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RO: "Rondônia",
  RR: "Roraima",
  RS: "Rio Grande do Sul",
  SC: "Santa Catarina",
  SE: "Sergipe",
  SP: "São Paulo",
  TO: "Tocantins",
};

export const brazilianStateOptions = brazilianStates
  .map((state) => ({ value: state, label: brazilianStateNames[state], detail: state }))
  .sort((first, second) => first.label.localeCompare(second.label, "pt-BR"));

export type PropertyType = (typeof propertyTypes)[number];
export type PropertyStatus = (typeof propertyStatuses)[number];

export type RoomStatus = (typeof roomStatuses)[number];
export type RoomVerificationStatus = (typeof roomVerificationStatuses)[number];
export type BathroomType = (typeof bathroomTypes)[number];
export type GenderIdentity = (typeof genderIdentities)[number];
export type CleaningFrequency = (typeof cleaningFrequencies)[number];
export type SmokingPolicy = (typeof smokingPolicies)[number];
export type SharedAreaType = (typeof sharedAreaTypes)[number];
export type PublishRequirement = (typeof publishRequirements)[number];
export type CompletenessCriterion = (typeof completenessCriteria)[number];

export const propertyTypeLabels: Record<PropertyType, string> = {
  HOUSE: "Casa",
  APARTMENT: "Apartamento",
  MOTEL: "Motel",
};

export const propertyStatusLabels: Record<PropertyStatus, string> = {
  DRAFT: "Rascunho",
  ACTIVE: "Publicado",
  UNAVAILABLE: "Pausado",
};

export const roomStatusLabels: Record<RoomStatus, string> = {
  AVAILABLE: "Reservável",
  UNAVAILABLE: "Pausado",
  INACTIVE: "Arquivado",
};

export const roomVerificationStatusLabels: Record<RoomVerificationStatus, string> = {
  PENDING: "Em análise",
  VERIFIED: "Verificado",
  REJECTED: "Atenção",
};

export const roomStatusHints: Record<RoomStatus, string> = {
  AVAILABLE: "Aparece na busca e pode ser reservado.",
  UNAVAILABLE: "Pausado por enquanto: não aparece na busca, mas continua cadastrado.",
  INACTIVE: "Arquivado: fora do anúncio e não conta como quarto do imóvel.",
};

export const bathroomTypeLabels: Record<BathroomType, string> = {
  PRIVATE: "Privativo",
  SHARED: "Compartilhado",
};

export const cleaningFrequencyLabels: Record<CleaningFrequency, string> = {
  DAILY: "Todos os dias",
  SEVERAL_TIMES_WEEK: "2 a 3 vezes por semana",
  WEEKLY: "1 vez por semana",
  BIWEEKLY: "A cada 15 dias",
  MONTHLY: "1 vez por mês",
  ON_DEMAND: "Sob demanda",
};

export const smokingPolicyLabels: Record<SmokingPolicy, string> = {
  NOT_ALLOWED: "Não é permitido fumar",
  OUTDOOR_ONLY: "Permitido só em área externa",
  ALLOWED: "Permitido fumar",
};

export function cleaningSummary(hasCleaner: boolean | null, frequency: CleaningFrequency | null): string | null {
  if (hasCleaner === null) return null;
  if (!hasCleaner) return "Sem faxineira";
  return frequency ? `Faxineira · ${cleaningFrequencyLabels[frequency].toLowerCase()}` : "Com faxineira";
}

export const genderIdentityLabels: Record<GenderIdentity, string> = {
  MAN: "Homem",
  WOMAN: "Mulher",
  TRANS_WOMAN: "Mulher trans",
  TRANS_MAN: "Homem trans",
};

export const sharedAreaTypeLabels: Record<SharedAreaType, string> = {
  LIVING_ROOM: "Sala",
  KITCHEN: "Cozinha",
  DINING_ROOM: "Sala de jantar",
  LAUNDRY: "Lavanderia",
  BALCONY: "Varanda",
  OUTDOOR_AREA: "Área externa",
  POOL: "Piscina",
  BARBECUE: "Churrasqueira",
  GARAGE: "Garagem",
  OFFICE: "Escritório",
  OTHER: "Outra área",
};

export const propertyFeatureLabels: Record<(typeof propertyFeatures)[number], string> = {
  WIFI: "Wi-Fi",
  ELEVATOR: "Elevador",
  DOORMAN: "Portaria",
  GATED_ACCESS: "Acesso controlado",
  SECURITY_CAMERAS: "Câmeras de segurança",
  ACCESSIBILITY: "Acessibilidade",
  PETS_ALLOWED: "Aceita pets",
  SMOKING_ALLOWED: "Permite fumar",
  CLEANING_SERVICE: "Limpeza das áreas comuns",
  UTILITIES_INCLUDED: "Contas inclusas",
};

export const propertyFeatureGroups: { id: string; legend: string; features: (typeof propertyFeatures)[number][] }[] = [
  { id: "comfort", legend: "Conforto e serviços", features: ["WIFI", "CLEANING_SERVICE", "UTILITIES_INCLUDED"] },
  { id: "structure", legend: "Segurança e acesso", features: ["ELEVATOR", "DOORMAN", "GATED_ACCESS", "SECURITY_CAMERAS", "ACCESSIBILITY"] },
  { id: "policies", legend: "Política da casa", features: ["PETS_ALLOWED", "SMOKING_ALLOWED"] },
];

export const roomAmenityGroups: { id: string; legend: string; amenities: (typeof roomAmenities)[number][] }[] = [
  { id: "linen", legend: "Enxoval", amenities: ["BED_LINEN", "TOWELS"] },
  { id: "climate", legend: "Conforto do ambiente", amenities: ["AIR_CONDITIONING", "FAN", "WINDOW", "BALCONY", "BLACKOUT_CURTAINS"] },
  { id: "furniture", legend: "Móveis e equipamentos", amenities: ["WARDROBE", "DESK", "TV", "MINIBAR", "DOOR_LOCK", "SAFE", "HAIR_DRYER"] },
];

export const roomAmenityLabels: Record<(typeof roomAmenities)[number], string> = {
  AIR_CONDITIONING: "Ar-condicionado",
  FAN: "Ventilador",
  WARDROBE: "Guarda-roupa",
  DESK: "Mesa de trabalho",
  TV: "TV",
  MINIBAR: "Frigobar",
  WINDOW: "Janela",
  BALCONY: "Sacada",
  BLACKOUT_CURTAINS: "Cortina blackout",
  DOOR_LOCK: "Fechadura na porta",
  BED_LINEN: "Roupa de cama",
  TOWELS: "Toalhas",
  SAFE: "Cofre",
  HAIR_DRYER: "Secador de cabelo",
};

export const bedTypes = ["SINGLE", "DOUBLE", "QUEEN", "KING", "BUNK", "SOFA_BED"] as const;
export type BedType = (typeof bedTypes)[number];

export const bedTypeLabels: Record<BedType, string> = {
  SINGLE: "Solteiro",
  DOUBLE: "Casal",
  QUEEN: "Queen",
  KING: "King",
  BUNK: "Beliche",
  SOFA_BED: "Sofá-cama",
};

export const bedCapacity: Record<BedType, number> = {
  SINGLE: 1,
  DOUBLE: 2,
  QUEEN: 2,
  KING: 2,
  BUNK: 2,
  SOFA_BED: 1,
};

export const bedSchema = z.object({ type: z.enum(bedTypes), quantity: z.number() });
export type RoomBed = z.infer<typeof bedSchema>;

export function bedsSummary(beds: RoomBed[]): string {
  return beds.map(({ type, quantity }) => `${quantity} ${bedTypeLabels[type].toLowerCase()}`).join(" · ");
}

export const houseServicesShape = {
  hasCleaner: z.boolean().nullable().default(null),
  cleaningFrequency: z.enum(cleaningFrequencies).nullable().default(null),
  smokingPolicy: z.enum(smokingPolicies).nullable().default(null),
};

export const MediaKind = { IMAGE: "IMAGE", VIDEO: "VIDEO" } as const;
export type MediaKind = (typeof MediaKind)[keyof typeof MediaKind];
export const mediaKinds = [MediaKind.IMAGE, MediaKind.VIDEO] as const;
export const coverTypeSchema = z.enum(mediaKinds).nullable().default(null);

export const mediaSchema = z.object({
  id: z.string(),
  type: z.enum(mediaKinds),
  url: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  position: z.number(),
});

export const postalCodeAddressSchema = z.object({
  street: z.string(),
  neighborhood: z.string(),
  city: z.string(),
  state: z.string(),
});

export const propertySummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(propertyTypes),
  status: z.enum(propertyStatuses),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  coverUrl: z.string().nullable(),
  coverType: coverTypeSchema,
  roomCount: z.number(),
  availableRoomCount: z.number(),
  minAvailablePriceCents: z.number().nullable(),
});

export const ownerRoomsSummarySchema = z.object({
  totalRooms: z.number(),
  availableRooms: z.number(),
  pendingVerificationRooms: z.number(),
  rejectedVerificationRooms: z.number(),
});

export type OwnerRoomsSummary = z.infer<typeof ownerRoomsSummarySchema>;

export const roomSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(roomStatuses),
  priceCents: z.number(),
  capacity: z.number(),
  bathroomType: z.enum(bathroomTypes),
  acceptedAudiences: z.array(z.enum(genderIdentities)),
  completenessScore: z.number(),
  completenessMissing: z.array(z.enum(completenessCriteria)),
  coverUrl: z.string().nullable(),
  coverType: coverTypeSchema,
  verificationStatus: z.enum(roomVerificationStatuses),
  verificationRejectedReason: z.string().nullable(),
});

export const propertyDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(propertyTypes),
  status: z.enum(propertyStatuses),
  description: z.string().nullable(),
  houseRules: z.string().nullable(),
  generalInfo: z.string().nullable(),
  ...houseServicesShape,
  features: z.array(z.string()),
  missingRequirements: z.array(z.enum(publishRequirements)),
  postalCode: z.string().nullable(),
  street: z.string().nullable(),
  number: z.string().nullable(),
  complement: z.string().nullable(),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  referencePoints: z.array(z.string()),
  sharedBathroomCount: z.number(),
  sharedAreas: z.array(
    z.object({
      id: z.string(),
      type: z.enum(sharedAreaTypes),
      label: z.string().nullable(),
      description: z.string().nullable(),
      media: z.array(mediaSchema),
    }),
  ),
  sharedBathrooms: z.array(z.object({ id: z.string(), position: z.number(), media: z.array(mediaSchema) })).default([]),
  media: z.array(mediaSchema),
  rooms: z.array(roomSummarySchema),
});

export const archivedRoomMessage = "Este quarto tem histórico de reservas e foi arquivado em vez de excluído.";

export function isArchivedRoomResponse(body: unknown): boolean {
  return z.object({ archived: z.literal(true) }).safeParse(body).success;
}

export const roomDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(roomStatuses),
  description: z.string().nullable(),
  priceCents: z.number(),
  capacity: z.number(),
  bathroomType: z.enum(bathroomTypes),
  acceptedAudiences: z.array(z.enum(genderIdentities)),
  amenities: z.array(z.string()),
  beds: z.array(bedSchema).default([]),
  additionalInfo: z.string().nullable(),
  ...houseServicesShape,
  completenessScore: z.number(),
  completenessMissing: z.array(z.enum(completenessCriteria)),
  media: z.array(mediaSchema),
  storyMedia: z.array(mediaSchema),
  storyStatus: z.enum(storyStatuses),
  storyRejectedReason: z.string().nullable(),
  storyExpiresAt: z.string().nullable(),
  storyViews: z.object({ unique: z.number(), total: z.number() }),
  verificationStatus: z.enum(roomVerificationStatuses),
  verificationRejectedReason: z.string().nullable(),
  property: z.object({ id: z.string(), title: z.string(), status: z.enum(propertyStatuses), availableRoomCount: z.number(), ...houseServicesShape }),
});

export const publicRoomCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  priceCents: z.number(),
  featured: z.boolean(),
  verified: z.boolean(),
  coverUrl: z.string().nullable(),
  coverType: coverTypeSchema,
  property: z.object({
    id: z.string(),
    title: z.string(),
    type: z.enum(propertyTypes),
    neighborhood: z.string().nullable(),
    city: z.string().nullable(),
    state: z.string().nullable(),
  }),
});

export const roomListingPageSize = 12;

export const publicRoomPageSchema = z.object({
  items: z.array(publicRoomCardSchema),
  nextCursor: z.string().nullable(),
  total: z.number().optional(),
});

export const publicPropertyDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(propertyTypes),
  description: z.string().nullable(),
  houseRules: z.string().nullable(),
  generalInfo: z.string().nullable(),
  ...houseServicesShape,
  features: z.array(z.string()),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  referencePoints: z.array(z.string()),
  sharedBathroomCount: z.number(),
  sharedAreas: z.array(
    z.object({
      type: z.enum(sharedAreaTypes),
      label: z.string().nullable(),
      description: z.string().nullable(),
      media: z.array(mediaSchema),
    }),
  ),
  sharedBathrooms: z.array(z.object({ position: z.number(), media: z.array(mediaSchema) })).default([]),
  media: z.array(mediaSchema),
  host: z.object({ id: z.string(), name: z.string(), avatarUrl: z.string().nullable(), since: z.string() }),
  availability: z.object({
    today: z.string(),
    windowEnd: z.string(),
    period: z.object({ checkIn: z.string(), checkOut: z.string() }).nullable(),
  }),
  rooms: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      priceCents: z.number(),
      capacity: z.number(),
      bathroomType: z.enum(bathroomTypes),
      acceptedAudiences: z.array(z.enum(genderIdentities)),
      amenities: z.array(z.string()),
      beds: z.array(bedSchema).default([]),
      additionalInfo: z.string().nullable(),
      ...houseServicesShape,
      verified: z.boolean(),
      availabilityStatus: z.enum(["AVAILABLE", "BLOCKED", "IN_RESERVATION", "RESERVED"]),
      media: z.array(mediaSchema),
    }),
  ),
});

export const publicOwnerProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  rooms: z.array(publicRoomCardSchema),
});

export type Media = z.infer<typeof mediaSchema>;
export type PublicOwnerProfile = z.infer<typeof publicOwnerProfileSchema>;
export type PublicRoomCard = z.infer<typeof publicRoomCardSchema>;
export type PublicRoomPage = z.infer<typeof publicRoomPageSchema>;
export type PublicPropertyDetail = z.infer<typeof publicPropertyDetailSchema>;
export type PropertySummary = z.infer<typeof propertySummarySchema>;
export type PropertyDetail = z.infer<typeof propertyDetailSchema>;
export type RoomDetail = z.infer<typeof roomDetailSchema>;

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatCents(cents: number): string {
  return currency.format(cents / 100);
}

export function formatLocation({ neighborhood, city, state }: Pick<PropertySummary, "neighborhood" | "city" | "state">): string {
  return [neighborhood, [city, state].filter(Boolean).join(" · ")].filter(Boolean).join(", ") || "Localização não informada";
}

export function labelOf(labels: Partial<Record<string, string>>, key: string): string {
  return labels[key] ?? key;
}

export function countPhotos(media: Array<{ type: (typeof mediaKinds)[number] }>): number {
  return media.filter((item) => item.type === MediaKind.IMAGE).length;
}
