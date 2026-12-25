import { useEffect, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Camera, Check, Loader2, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ProfilePhotoDialogProps {
  open: boolean;
  /** Current saved photo URL */
  photo: string;
  /** Newly chosen file (object URL) - when set, the dialog shows the cropper */
  source: string | null;
  busy: boolean;
  onSave: (area: Area) => void;
  onChange: () => void;
  onRemove: () => void;
  onClose: () => void;
}

/** View, crop, change or remove the profile photo - shared by admin, doctor and patient */
export default function ProfilePhotoDialog({ open, photo, source, busy, onSave, onChange, onRemove, onClose }: ProfilePhotoDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);

  // Start every new photo centred and unzoomed
  useEffect(() => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
  }, [source]);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-md p-0 rounded-2xl overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <DialogTitle>{source ? 'Crop profile photo' : 'Profile photo'}</DialogTitle>
          <DialogDescription>
            {source ? 'Drag to position and zoom to fit, then save.' : 'Shown to everyone you interact with on CareAI.'}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-2">
          {source ? (
            <div className="space-y-4">
              <div className="relative w-full h-[50vh] sm:h-[340px] bg-muted rounded-xl overflow-hidden">
                <Cropper
                  image={source}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, pixels) => setArea(pixels)}
                />
              </div>
              <label className="flex items-center gap-3 text-muted-foreground">
                <ZoomOut className="h-4 w-4 shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  aria-label="Zoom"
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
                <ZoomIn className="h-4 w-4 shrink-0" />
              </label>
            </div>
          ) : (
            photo && (
              <img
                src={photo}
                alt="Profile photo"
                className="mx-auto aspect-square w-full max-w-[300px] rounded-full object-cover ring-4 ring-primary/10"
              />
            )
          )}
        </div>

        <DialogFooter className="px-6 pb-6 pt-2 gap-2 flex-col-reverse sm:flex-row">
          {source ? (
            <>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={() => area && onSave(area)} disabled={busy || !area}>
                {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
                {busy ? 'Saving...' : 'Save photo'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onRemove} disabled={busy} className="text-destructive hover:text-destructive">
                {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
                Remove
              </Button>
              <Button onClick={onChange} disabled={busy}>
                <Camera className="h-4 w-4 mr-2" />
                Change photo
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
