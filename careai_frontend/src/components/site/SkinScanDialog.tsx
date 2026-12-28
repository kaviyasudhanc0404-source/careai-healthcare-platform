import React from 'react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import SkinScanner from '@/components/skin/SkinScanner';

/** Opens the skin scanner over any public page; no account needed */
const SkinScanDialog: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Dialog>
    <DialogTrigger asChild>{children}</DialogTrigger>
    <DialogContent className="max-w-4xl" aria-describedby={undefined}>
      <DialogTitle>Skin scan</DialogTitle>
      <SkinScanner />
    </DialogContent>
  </Dialog>
);

export default SkinScanDialog;
