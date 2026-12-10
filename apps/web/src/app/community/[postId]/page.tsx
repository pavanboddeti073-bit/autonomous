'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { CommunityPost, PostComment } from '@resqswarm/shared-types';

export default function CommunityPostDetailPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = use(params);
  const { token } = useAuthStore();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState('');

  const detailQuery = useQuery({
    queryKey: ['post', postId],
    queryFn: () => apiFetch<{ post: CommunityPost; comments: PostComment[] }>(`/posts/${postId}`),
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/posts/${postId}/comments`, {
        method: 'POST',
        token,
        body: JSON.stringify({ content: commentText }),
      }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
    },
  });

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <Link href="/community" className="text-sm text-primary hover:underline">← Back to Community</Link>
        {detailQuery.isLoading ? (
          <p className="text-sm text-muted">Loading post...</p>
        ) : detailQuery.data ? (
          <>
            <div className="bg-panel rounded-xl border border-borderc p-6 space-y-3">
              <div className="text-xs text-muted uppercase font-semibold">
                {detailQuery.data.post.category} • {detailQuery.data.post.verificationStatus}
              </div>
              <h1 className="text-2xl font-bold">{detailQuery.data.post.title}</h1>
              <p className="text-sm leading-relaxed">{detailQuery.data.post.content}</p>
            </div>

            <div className="bg-panel rounded-xl border border-borderc p-6 space-y-4">
              <h2 className="font-bold">Comments ({detailQuery.data.comments.length})</h2>
              {token && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commentMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <input
                    required
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a helpful reply..."
                    className="flex-1 px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={commentMutation.isPending}
                    className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold"
                  >
                    Reply
                  </button>
                </form>
              )}
              <div className="space-y-3">
                {detailQuery.data.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-panel-alt border border-borderc/60">
                    <div className="text-xs font-semibold">{c.authorName}</div>
                    <div className="text-sm mt-1">{c.content}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-emergency">Post not found.</p>
        )}
      </div>
    </AppShell>
  );
}
