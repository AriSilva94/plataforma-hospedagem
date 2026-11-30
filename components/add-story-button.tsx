"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { LuArrowRight, LuImage, LuImagePlus, LuLoaderCircle, LuPlus } from "react-icons/lu";
import { FormFeedback } from "@/components/form-feedback";
import { Modal } from "@/components/owner/modal";
import { StatusBadge } from "@/components/owner/status-badge";
import { primaryButtonClassName, secondaryButtonClassName } from "@/components/owner/styles";
import { formatDateTime } from "@/lib/admin";
import { sendApiRequest, toErrorMessage } from "@/lib/api";
import { MediaKind } from "@/lib/properties";
import { MAX_STORY_MEDIA, StoryStatusKind, isStoryExpired, ownerStoryListSchema, storyStatusLabels, storyStatusTones, type OwnerStory } from "@/lib/stories";

const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const actionFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";

const rowActionClassName = `inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors sm:size-auto sm:min-h-10 sm:px-4 ${actionFocus}`;

function describeStory(room: OwnerStory): { tone: "success" | "warning" | "danger" | "neutral"; label: string; detail: string | null } {
  if (room.storyMediaCount === 0) return { tone: "neutral", label: "Sem story", detail: null };
  const approved = room.storyStatus === StoryStatusKind.APPROVED;
  if (approved && isStoryExpired(room.storyExpiresAt)) return { tone: "neutral", label: "Expirado", detail: room.storyMediaCount >= MAX_STORY_MEDIA ? "Remova uma foto e envie outra para renovar." : "Envie uma nova foto para renovar." };
  const detail = approved && room.storyExpiresAt ? `Visível até ${formatDateTime(room.storyExpiresAt)}` : room.storyStatus === StoryStatusKind.REJECTED ? room.storyRejectedReason : null;
  return { tone: storyStatusTones[room.storyStatus], label: storyStatusLabels[room.storyStatus], detail };
}

function groupByProperty(rooms: OwnerStory[]) {
  const groups = new Map<string, { title: string; rooms: OwnerStory[] }>();
  for (const room of rooms) {
    const group = groups.get(room.propertyId) ?? { title: room.propertyTitle, rooms: [] };
    group.rooms.push(room);
    groups.set(room.propertyId, group);
  }
  return [...groups.entries()].map(([id, group]) => ({ id, ...group }));
}

