'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Send } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { ChatMessage, Conversation } from '@resqswarm/shared-types';

export default function ConversationDetailPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = use(params);
  const { token, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');

  const query = useQuery({
    queryKey: ['conversation', conversationId, token],
    enabled: Boolean(token),
    queryFn: () =>
      apiFetch<{ conversation: Conversation; messages: ChatMessage[] }>(
        `/conversations/${conversationId}/messages`,
        { token }
      ),
  });

  useEffect(() => {
    if (!token) return;
    const socket = io(getApiBaseUrl(), { auth: { token } });
    socket.emit('conversation:join', conversationId);
    socket.on('chat:message', () => {
      queryClient.invalidateQueries({ queryKey: ['conversation', conversationId, token] });
    });
    return () => {
      socket.disconnect();
    };
  }, [conversationId, token, queryClient]);

  const sendMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/conversations/${conversationId}/messages`, {
        method: 'POST',
        token,
        body: JSON.stringify({ content: text }),
      }),
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['conversation', conversationId, token] });
    },
  });

  return (
    <AppShell>
      <div className="max-w-3xl space-y-4">
        <Link href="/messages" className="text-sm text-primary hover:underline">← Back to Messages</Link>
        {query.data && (
          <div className="bg-panel rounded-2xl border border-borderc flex flex-col h-[520px]">
            <div className="p-4 border-b border-borderc font-bold">{query.data.conversation.title}</div>
            <div className="flex-1 p-4 space-y-3 overflow-y-auto">
              {query.data.messages.map((m) => {
                const mine = m.senderId === user?.id;
                return (
                  <div
                    key={m.id}
                    className={`max-w-[80%] p-3 rounded-xl text-sm ${
                      mine ? 'ml-auto bg-primary text-white' : 'bg-panel-alt text-ink'
                    }`}
                  >
                    <div className="text-[11px] opacity-75 mb-1">{m.senderName}</div>
                    <div>{m.content}</div>
                  </div>
                );
              })}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) sendMutation.mutate();
              }}
              className="p-3 border-t border-borderc flex gap-2"
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={sendMutation.isPending}
                className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold inline-flex items-center gap-1"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
