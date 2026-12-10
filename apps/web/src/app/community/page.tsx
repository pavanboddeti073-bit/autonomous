'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Heart, MessageCircle, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { CommunityPost, PostCategory } from '@resqswarm/shared-types';

const FILTERS = [
  { key: 'all', label: 'Latest' },
  { key: 'emergency', label: 'Emergency' },
  { key: 'food_water', label: 'Food & Water' },
  { key: 'medical', label: 'Medical' },
  { key: 'road', label: 'Road Updates' },
  { key: 'volunteer', label: 'Volunteer Help' },
];

export default function CommunityPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<PostCategory>('general');
  const [approximateLocation, setApproximateLocation] = useState('');

  const postsQuery = useQuery({
    queryKey: ['posts', filter],
    queryFn: () => apiFetch<CommunityPost[]>(`/posts?filter=${filter}`),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<CommunityPost>('/posts', {
        method: 'POST',
        token,
        body: JSON.stringify({
          title,
          content,
          category,
          approximateLocation: approximateLocation || undefined,
          isEmergency: category === 'emergency',
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setContent('');
      setApproximateLocation('');
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => apiFetch(`/posts/${postId}/like`, { method: 'POST', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  });

  const flagMutation = useMutation({
    mutationFn: (postId: string) => apiFetch(`/posts/${postId}/flag`, { method: 'POST', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Community Network</h1>
            <p className="text-sm text-muted">Share local updates, road hazards, and relief availability.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  filter === f.key ? 'bg-primary text-white' : 'bg-panel border border-borderc text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {token && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="bg-panel rounded-xl border border-borderc p-5 space-y-3"
          >
            <h2 className="font-semibold text-sm">Publish Community Update</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Update title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="general">General Community Info</option>
                <option value="emergency">Emergency</option>
                <option value="help_needed">Help Needed</option>
                <option value="water_availability">Water Availability</option>
                <option value="food_availability">Food Availability</option>
                <option value="medical_assistance">Medical Assistance</option>
                <option value="road_conditions">Road Conditions</option>
                <option value="network_issues">Network Issues</option>
                <option value="volunteer_activity">Volunteer Activity</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Describe the situation (do not share private home addresses)..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                placeholder="Approximate area (optional)"
                value={approximateLocation}
                onChange={(e) => setApproximateLocation(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm flex-1 min-w-[200px]"
              />
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="px-5 py-2 bg-primary text-white rounded-lg text-sm font-semibold"
              >
                {createMutation.isPending ? 'Posting...' : 'Post Update'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4">
          {(postsQuery.data ?? []).map((post) => (
            <article
              key={post.id}
              className={`bg-panel rounded-xl border p-5 space-y-3 ${
                post.isEmergency ? 'border-emergency/50 bg-emergency/10/20' : 'border-borderc'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {post.isEmergency && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emergency text-white font-semibold">
                      <ShieldAlert className="w-3 h-3" /> EMERGENCY
                    </span>
                  )}
                  <span className="font-semibold text-primary uppercase">{post.category.replace('_', ' ')}</span>
                  <span className="text-muted">• {post.authorName}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-panel-alt font-medium">{post.verificationStatus}</span>
              </div>

              <Link href={`/community/${post.id}`} className="block font-bold text-lg hover:text-primary">
                {post.title}
              </Link>
              <p className="text-sm text-ink/90">{post.content}</p>
              {post.approximateLocation && (
                <div className="text-xs text-muted">Approximate location: {post.approximateLocation}</div>
              )}

              <div className="flex items-center gap-4 pt-2 border-t border-borderc/60 text-xs text-muted">
                <button
                  type="button"
                  disabled={!token}
                  onClick={() => likeMutation.mutate(post.id)}
                  className="inline-flex items-center gap-1 hover:text-emergency"
                >
                  <Heart className="w-4 h-4" /> {post.likesCount}
                </button>
                <Link href={`/community/${post.id}`} className="inline-flex items-center gap-1 hover:text-primary">
                  <MessageCircle className="w-4 h-4" /> {post.commentsCount} Comments
                </Link>
                <button
                  type="button"
                  disabled={!token}
                  onClick={() => flagMutation.mutate(post.id)}
                  className="ml-auto inline-flex items-center gap-1 hover:text-warning"
                >
                  <Flag className="w-3.5 h-3.5" /> Report Misleading ({post.flaggedCount})
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