export function AddStoryButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const targetRoomId = useRef<string>("");
  const [open, setOpen] = useState(false);
  const [rooms, setRooms] = useState<OwnerStory[] | null>(null);
  const [uploadingRoomId, setUploadingRoomId] = useState<string>();
  const [loadError, setLoadError] = useState<string>();
  const [uploadError, setUploadError] = useState<string>();
  const [announcement, setAnnouncement] = useState("");

  async function loadRooms() {
    setLoadError(undefined);
    try {
      setRooms(ownerStoryListSchema.parse(await sendApiRequest("/owner/rooms/stories", {})).items);
    } catch (error) {
      setLoadError(toErrorMessage(error));
    }
  }

  function openPicker() {
    setOpen(true);
    setUploadError(undefined);
    setAnnouncement("");
    void loadRooms();
  }

  function chooseRoom(roomId: string) {
    targetRoomId.current = roomId;
    inputRef.current?.click();
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!photoTypes.includes(file.type)) {
      setUploadError("Formato não suportado. Envie JPEG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setUploadError("A foto excede 10 MB.");
      return;
    }
    const roomId = targetRoomId.current;
    setUploadingRoomId(roomId);
    setUploadError(undefined);
    setAnnouncement("");
    try {
      const body = new FormData();
      body.append("file", file);
      await sendApiRequest(`/owner/rooms/${roomId}/story/media`, { method: "POST", body });
      setRooms((current) =>
        current?.map((room) => (room.roomId === roomId ? { ...room, storyMediaCount: room.storyMediaCount + 1, storyStatus: StoryStatusKind.PENDING, storyRejectedReason: null, storyExpiresAt: null } : room)) ?? current,
      );
      setAnnouncement("Foto enviada. O story está em análise.");
    } catch (error) {
      setUploadError(toErrorMessage(error));
    } finally {
      setUploadingRoomId(undefined);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const groups = rooms ? groupByProperty(rooms) : [];

  return (
    <li className="w-24 shrink-0">
      <button type="button" onClick={openPicker} aria-label="Adicionar foto ao meu story" className={`group flex w-full flex-col items-center gap-3 rounded-2xl ${actionFocus}`}>
        <span className="flex size-18 items-center justify-center rounded-full bg-(--surface-raised) text-(--primary-text) ring-2 ring-(--primary) ring-offset-2 ring-offset-(--background) transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
          <LuPlus aria-hidden="true" size={32} />
        </span>
        <span className="flex w-full flex-col items-center gap-1">
          <span className="w-full truncate text-center text-[13px] leading-tight font-extrabold text-(--text-primary)">Meu story</span>
          <span className="w-full truncate text-center text-xs leading-tight font-bold text-(--primary-text)">Adicionar foto</span>
        </span>
      </button>

      <input ref={inputRef} type="file" accept={photoTypes.join(",")} onChange={(event) => void upload(event.target.files?.[0])} className="sr-only" tabIndex={-1} aria-hidden="true" />

      <Modal
        open={open}
        size="lg"
        showCloseButton
        title="Meu story"
        description={`Escolha o quarto que recebe a foto. São até ${MAX_STORY_MEDIA} por quarto, com análise antes de ir para a home.`}
        onClose={() => setOpen(false)}
      >
        {rooms === null && !loadError ? <RoomListSkeleton /> : null}

        {loadError && rooms === null ? (
          <div className="flex flex-col items-start gap-3">
            <FormFeedback tone="error">{loadError}</FormFeedback>
            <button type="button" onClick={() => void loadRooms()} className={secondaryButtonClassName}>
              Tentar novamente
            </button>
          </div>
        ) : null}

        {rooms?.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-(--surface-accent) px-6 py-8 text-center">
            <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-(--surface) text-(--primary-text) ring-1 ring-(--primary-border)">
              <LuImagePlus size={22} />
            </span>
            <p className="max-w-xs text-sm leading-relaxed text-(--text-secondary)">Você ainda não tem quartos cadastrados. Anuncie um espaço para publicar stories.</p>
            <Link href="/meus-imoveis" className={primaryButtonClassName}>
              Anunciar meu espaço
            </Link>
          </div>
        ) : null}

        {rooms && rooms.length > 0 ? (
          <div className="-mx-2 flex max-h-[min(26rem,55dvh)] flex-col gap-5 overflow-y-auto px-2">
            {groups.map((group) => (
              <section key={group.id} aria-label={group.title} className="flex flex-col">
                {groups.length > 1 ? <h3 className="mb-1 truncate text-xs font-bold tracking-wide text-(--text-secondary) uppercase">{group.title}</h3> : null}
                <ul className="divide-y divide-(--border)">
                  {group.rooms.map((room) => {
                    const story = describeStory(room);
                    const full = room.storyMediaCount >= MAX_STORY_MEDIA;
                    const uploading = uploadingRoomId === room.roomId;
                    return (
                      <li key={room.roomId} className="flex items-center gap-3 py-3.5">
                        <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-(--surface-raised) text-(--text-secondary) ring-1 ring-(--border)">
                          {room.coverUrl && room.coverType === MediaKind.VIDEO ? (
                            <video src={`${room.coverUrl}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" className="size-full object-cover" />
                          ) : room.coverUrl ? (
                            <Image src={room.coverUrl} alt="" fill sizes="56px" className="object-cover" />
                          ) : (
                            <LuImage aria-hidden="true" size={22} />
                          )}
                        </span>

                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <p className="truncate text-sm font-bold text-(--text-primary)">{room.title}</p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <StatusBadge tone={story.tone}>{story.label}</StatusBadge>
                            <span className={`text-xs tabular-nums ${full ? "font-bold text-(--warning)" : "text-(--text-secondary)"}`}>
                              {room.storyMediaCount}/{MAX_STORY_MEDIA} fotos
                              {full ? " · limite atingido" : ""}
                            </span>
                          </div>
                          {story.detail ? <p className={`text-xs leading-snug ${story.tone === "danger" ? "text-(--error)" : "text-(--text-secondary)"}`}>{story.detail}</p> : null}
                        </div>

                        {full ? (
                          <Link
                            href={`/meus-imoveis/${room.propertyId}/quartos/${room.roomId}?secao=story`}
                            aria-label={`Gerenciar story do quarto ${room.title}`}
                            className={`${rowActionClassName} border border-(--border-strong) text-(--text-primary) hover:bg-(--primary-soft)`}
                          >
                            <LuArrowRight aria-hidden="true" size={18} />
                            <span className="hidden sm:inline">Gerenciar</span>
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={uploadingRoomId !== undefined}
                            onClick={() => chooseRoom(room.roomId)}
                            aria-label={uploading ? "Enviando foto" : `Adicionar foto ao quarto ${room.title}`}
                            className={`${rowActionClassName} bg-(--primary-soft) text-(--primary-text) ring-1 ring-(--primary-border) enabled:hover:bg-(--primary) enabled:hover:text-(--on-primary) disabled:cursor-not-allowed disabled:opacity-60`}
                          >
                            {uploading ? <LuLoaderCircle aria-hidden="true" className="animate-spin" size={18} /> : <LuImagePlus aria-hidden="true" size={18} />}
                            <span className="hidden sm:inline">{uploading ? "Enviando" : "Adicionar"}</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : null}

        {uploadError ? <FormFeedback tone="error">{uploadError}</FormFeedback> : null}
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </Modal>
    </li>
  );
}

function RoomListSkeleton() {
  return (
    <div role="status" aria-label="Carregando seus quartos" className="flex flex-col divide-y divide-(--border)">
      {[0, 1, 2].map((slot) => (
        <div key={slot} className="flex items-center gap-3 py-3.5">
          <span className="size-14 shrink-0 animate-pulse rounded-xl bg-(--surface-raised) motion-reduce:animate-none" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-3.5 w-2/5 animate-pulse rounded-full bg-(--surface-raised) motion-reduce:animate-none" />
            <span className="h-3 w-3/5 animate-pulse rounded-full bg-(--surface-raised) motion-reduce:animate-none" />
          </span>
          <span className="size-11 shrink-0 animate-pulse rounded-full bg-(--surface-raised) motion-reduce:animate-none sm:h-10 sm:w-28" />
        </div>
      ))}
    </div>
  );
}
