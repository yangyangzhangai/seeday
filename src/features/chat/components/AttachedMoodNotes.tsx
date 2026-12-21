// DOC-DEPS: src/features/chat/README.md -> src/lib/attachedMoodTimeline.ts
import { ArrowRightLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useChatStore, type MoodDescription } from '../../../store/useChatStore';
import { useStardustStore } from '../../../store/useStardustStore';
import type { StardustCardData } from '../../../types/stardust';
import { ImageUploader } from './ImageUploader';

interface Props {
  notes: MoodDescription[];
  showActions: boolean;
  onConvert: (id: string) => void;
  onDelete: (id: string) => void;
  onStardustSelect?: (data: StardustCardData, position: { x: number; y: number }) => void;
}

function AttachedMoodNote({ note, showActions, onConvert, onDelete, onStardustSelect }: Omit<Props, 'notes'> & { note: MoodDescription }) {
  const { t } = useTranslation();
  const message = useChatStore(state => state.messages.find(item => item.id === note.id));
  const stardust = useStardustStore(state => state.getStardustByMessageId(note.id));
  const emoji = stardust?.emojiChar || message?.stardustEmoji;
  const selectStardust = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!stardust || !onStardustSelect) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onStardustSelect({
      emojiChar: stardust.emojiChar, message: stardust.message,
      alienName: stardust.alienName || 'T.S', createdAt: stardust.createdAt,
    }, { x: rect.left + rect.width / 2, y: rect.top });
  };
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-1">
        <p className="app-description min-w-0 flex-1 break-words italic text-slate-500">{note.content}</p>
        {emoji && (stardust && onStardustSelect
          ? <button type="button" aria-label="stardust-emoji" className="min-h-[44px] min-w-[44px] shrink-0" onClick={selectStardust}>{emoji}</button>
          : <span className="shrink-0" aria-label="stardust-emoji">{emoji}</span>)}
      </div>
      {showActions && (
        <div className="flex justify-end">
          <button type="button" title={t('mood_to_event')} aria-label={t('mood_to_event')}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-sky-500"
            onClick={event => { event.stopPropagation(); onConvert(note.id); }}><ArrowRightLeft size={14} /></button>
          <button type="button" title={t('delete')} aria-label={t('delete')}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-sky-500"
            onClick={event => { event.stopPropagation(); onDelete(note.id); }}><X size={14} /></button>
        </div>
      )}
      {message && (['imageUrl', 'imageUrl2'] as const).map(slot => message[slot] && (
        <ImageUploader key={slot} messageId={note.id} slot={slot} imageUrl={message[slot]}
          onUploaded={() => {}} onRemoved={() => {}} compact readonly />
      ))}
    </div>
  );
}

export function AttachedMoodNotes({ notes, ...actions }: Props) {
  if (!notes.length) return null;
  return (
    <div className="relative z-[1] mb-1.5">
      {notes.map(note => <AttachedMoodNote key={note.id} note={note} {...actions} />)}
    </div>
  );
}
