// Phase 4: messages are loaded from Firestore `settings/announcements` and edited in admin.
export function AnnouncementBar({ messages = [] }: { messages?: string[] }) {
  if (messages.length === 0) return null;
  return (
    <div className="bg-ink text-white">
      <div className="mx-auto flex max-w-[1200px] items-center justify-center gap-6 px-3 py-1.5 text-xs">
        {messages.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
    </div>
  );
}
