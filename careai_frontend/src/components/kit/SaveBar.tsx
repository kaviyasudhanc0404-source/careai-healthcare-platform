import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';

/** Floats above the dock while a form has unsaved changes. Put it inside the <form>. */
const SaveBar: React.FC<{ show: boolean; saving: boolean; onUndo: () => void }> = ({ show, saving, onUndo }) => (
  <AnimatePresence>
    {show && (
      <motion.div
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }}
        className="sticky bottom-28 z-20 mx-auto mt-5 flex w-fit items-center gap-2 rounded-full border border-ink-foreground/15 bg-ink p-1.5 pl-5 text-ink-foreground shadow-2xl"
      >
        <span className="mr-2 text-sm font-medium max-sm:hidden" role="status">Changes not saved</span>
        <Button type="button" variant="ghost" className="text-ink-foreground hover:bg-ink-foreground/10" onClick={onUndo} disabled={saving}>Undo</Button>
        <Button type="submit" variant="spark" disabled={saving}>{saving && <Loader2 className="animate-spin" />}{saving ? 'Saving' : 'Save changes'}</Button>
      </motion.div>
    )}
  </AnimatePresence>
);

export default SaveBar;
