"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  FilmIcon,
  ImageIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import {
  createGmCutsceneSlideAction,
  deleteGmCutsceneSlideAction,
  moveGmCutsceneSlideAction,
  resetGmCutsceneSlidesAction,
  updateGmCutsceneSlideAction,
} from "@/app/actions/gm-cutscene-actions";
import { CutsceneArtwork } from "@/components/game/cutscene-artwork";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_SELECT_CONTENT_CLASS,
  GM_PARCHMENT_SELECT_ITEM_CLASS,
  GM_PARCHMENT_SELECT_TRIGGER_CLASS,
  GM_PARCHMENT_TEXTAREA_CLASS,
  GmActionButton,
  GmConfirmDialog,
  GmFeedbackBanner,
  GmModalHeader,
  GmTag,
} from "@/components/gm/gm-ui";
import { useIsTouchDevice } from "@/components/layout/use-landscape-enforcement";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel } from "@/components/ui/tiny-swords";
import {
  CUTSCENE_ARTWORK_KEYS,
  CUTSCENE_ARTWORK_LABELS,
  type CutsceneArtworkKey,
  type CutsceneSlide,
  isCutsceneArtworkKey,
} from "@/lib/game/cutscene-slides";
import { cn } from "@/lib/utils";
import { MAX_CUTSCENE_IMAGE_DATA_URL_LENGTH } from "@/lib/validations/gm";

export interface GmCutsceneManagerProps {
  slides: readonly CutsceneSlide[];
}

const ACCEPTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const MAX_RAW_FILE_BYTES = 2 * 1024 * 1024;

interface SlideFormState {
  title: string;
  narration: string;
  useExternalImage: boolean;
  artworkKey: CutsceneArtworkKey;
  externalImagePath: string;
  uploadedFileName: string | null;
}

function createInitialSlideForm(
  editingSlide: CutsceneSlide | null,
): SlideFormState {
  if (!editingSlide) {
    return {
      title: "",
      narration: "",
      useExternalImage: true,
      artworkKey: "pantheon-dawn",
      externalImagePath: "",
      uploadedFileName: null,
    };
  }

  const safeArtworkKey = isCutsceneArtworkKey(editingSlide.artworkKey)
    ? editingSlide.artworkKey
    : "pantheon-dawn";

  return {
    title: editingSlide.title,
    narration: editingSlide.narration,
    useExternalImage: editingSlide.useExternalImage,
    artworkKey: safeArtworkKey,
    externalImagePath: editingSlide.externalImagePath,
    uploadedFileName:
      editingSlide.useExternalImage && editingSlide.externalImagePath
        ? "Current uploaded image"
        : null,
  };
}

