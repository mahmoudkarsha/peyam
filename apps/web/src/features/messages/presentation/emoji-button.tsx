import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@newstarters/talk-ui/primitives/popover";
import { SmileIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

const EMOJIS = (
  "😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🙂 😉 😇 🤗 🤔 😐 😴 😢 😭 😡 😱 🥳 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤞 👋 🙌 " +
  "❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ⭐ ✨ 🎉 🎁 ☕ 🌹 🌸 🌙 ☀️ ⚡ ✅ ❌ ❓ ❗ 💯 📌 📎 📷 🎤 🎵 📅 ⏰ 🚗 ✈️ 🏠"
).split(" ");

/** A small panel of faces and signs that are added to the text. */
export function EmojiButton({ onPick }: { onPick: (emoji: string) => void }) {
  const { t } = useTranslation();
  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon" />}
        aria-label={t("messages.emoji")}
      >
        <SmileIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-72 p-2">
        <div className="grid max-h-56 grid-cols-7 overflow-y-auto">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="grid aspect-square place-items-center rounded-md text-xl outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                onPick(emoji);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
