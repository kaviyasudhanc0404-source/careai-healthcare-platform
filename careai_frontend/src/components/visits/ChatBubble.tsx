import React from 'react';
import { motion } from 'framer-motion';
import { format, isToday } from 'date-fns';
import { cn } from '@/lib/utils';

/** One chat message between a patient and a doctor */
const ChatBubble: React.FC<{ mine: boolean; text: string; at: string; name?: string }> = ({ mine, text, at, name }) => {
  const time = new Date(at);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('w-fit max-w-[82%]', mine && 'ml-auto')}>
      <p className={cn('whitespace-pre-wrap break-words px-4 py-2.5', mine ? 'rounded-3xl rounded-br-md bg-primary text-primary-foreground' : 'rounded-3xl rounded-bl-md bg-muted text-foreground')}>{text}</p>
      <p className={cn('mt-1 px-1 text-[11px] text-muted-foreground', mine && 'text-right')}>
        {name && !mine && `${name}, `}<time dateTime={at}>{format(time, isToday(time) ? 'h:mm a' : 'd MMM, h:mm a')}</time>
      </p>
    </motion.div>
  );
};

export default ChatBubble;