function SlideEditorDialog({
  open,
  editingSlide,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  editingSlide: CutsceneSlide | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = React.useState<SlideFormState>(() =>
    createInitialSlideForm(editingSlide),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const isTouchDevice = useIsTouchDevice();

  const processImageFile = (file: File) => {
    setError(null);

    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setError("Please select a PNG, JPG, WebP, or GIF image file.");
      return;
    }

    if (file.size > MAX_RAW_FILE_BYTES) {
      setError("Image file is too large. Please choose an image under 2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result || result.length > MAX_CUTSCENE_IMAGE_DATA_URL_LENGTH) {
        setError("Encoded image exceeds the 2 MB storage limit.");
        return;
      }

      setForm((prev) => ({
        ...prev,
        useExternalImage: true,
        externalImagePath: result,
        uploadedFileName: file.name,
      }));
    };
    reader.onerror = () => {
      setError("Could not read the selected image file.");
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset value so picking the same edited file again still triggers onChange.
    event.target.value = "";
    if (!file) {
      return;
    }
    processImageFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) {
      return;
    }
    processImageFile(file);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        title: form.title,
        narration: form.narration,
        useExternalImage: form.useExternalImage,
        artworkKey: form.artworkKey,
        externalImagePath: form.useExternalImage ? form.externalImagePath : "",
      };

      const res = editingSlide
        ? await updateGmCutsceneSlideAction({ id: editingSlide.id, ...payload })
        : await createGmCutsceneSlideAction(payload);

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewSlide: CutsceneSlide = {
    id: editingSlide?.id ?? "preview",
    stepNumber: editingSlide?.stepNumber ?? 1,
    title: form.title || "Slide Preview",
    narration: form.narration || "",
    caption: "",
    useExternalImage: form.useExternalImage && Boolean(form.externalImagePath),
    artworkKey: form.artworkKey,
    externalImagePath: form.externalImagePath,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-2xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="yellow"
              icon={<FilmIcon className="size-4" />}
              title={
                editingSlide
                  ? `Edit Slide #${editingSlide.stepNumber}: ${editingSlide.title}`
                  : "Add New Intro Cutscene Slide"
              }
              description="Upload an image from your computer or choose a built-in pixel-art scene, then edit the title and narration text."
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-slide-title"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Slide Title
                </Label>
                <Input
                  id="gm-slide-title"
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Era of the Twelve Gods"
                  maxLength={80}
                  required
                  className={GM_PARCHMENT_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-slide-narration"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Slide Narration Content
                </Label>
                <Textarea
                  id="gm-slide-narration"
                  rows={4}
                  value={form.narration}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, narration: e.target.value }))
                  }
                  placeholder="Write the story text shown in the cutscene dialogue box..."
                  maxLength={1000}
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              {/* Image Source Selector */}
              <div className={cn(GM_PARCHMENT_INSET_CLASS, "space-y-3 p-3.5")}>
                {/* Keep the file input mounted regardless of active tab so Upload button can open it synchronously */}
                <input
                  ref={fileInputRef}
                  id="gm-slide-image-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  tabIndex={-1}
                  className="sr-only"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-sm font-bold text-[#2d1b0e]">
                    Slide Image
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <GmActionButton
                      type="button"
                      size="xs"
                      variant="blue"
                      pressed={form.useExternalImage}
                      className={cn(
                        !form.useExternalImage && "opacity-80 hover:opacity-100",
                      )}
                      icon={
                        <UploadIcon aria-hidden="true" className="size-3.5" />
                      }
                      onClick={() => {
                        setForm((prev) => ({ ...prev, useExternalImage: true }));
                        fileInputRef.current?.click();
                      }}
                    >
                      Upload
                    </GmActionButton>
                    <GmActionButton
                      type="button"
                      size="xs"
                      variant="blue"
                      pressed={!form.useExternalImage}
                      className={cn(
                        form.useExternalImage && "opacity-80 hover:opacity-100",
                      )}
                      icon={
                        <ImageIcon aria-hidden="true" className="size-3.5" />
                      }
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          useExternalImage: false,
                        }))
                      }
                    >
                      Built-in Pixel Art
                    </GmActionButton>
                  </div>
                </div>

                {form.useExternalImage ? (
                  <div className="space-y-2">
                    <Label
                      htmlFor="gm-slide-image-file"
                      className="text-xs font-medium text-[#4f3416]"
                    >
                      Choose an image file (PNG, JPG, WebP, GIF · max 2 MB)
                    </Label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={cn(
                        "ts-cursor-pointer flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-dashed px-3 py-2.5 transition-colors",
                        isDragging
                          ? "border-[#1f568d] bg-[#d5e8f8]/70"
                          : "border-[#8a6030]/65 bg-[#fff8e6]/80 hover:border-[#1f568d]/75",
                      )}
                    >
                      <span className="min-w-0 flex-1 text-xs text-[#4f3416] sm:truncate">
                        {form.uploadedFileName && form.externalImagePath
                          ? isTouchDevice
                            ? "Tap to replace image, or tap Change Image"
                            : "Drop another image to replace, or click Change Image"
                          : isTouchDevice
                            ? "Tap to browse or upload an image"
                            : "Drag & drop an image here, or click to browse..."}
                      </span>
                      <GmActionButton
                        type="button"
                        variant="blue"
                        size="xs"
                        icon={
                          <UploadIcon aria-hidden="true" className="size-3" />
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        {form.uploadedFileName && form.externalImagePath
                          ? "Change Image"
                          : "Choose Image"}
                      </GmActionButton>
                    </div>
                    {form.uploadedFileName && form.externalImagePath && (
                      <p className="text-xs font-medium text-[#1b5a2e]">
                        Selected: <strong>{form.uploadedFileName}</strong>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="gm-slide-artwork-key"
                      className="text-xs font-medium text-[#4f3416]"
                    >
                      Select one of the 6 built-in scenes
                    </Label>
                    <Select
                      value={form.artworkKey}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          artworkKey: value as CutsceneArtworkKey,
                        }))
                      }
                    >
                      <SelectTrigger
                        id="gm-slide-artwork-key"
                        className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        className={GM_PARCHMENT_SELECT_CONTENT_CLASS}
                      >
                        {CUTSCENE_ARTWORK_KEYS.map((key) => (
                          <SelectItem
                            key={key}
                            value={key}
                            className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                          >
                            {CUTSCENE_ARTWORK_LABELS[key]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Live 16:9 Slide Background Preview */}
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#4f3416]">
                    Preview
                  </p>
                  <div className="aspect-video w-full overflow-hidden rounded-lg border-2 border-[#6e4a22] bg-[#070810] shadow-inner">
                    {form.useExternalImage && !form.externalImagePath ? (
                      <div className="flex h-full items-center justify-center px-4 text-center text-xs text-[#d6c9ae]">
                        No image selected yet. Choose an image from your
                        computer above.
                      </div>
                    ) : (
                      <CutsceneArtwork slide={previewSlide} />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingSlide
                      ? "Save Changes"
                      : "Add Slide"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

export function GmCutsceneManager({ slides }: GmCutsceneManagerProps) {
  const router = useRouter();
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSlide, setEditingSlide] = React.useState<CutsceneSlide | null>(
    null,
  );
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [isResetting, setIsResetting] = React.useState(false);
  const [confirmAction, setConfirmAction] = React.useState<
    { kind: "delete"; slide: CutsceneSlide } | { kind: "reset" } | null
  >(null);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleMove = async (slide: CutsceneSlide, direction: "up" | "down") => {
    setBusyId(slide.id);
    setFeedback(null);
    try {
      const res = await moveGmCutsceneSlideAction({ id: slide.id, direction });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestDelete = (slide: CutsceneSlide) => {
    if (slides.length <= 1) {
      setFeedback({
        kind: "error",
        text: "Cannot delete the last remaining Intro Cutscene slide.",
      });
      return;
    }
    setConfirmAction({ kind: "delete", slide });
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) {
      return;
    }

    if (confirmAction.kind === "delete") {
      const targetSlide = confirmAction.slide;
      setBusyId(targetSlide.id);
      setFeedback(null);
      try {
        const res = await deleteGmCutsceneSlideAction({ id: targetSlide.id });
        if (!res.ok) {
          setFeedback({ kind: "error", text: res.error });
          return;
        }
        setFeedback({ kind: "success", text: res.message });
        router.refresh();
      } finally {
        setBusyId(null);
        setConfirmAction(null);
      }
      return;
    }

    setIsResetting(true);
    setFeedback(null);
    try {
      const res = await resetGmCutsceneSlidesAction();
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setIsResetting(false);
      setConfirmAction(null);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      {/* Top Toolbar */}
      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className={t.toolbarMetaMonoClass}>
            Total {slides.length} slide{slides.length === 1 ? "" : "s"} in
            playback order
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <GmActionButton
              type="button"
              variant="red"
              size="sm"
              disabled={isResetting || busyId !== null}
              icon={<RotateCcwIcon aria-hidden="true" className="size-3.5" />}
              onClick={() => setConfirmAction({ kind: "reset" })}
            >
              {isResetting ? "Restoring..." : "Restore Defaults"}
            </GmActionButton>

            <GmActionButton
              type="button"
              variant="blue"
              size="sm"
              icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
              onClick={() => {
                setEditingSlide(null);
                setDialogOpen(true);
              }}
            >
              Add Slide
            </GmActionButton>
          </div>
        </div>
      </GamePanel>

      {/* Slides List */}
      <div className="space-y-4">
        {slides.map((slide, index) => {
          const isFirst = index === 0;
          const isLast = index === slides.length - 1;
          const isBusy = busyId === slide.id;

          return (
            <GamePanel
              key={slide.id}
              variant={t.surfaceVariant}
              scale="sm"
              className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
              style={t.surfaceStyle}
            >
              <div className="grid gap-4 md:grid-cols-[260px_1fr]">
                {/* Thumbnail Preview */}
                <div
                  className={cn(
                    "aspect-video w-full overflow-hidden rounded-md border-2 bg-[#070810] shadow-inner md:h-full",
                    isLight ? "border-[#8a6030]/75" : "border-[#d6b36a]/55",
                  )}
                >
                  <CutsceneArtwork slide={slide} />
                </div>

                {/* Details & Actions */}
                <div className="flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <GmTag tone="purple" className="font-mono">
                        Slide #{slide.stepNumber}
                      </GmTag>
                      <GmTag tone={slide.useExternalImage ? "blue" : "gold"}>
                        {slide.useExternalImage
                          ? "Uploaded Image"
                          : "Built-in Pixel Art"}
                      </GmTag>
                    </div>
                    <h3
                      data-slot="card-title"
                      className={cn("text-lg font-bold", t.headingTextClass)}
                    >
                      {slide.title}
                    </h3>
                    <p className={cn("text-sm leading-relaxed", t.bodyTextClass)}>
                      {slide.narration}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 border-t pt-3",
                      t.dividerClass,
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <GmActionButton
                        type="button"
                        variant="blue"
                        size="xs"
                        className="max-md:min-h-9 max-md:px-2.5"
                        disabled={isFirst || isBusy || isResetting}
                        aria-label={`Move Slide #${slide.stepNumber} up`}
                        icon={
                          <ArrowUpIcon aria-hidden="true" className="size-3" />
                        }
                        onClick={() => handleMove(slide, "up")}
                      >
                        Up
                      </GmActionButton>
                      <GmActionButton
                        type="button"
                        variant="blue"
                        size="xs"
                        className="max-md:min-h-9 max-md:px-2.5"
                        disabled={isLast || isBusy || isResetting}
                        aria-label={`Move Slide #${slide.stepNumber} down`}
                        icon={
                          <ArrowDownIcon
                            aria-hidden="true"
                            className="size-3"
                          />
                        }
                        onClick={() => handleMove(slide, "down")}
                      >
                        Down
                      </GmActionButton>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <GmActionButton
                        type="button"
                        variant="blue"
                        size="xs"
                        className="max-md:min-h-9 max-md:px-2.5"
                        disabled={isBusy || isResetting}
                        icon={
                          <PencilIcon aria-hidden="true" className="size-3" />
                        }
                        onClick={() => {
                          setEditingSlide(slide);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </GmActionButton>

                      <GmActionButton
                        type="button"
                        variant="red"
                        size="xs"
                        className="max-md:min-h-9 max-md:px-2.5"
                        disabled={slides.length <= 1 || isBusy || isResetting}
                        title={
                          slides.length <= 1
                            ? "At least 1 slide is required"
                            : "Delete slide"
                        }
                        icon={
                          <Trash2Icon aria-hidden="true" className="size-3" />
                        }
                        onClick={() => handleRequestDelete(slide)}
                      >
                        Delete
                      </GmActionButton>
                    </div>
                  </div>
                </div>
              </div>
            </GamePanel>
          );
        })}
      </div>

      <SlideEditorDialog
        key={`${editingSlide?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingSlide={editingSlide}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />

      <GmConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && busyId === null && !isResetting) {
            setConfirmAction(null);
          }
        }}
        title={
          confirmAction?.kind === "reset"
            ? "Restore Default Slides"
            : "Delete Cutscene Slide"
        }
        ribbonColor="red"
        icon={
          confirmAction?.kind === "reset" ? (
            <RotateCcwIcon aria-hidden="true" className="size-4" />
          ) : (
            <Trash2Icon aria-hidden="true" className="size-4" />
          )
        }
        description={
          confirmAction?.kind === "delete" ? (
            <>
              Confirm deleting{" "}
              <strong className="font-mono text-[#2d1b0e]">
                Slide #{confirmAction.slide.stepNumber}
              </strong>
              : &ldquo;{confirmAction.slide.title}&rdquo;?
            </>
          ) : confirmAction?.kind === "reset" ? (
            "Restore the original 6 Intro Cutscene slides? Custom slides and uploaded images will be replaced."
          ) : null
        }
        details={
          confirmAction?.kind === "delete" ? (
            <div className="space-y-1">
              <p className="line-clamp-2 text-[#3a230c]">
                {confirmAction.slide.narration}
              </p>
              <p className="font-medium text-[#691616]">
                This slide will be permanently removed. This action cannot be
                undone.
              </p>
            </div>
          ) : confirmAction?.kind === "reset" ? (
            <p className="font-medium text-[#691616]">
              All custom slides and uploaded artwork will be overwritten with
              the 6 default prologue slides.
            </p>
          ) : null
        }
        confirmLabel={
          confirmAction?.kind === "reset" ? "Restore Defaults" : "Delete Slide"
        }
        pendingLabel={
          confirmAction?.kind === "reset" ? "Restoring..." : "Deleting..."
        }
        isPending={busyId !== null || isResetting}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
