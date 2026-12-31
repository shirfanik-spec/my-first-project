import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, Trash2, X } from 'lucide-react';
import { Note, TAG_META } from '../types';
import { daysLeftInTrash } from '../utils/date';
import { htmlToPlainText } from '../utils/html';
import { ConfirmModal } from './ConfirmModal';

interface TrashViewProps {
  notes: Note[];
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onEmptyTrash: () => void;
}

export const TrashView: React.FC<TrashViewProps> = ({
  notes,
  onRestore,
  onDeleteForever,
  onEmptyTrash,
}) => {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          htmlToPlainText(n.content).toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.deletedAt || b.updatedAt).getTime() -
          new Date(a.deletedAt || a.updatedAt).getTime()
      );
  }, [notes, search]);

  return (
    <main className="flex-1 min-w-0 h-full overflow-y-auto px-4 md:px-10 py-6 md:py-10 pb-28 md:pb-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl md:text-3xl font-medium tracking-tight"
              style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
            >
              Trash
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
              Deleted notes remain here for 30 days before they are automatically removed.
            </p>
          </div>
          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmEmptyOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--danger)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <Trash2 size={14} />
              Empty Trash
            </button>
          )}
        </div>

        {notes.length > 0 && (
          <div
            className="flex items-center gap-2 px-3.5 h-10 rounded-xl border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
          >
            <Search size={15} style={{ color: 'var(--text-faint)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search deleted notes…"
              className="flex-1 bg-transparent text-sm outline-none"
              style={{ color: 'var(--text)' }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        {filtered.length === 0 ? (
          <div
            className="rounded-2xl border py-16 px-6 text-center"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
          >
            <Trash2 size={24} className="mx-auto mb-3 opacity-35" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              {notes.length === 0 ? 'Trash is empty' : 'No matching notes in Trash'}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-faint)' }}>
              {notes.length === 0
                ? 'Notes you delete will appear here for safe recovery.'
                : 'Try a different search term.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((note) => {
              const daysLeft = note.deletedAt ? daysLeftInTrash(note.deletedAt) : 30;
              const preview = htmlToPlainText(note.content);
              const tagInfo = note.tag ? TAG_META[note.tag] : null;
              return (
                <div
                  key={note.id}
                  className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[15px] font-medium truncate" style={{ color: 'var(--text)' }}>
                        {note.title.trim() || 'Untitled note'}
                      </h2>
                      {tagInfo && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium"
                          style={{ backgroundColor: tagInfo.bgVar, color: tagInfo.fgVar }}
                        >
                          {tagInfo.label}
                        </span>
                      )}
                    </div>
                    {preview && (
                      <p className="mt-1 text-xs line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                        {preview}
                      </p>
                    )}
                    <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-faint)' }}>
                      {daysLeft === 0
                        ? 'Scheduled for removal today'
                        : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left before permanent deletion`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestore(note.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text)',
                        backgroundColor: 'var(--bg)',
                      }}
                    >
                      <RotateCcw size={13} />
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(note.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: 'var(--danger-soft)',
                        color: 'var(--danger)',
                      }}
                    >
                      Delete forever
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteId !== null}
        title="Delete this note forever?"
        description="This action cannot be undone. The note will be permanently removed from your device."
        confirmLabel="Delete forever"
        danger
        onConfirm={() => {
          if (confirmDeleteId) onDeleteForever(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <ConfirmModal
        open={confirmEmptyOpen}
        title="Empty Trash?"
        description={`All ${notes.length} deleted ${notes.length === 1 ? 'note' : 'notes'} will be permanently removed and cannot be recovered.`}
        confirmLabel="Empty Trash"
        danger
        onConfirm={() => {
          onEmptyTrash();
          setConfirmEmptyOpen(false);
        }}
        onCancel={() => setConfirmEmptyOpen(false)}
      />
    </main>
  );
};
