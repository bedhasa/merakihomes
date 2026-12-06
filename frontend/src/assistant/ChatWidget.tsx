'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ChatButton } from './ChatButton';
import { ChatWindow } from './ChatWindow';
import { OPEN_ASSISTANT_EVENT } from './openAssistant';
import { useChat } from './useChat';

/**
 * The chat window and its floating button. Pages where a floating button would cover content (the booking
 * flow) pass `showLauncher={false}` and open the chat with `openAssistant()` from a link of their own.
 */
export const ChatWidget: React.FC<{ showLauncher?: boolean }> = ({ showLauncher = true }) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Whatever opened the chat gets focus back when it closes: the floating button or the page's own link.
  const openerRef = useRef<HTMLElement | null>(null);
  const chat = useChat(inputRef);

  const closeChat = () => {
    setIsOpen(false);
    (buttonRef.current ?? openerRef.current)?.focus();
  };

  const openChat = () => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    chat.initializeConversation();
    setIsOpen(true);
  };

  useEffect(() => {
    window.addEventListener(OPEN_ASSISTANT_EVENT, openChat);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, openChat);
  });

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeChat();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <ChatWindow
            onClose={closeChat}
            closeButtonRef={closeButtonRef}
            inputRef={inputRef}
            messages={chat.messages}
            draft={chat.draft}
            onDraftChange={chat.setDraft}
            onSend={chat.sendMessage}
            isTyping={chat.isTyping}
            error={chat.error}
            onRetry={() => void chat.sendMessage(chat.retryText || '', true)}
            language={chat.language}
            onLanguageChange={chat.setLanguage}
          />
        )}
      </AnimatePresence>
      {showLauncher && (
        <ChatButton isOpen={isOpen} onClick={isOpen ? closeChat : openChat} buttonRef={buttonRef} />
      )}
    </>
  );
};
