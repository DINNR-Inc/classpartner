"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useAutoResizeTextarea } from "@/hooks/use-auto-resize-textarea";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "@radix-ui/react-icons";

interface AI_PromptProps {
  onSubmit?: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function AI_Prompt({
  onSubmit,
  disabled = false,
  placeholder = "Ask about the lecture...",
}: AI_PromptProps) {
  const [value, setValue] = useState("");
  const { textareaRef, adjustHeight } = useAutoResizeTextarea({
    minHeight: 40,
    maxHeight: 120,
  });

  const handleSubmit = () => {
    if (!value.trim() || disabled) return;
    onSubmit?.(value.trim());
    setValue("");
    adjustHeight(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="w-full">
      <div className="flex items-end gap-2 rounded-xl bg-white/5 border border-white/10 p-2">
        {/* Textarea */}
        <div className="flex-1 overflow-y-auto" style={{ maxHeight: "120px" }}>
          <Textarea
            ref={textareaRef}
            id="ai-input"
            className={cn(
              "w-full resize-none border-none bg-transparent px-2 py-1.5",
              "text-[12px] text-white/90 placeholder:text-white/40",
              "focus-visible:ring-0 focus-visible:ring-offset-0",
              "min-h-[40px]"
            )}
            placeholder={placeholder}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              adjustHeight();
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled}
          />
        </div>

        {/* Send button - inline with textarea */}
        <AnimatePresence mode="wait">
          <motion.button
            key="send"
            type="button"
            onClick={handleSubmit}
            disabled={!value.trim() || disabled}
            className={cn(
              "shrink-0 rounded-lg p-2 transition-all",
              value.trim() && !disabled
                ? "bg-blue-500 text-white hover:bg-blue-600"
                : "bg-white/10 text-white/30 cursor-not-allowed"
            )}
            whileHover={value.trim() && !disabled ? { scale: 1.05 } : {}}
            whileTap={value.trim() && !disabled ? { scale: 0.95 } : {}}
          >
            <ArrowRightIcon
              className={cn(
                "h-4 w-4 transition-opacity duration-200",
                value.trim() && !disabled ? "opacity-100" : "opacity-30"
              )}
            />
          </motion.button>
        </AnimatePresence>
      </div>
    </div>
  );
}
