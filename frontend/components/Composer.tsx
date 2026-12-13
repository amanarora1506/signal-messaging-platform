"use client";

import { Mic, Plus, Search, SendHorizontal, Smile } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type EmojiGroupName = "Smileys and emotions" | "People" | "Animals" | "Food" | "Activities" | "Objects" | "Symbols";
type EmojiEntry = readonly [emoji: string, keywords: string];
type EmojiGroup = { name: EmojiGroupName; icon: string; emojis: EmojiEntry[] };

const emojiGroups: EmojiGroup[] = [
  { name: "Smileys and emotions", icon: "😊", emojis: [
    ["😀", "grinning happy face"], ["😃", "smiling happy face"], ["😄", "smile laugh"], ["😁", "grin"], ["😆", "laughing"], ["😅", "sweat smile"], ["😂", "tears joy laugh"], ["🙂", "slight smile"], ["🙃", "upside down"], ["😉", "wink"], ["😊", "blush smile"], ["😍", "heart eyes love"], ["🥰", "hearts love"], ["😘", "kiss"], ["😋", "yum"], ["😎", "cool sunglasses"], ["🤔", "thinking"], ["😢", "cry sad"], ["😭", "sobbing cry"], ["😡", "angry mad"], ["🥳", "party celebrate"], ["🤗", "hug"], ["🤩", "star struck"], ["😴", "sleep"], ["❤️", "heart love"], ["💔", "broken heart"],
  ] },
  { name: "People", icon: "👋", emojis: [
    ["👋", "wave hello"], ["🤚", "raised back hand"], ["🖐️", "hand fingers"], ["✋", "raised hand stop"], ["👌", "ok hand"], ["🤌", "pinched fingers"], ["✌️", "peace victory"], ["🤞", "crossed fingers luck"], ["🤟", "love you"], ["🤘", "rock"], ["🤙", "call me"], ["👈", "point left"], ["👉", "point right"], ["👇", "point down"], ["👍", "thumbs up like"], ["👎", "thumbs down dislike"], ["👏", "clap"], ["🙌", "celebrate hands"], ["🙏", "pray thanks"], ["💪", "strong muscle"], ["🧑‍💻", "person computer"], ["👶", "baby"], ["🧑", "person"], ["👩", "woman"], ["👨", "man"],
  ] },
  { name: "Animals", icon: "🐶", emojis: [
    ["🐶", "dog"], ["🐱", "cat"], ["🐭", "mouse"], ["🐹", "hamster"], ["🐰", "rabbit bunny"], ["🦊", "fox"], ["🐻", "bear"], ["🐼", "panda"], ["🐨", "koala"], ["🐯", "tiger"], ["🦁", "lion"], ["🐮", "cow"], ["🐷", "pig"], ["🐸", "frog"], ["🐵", "monkey"], ["🐔", "chicken"], ["🐧", "penguin"], ["🐦", "bird"], ["🦄", "unicorn"], ["🐝", "bee"], ["🦋", "butterfly"], ["🐢", "turtle"], ["🐬", "dolphin"], ["🐳", "whale"], ["🐙", "octopus"],
  ] },
  { name: "Food", icon: "🍕", emojis: [
    ["🍎", "apple fruit"], ["🍐", "pear"], ["🍊", "orange"], ["🍋", "lemon"], ["🍌", "banana"], ["🍉", "watermelon"], ["🍇", "grapes"], ["🍓", "strawberry"], ["🫐", "blueberries"], ["🍒", "cherries"], ["🥑", "avocado"], ["🍕", "pizza"], ["🍔", "burger hamburger"], ["🍟", "fries"], ["🌭", "hot dog"], ["🌮", "taco"], ["🍣", "sushi"], ["🍜", "noodles ramen"], ["🍩", "donut"], ["🎂", "cake birthday"], ["🍪", "cookie"], ["🍫", "chocolate"], ["☕", "coffee"], ["🧋", "bubble tea"], ["🍺", "beer"],
  ] },
  { name: "Activities", icon: "⚽", emojis: [
    ["⚽", "soccer football"], ["🏀", "basketball"], ["🏈", "american football"], ["⚾", "baseball"], ["🎾", "tennis"], ["🏐", "volleyball"], ["🎱", "pool billiards"], ["🏓", "ping pong"], ["🏸", "badminton"], ["🥊", "boxing"], ["🎮", "video game controller"], ["🎲", "game dice"], ["🎯", "target"], ["🎨", "art palette"], ["🎤", "microphone singing"], ["🎧", "headphones music"], ["🎸", "guitar music"], ["🎹", "piano music"], ["🎬", "movie"], ["🎉", "party popper celebration"], ["🏆", "trophy winner"], ["🥇", "gold medal"], ["🎁", "gift present"], ["🪁", "kite"], ["🧩", "puzzle"],
  ] },
  { name: "Objects", icon: "💡", emojis: [
    ["💡", "light bulb idea"], ["📱", "phone mobile"], ["💻", "laptop computer"], ["⌚", "watch"], ["📷", "camera photo"], ["🎥", "video camera"], ["📺", "television"], ["🔋", "battery"], ["💰", "money bag"], ["💳", "credit card"], ["🔑", "key"], ["🔒", "lock"], ["💌", "love letter"], ["📦", "package box"], ["✉️", "envelope mail"], ["📚", "books"], ["📝", "memo note"], ["📌", "pin"], ["🧸", "teddy bear"], ["🕯️", "candle"], ["🧹", "broom"], ["🛠️", "tools"], ["🚗", "car"], ["✈️", "airplane"], ["🚀", "rocket"],
  ] },
  { name: "Symbols", icon: "❤️", emojis: [
    ["❤️", "red heart love"], ["🧡", "orange heart"], ["💛", "yellow heart"], ["💚", "green heart"], ["💙", "blue heart"], ["💜", "purple heart"], ["🖤", "black heart"], ["🤍", "white heart"], ["💯", "hundred perfect"], ["✅", "check mark done"], ["❌", "cross no"], ["⭐", "star"], ["✨", "sparkles"], ["🔥", "fire hot"], ["💬", "speech message"], ["💭", "thought"], ["❓", "question"], ["❗", "exclamation"], ["⚠️", "warning"], ["♻️", "recycle"], ["🔔", "bell"], ["🔕", "bell muted"], ["➕", "plus add"], ["➖", "minus"], ["♾️", "infinity"],
  ] },
];

