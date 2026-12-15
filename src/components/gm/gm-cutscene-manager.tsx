"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingSlide
              ? `Edit Slide #${editingSlide.stepNumber}: ${editingSlide.title}`
              : "Add New Intro Cutscene Slide"}
          </DialogTitle>
          <DialogDescription>
            Upload an image from your computer or choose a built-in pixel-art
            scene, then edit the title and narration text.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="gm-slide-title">Slide Title</Label>
            <Input
              id="gm-slide-title"
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="e.g. Era of the Twelve Gods"
              maxLength={80}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-slide-narration">Slide Narration Content</Label>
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
            />
          </div>

          {/* Image Source Selector */}
          <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-3.5">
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
              <Label className="text-sm font-medium">Slide Image</Label>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={form.useExternalImage ? "default" : "outline"}
                  onClick={() => {
                    setForm((prev) => ({ ...prev, useExternalImage: true }));
                    fileInputRef.current?.click();
                  }}
                >
                  <UploadIcon aria-hidden="true" />
                  <span>Upload</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={!form.useExternalImage ? "default" : "outline"}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, useExternalImage: false }))
                  }
                >
                  <ImageIcon aria-hidden="true" />
                  <span>Built-in Pixel Art</span>
                </Button>
              </div>
            </div>

            {form.useExternalImage ? (
              <div className="space-y-2">
                <Label
                  htmlFor="gm-slide-image-file"
                  className="text-xs text-muted-foreground"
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
                    "flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2.5 transition-colors",
                    isDragging
                      ? "border-primary bg-primary/10"
                      : "border-input bg-background/60 hover:border-ring/70 hover:bg-background/80",
                  )}
                >
                  <span className="truncate text-xs text-muted-foreground">
                    {form.uploadedFileName && form.externalImagePath
                      ? "Drop another image to replace, or click Change Image"
                      : "Drag & drop an image here, or click to browse..."}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    <UploadIcon aria-hidden="true" />
                    <span>
                      {form.uploadedFileName && form.externalImagePath
                        ? "Change Image"
                        : "Choose Image"}
                    </span>
                  </Button>
                </div>
                {form.uploadedFileName && form.externalImagePath && (
                  <p className="text-xs text-bloomus">
                    Selected: <strong>{form.uploadedFileName}</strong>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="gm-slide-artwork-key" className="text-xs text-muted-foreground">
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
                  <SelectTrigger id="gm-slide-artwork-key" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CUTSCENE_ARTWORK_KEYS.map((key) => (
                      <SelectItem key={key} value={key}>
                        {CUTSCENE_ARTWORK_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Live 16:9 Slide Background Preview */}
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Preview</p>
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-border bg-[#070810]">
                {form.useExternalImage && !form.externalImagePath ? (
                  <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                    No image selected yet. Choose an image from your computer
                    above.
                  </div>
                ) : (
                  <CutsceneArtwork slide={previewSlide} />
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : editingSlide
                  ? "Save Changes"
                  : "Add Slide"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GmCutsceneManager({ slides }: GmCutsceneManagerProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSlide, setEditingSlide] = React.useState<CutsceneSlide | null>(
    null,
  );
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [isResetting, setIsResetting] = React.useState(false);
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

  const handleDelete = async (slide: CutsceneSlide) => {
    if (slides.length <= 1) {
      setFeedback({
        kind: "error",
        text: "Cannot delete the last remaining Intro Cutscene slide.",
      });
      return;
    }

    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Confirm deleting Slide #${slide.stepNumber}: "${slide.title}"?`,
      )
    ) {
      return;
    }

    setBusyId(slide.id);
    setFeedback(null);
    try {
      const res = await deleteGmCutsceneSlideAction({ id: slide.id });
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

  const handleResetDefaults = async () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Restore the original 6 Intro Cutscene slides? Custom slides and uploaded images will be replaced.",
      )
    ) {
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
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-bloomus/40 bg-bloomus/15 px-4 py-3 text-sm text-bloomus"
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Top Toolbar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="font-mono text-xs text-muted-foreground">
            Total {slides.length} slide{slides.length === 1 ? "" : "s"} in
            playback order
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isResetting || busyId !== null}
              onClick={handleResetDefaults}
            >
              <RotateCcwIcon aria-hidden="true" />
              <span>{isResetting ? "Restoring..." : "Restore Defaults"}</span>
            </Button>

            <Button
              type="button"
              onClick={() => {
                setEditingSlide(null);
                setDialogOpen(true);
              }}
            >
              <PlusIcon aria-hidden="true" />
              <span>Add Slide</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Slides List */}
      <div className="space-y-4">
        {slides.map((slide, index) => {
          const isFirst = index === 0;
          const isLast = index === slides.length - 1;
          const isBusy = busyId === slide.id;

          return (
            <Card key={slide.id} className="overflow-hidden">
              <div className="grid gap-4 md:grid-cols-[260px_1fr]">
                {/* Thumbnail Preview */}
                <div className="aspect-video w-full bg-[#070810] md:h-full">
                  <CutsceneArtwork slide={slide} />
                </div>

                {/* Details & Actions */}
                <div className="flex flex-col justify-between gap-3 p-4 md:pl-0">
                  <CardHeader className="p-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="phantomite" className="font-mono">
                        Slide #{slide.stepNumber}
                      </Badge>
                      <Badge
                        variant={slide.useExternalImage ? "aquamus" : "outline"}
                      >
                        {slide.useExternalImage
                          ? "Uploaded Image"
                          : "Built-in Pixel Art"}
                      </Badge>
                    </div>
                    <CardTitle className="mt-1 text-lg">
                      {slide.title}
                    </CardTitle>
                    <CardDescription className="leading-relaxed text-foreground/90">
                      {slide.narration}
                    </CardDescription>
                  </CardHeader>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isFirst || isBusy || isResetting}
                        aria-label={`Move Slide #${slide.stepNumber} up`}
                        onClick={() => handleMove(slide, "up")}
                      >
                        <ArrowUpIcon aria-hidden="true" />
                        <span>Up</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isLast || isBusy || isResetting}
                        aria-label={`Move Slide #${slide.stepNumber} down`}
                        onClick={() => handleMove(slide, "down")}
                      >
                        <ArrowDownIcon aria-hidden="true" />
                        <span>Down</span>
                      </Button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy || isResetting}
                        onClick={() => {
                          setEditingSlide(slide);
                          setDialogOpen(true);
                        }}
                      >
                        <PencilIcon aria-hidden="true" />
                        <span>Edit</span>
                      </Button>

                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={slides.length <= 1 || isBusy || isResetting}
                        title={
                          slides.length <= 1
                            ? "At least 1 slide is required"
                            : "Delete slide"
                        }
                        onClick={() => handleDelete(slide)}
                      >
                        <Trash2Icon aria-hidden="true" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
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
    </div>
  );
}