export function Composer({
  disabled,
  onSend,
  onTyping,
}: {
  disabled?: boolean;
  onSend: (text: string) => void;
  onTyping: (active: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<EmojiGroupName>(emojiGroups[0].name);
  const [query, setQuery] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef({ start: 0, end: 0 });

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) setPickerOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pickerOpen]);

  const visibleEmojis = useMemo(() => {
    const group = emojiGroups.find((item) => item.name === activeGroup) || emojiGroups[0];
    const source = query.trim()
      ? emojiGroups.flatMap((item) => item.emojis)
      : group.emojis;
    if (!query.trim()) return source;
    const normalized = query.trim().toLowerCase();
    return source.filter(([emoji, keywords]) => `${emoji} ${keywords}`.toLowerCase().includes(normalized));
  }, [activeGroup, query]);

  const updateCursor = (element: HTMLTextAreaElement) => {
    cursorRef.current = { start: element.selectionStart, end: element.selectionEnd };
  };

  const insertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    const start = Math.min(cursorRef.current.start, text.length);
    const end = Math.min(cursorRef.current.end, text.length);
    const nextText = `${text.slice(0, start)}${emoji}${text.slice(end)}`;
    const caret = start + emoji.length;
    cursorRef.current = { start: caret, end: caret };
    setText(nextText);
    onTyping(nextText.trim().length > 0);
    setPickerOpen(false);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(caret, caret);
    });
  };

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    onSend(value);
    setText("");
    cursorRef.current = { start: 0, end: 0 };
    onTyping(false);
  };

  return (
    <form
      className="flex items-end gap-2 border-t border-[var(--border)] bg-[var(--bg-header)] px-3 py-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div ref={pickerRef} className="relative shrink-0">
        <button
          type="button"
          className="icon-btn"
          title="Emoji"
          aria-label="Emoji"
          aria-expanded={pickerOpen}
          aria-controls="composer-emoji-picker"
          disabled={disabled}
          onMouseDown={(event) => {
            if (textareaRef.current) updateCursor(textareaRef.current);
            event.preventDefault();
          }}
          onClick={() => {
            setQuery("");
            setPickerOpen((open) => !open);
          }}
        >
          <Smile className="h-5 w-5" />
        </button>
        {pickerOpen ? (
          <section
            id="composer-emoji-picker"
            role="dialog"
            aria-label="Emoji picker"
            className="absolute bottom-11 left-0 z-50 flex max-h-[min(360px,calc(100vh-100px))] flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-modal)] p-2 shadow-2xl max-md:fixed max-md:bottom-16 max-md:left-3"
            style={{ width: "min(320px, calc(100vw - 24px))" }}
          >
            <label className="mb-2 flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[var(--bg-input)] px-2.5">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoComplete="off"
                aria-label="Search emoji"
                placeholder="Search emoji"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
              />
            </label>
            <div className="mb-2 flex shrink-0 gap-1 overflow-x-auto" role="tablist" aria-label="Emoji categories">
              {emojiGroups.map((group) => (
                <button
                  key={group.name}
                  type="button"
                  role="tab"
                  aria-label={group.name}
                  aria-selected={activeGroup === group.name}
                  title={group.name}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setActiveGroup(group.name);
                    setQuery("");
                  }}
                  className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md text-lg hover:bg-[var(--hover)] ${activeGroup === group.name ? "bg-[var(--selected)]" : ""}`}
                >
                  {group.icon}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-8 content-start gap-0.5 overflow-y-auto" aria-label={`${activeGroup} emojis`}>
              {visibleEmojis.map(([emoji, keywords], index) => (
                <button
                  key={`${emoji}-${index}`}
                  type="button"
                  aria-label={`${emoji} ${keywords}`}
                  title={keywords}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertEmoji(emoji)}
                  className="flex aspect-square min-w-0 items-center justify-center rounded-md text-[22px] leading-none hover:bg-[var(--hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#79a9ff]"
                >
                  {emoji}
                </button>
              ))}
              {visibleEmojis.length === 0 ? (
                <p className="col-span-8 py-6 text-center text-sm text-[var(--text-muted)]">No emoji found</p>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
      <textarea
        ref={textareaRef}
        value={text}
        disabled={disabled}
        rows={1}
        placeholder="Message"
        className="max-h-32 min-h-[40px] flex-1 resize-none rounded-full border border-white/50 bg-[var(--bg-input)] px-4 py-2.5 text-[15px] outline-none transition focus:border-[#79a9ff] focus:ring-1 focus:ring-[#79a9ff]"
        onSelect={(event) => updateCursor(event.currentTarget)}
        onClick={(event) => updateCursor(event.currentTarget)}
        onKeyUp={(event) => updateCursor(event.currentTarget)}
        onChange={(event) => {
          setText(event.target.value);
          updateCursor(event.target);
          onTyping(event.target.value.trim().length > 0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      {text.trim() ? (
        <button
          type="submit"
          disabled={disabled}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3a76f0] text-white disabled:opacity-40"
          aria-label="Send message"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      ) : (
        <button type="button" className="icon-btn" title="Voice message">
          <Mic className="h-5 w-5" />
        </button>
      )}
      <button type="button" className="icon-btn" title="Attachments coming soon" onClick={() => undefined}>
        <Plus className="h-5 w-5" />
      </button>
    </form>
  );
}
