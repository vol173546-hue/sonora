'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Heart, MessageCircle, Trash2, Flag, Play, ListMusic, Share2 } from 'lucide-react';
import { PostJSON, CommentJSON } from '@/lib/types';
import { Avatar, Cover, PopMenu, Spinner } from '@/components/ui';
import { fmtTime, timeAgo } from '@/lib/format';
import { apiPost, apiDelete, apiGet } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { confirmDialog, promptDialog } from '@/stores/dialog';
import { usePlayer } from '@/stores/player';
import { useSession } from '@/hooks/use-session';

export function PostCard({ post, onDelete }: { post: PostJSON; onDelete?: (id: string) => void }) {
  const [isLiked, setIsLiked] = useState(post.isLiked);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentJSON[] | null>(null);
  const [newComment, setNewComment] = useState('');
  const [sending, setSending] = useState(false);
  const { self } = useSession();
  const p = usePlayer.getState();

  const toggleLike = async () => {
    try {
      const res = await apiPost<{ isLiked: boolean; likeCount: number }>(`/api/posts/${post.id}/like`);
      setIsLiked(res.isLiked);
      setLikeCount(res.likeCount);
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const loadComments = async () => {
    setShowComments((v) => !v);
    if (!showComments && comments === null) {
      try {
        const res = await apiGet<{ items: CommentJSON[] }>(`/api/posts/${post.id}/comments`);
        setComments(res.items);
      } catch {
        setComments([]);
      }
    }
  };

  const sendComment = async () => {
    if (!newComment.trim()) return;
    setSending(true);
    try {
      await apiPost(`/api/posts/${post.id}/comments`, { content: newComment.trim() });
      const res = await apiGet<{ items: CommentJSON[] }>(`/api/posts/${post.id}/comments`);
      setComments(res.items);
      setCommentCount((c) => c + 1);
      setNewComment('');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const delComment = async (id: string) => {
    try {
      await apiDelete(`/api/posts/${post.id}/comments?commentId=${id}`);
      setComments((cs) => (cs ? cs.filter((c) => c.id !== id) : cs));
      setCommentCount((c) => Math.max(0, c - 1));
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const remove = async () => {
    if (!(await confirmDialog({ title: 'Supprimer la publication', message: 'Supprimer cette publication ?', danger: true, confirmLabel: 'Supprimer' }))) return;
    try {
      await apiDelete(`/api/posts/${post.id}`);
      onDelete?.(post.id);
      toast('Publication supprimée', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const report = async () => {
    const reason = await promptDialog({ title: 'Motif du signalement ?', defaultValue: 'Contenu inapproprié', confirmLabel: 'Signaler' });
    if (!reason) return;
    try {
      await apiPost('/api/reports', { postId: post.id, reason });
      toast('Signalement transmis. Merci.', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const copyLink = async () => {
    try {
      const url = post.playlist ? `${window.location.origin}/share/${post.playlist.shareSlug}` : `${window.location.origin}/u/${post.user.username}`;
      await navigator.clipboard.writeText(url);
      toast('Lien copié', 'success');
    } catch {
      toast('Copie impossible', 'error');
    }
  };

  return (
    <article className="card p-4">
      {/* Auteur */}
      <div className="flex items-center gap-3 mb-3">
        <Link href={`/u/${post.user.username}`}>
          <Avatar src={post.user.avatarUrl} name={post.user.displayName} size={38} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/u/${post.user.username}`} className="text-sm font-semibold hover:underline">
            {post.user.displayName}
          </Link>
          <p className="text-xs text-muted">
            @{post.user.username} · {timeAgo(post.createdAt)}
          </p>
        </div>
        <PopMenu button={<button className="p-1.5 text-muted hover:text-ink text-lg">⋯</button>}>
          {(close) => (
            <>
              <button className="menu-item" onClick={() => { close(); copyLink(); }}>
                <Share2 size={15} /> Copier le lien
              </button>
              {!post.isOwn && (
                <button className="menu-item" onClick={() => { close(); report(); }}>
                  <Flag size={15} /> Signaler
                </button>
              )}
              {post.isOwn && (
                <button className="menu-item menu-item-danger" onClick={() => { close(); remove(); }}>
                  <Trash2 size={15} /> Supprimer
                </button>
              )}
            </>
          )}
        </PopMenu>
      </div>

      {/* Contenu */}
      {post.content && <p className="text-sm whitespace-pre-wrap mb-3">{post.content}</p>}

      {/* Morceau joint */}
      {post.track && (
        <div className="flex items-center gap-3 p-3 rounded-xl bg-raised cursor-pointer group"
          onClick={() => p.playTrack(post.track!, undefined, `Partagé par @${post.user.username}`)}>
          <Cover src={post.track.coverUrl} seed={post.track.id + post.track.title} className="w-12 h-12" rounded="rounded-lg" iconSize={20} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{post.track.title}</p>
            <p className="text-xs text-muted truncate">{post.track.artist} · {fmtTime(post.track.durationSec)}</p>
          </div>
          <span className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
            <Play size={16} fill="currentColor" />
          </span>
        </div>
      )}

      {/* Playlist jointe */}
      {post.playlist && (
        <Link href={`/playlist/${post.playlist.id}`} className="flex items-center gap-3 p-3 rounded-xl bg-raised hover:bg-raised/80">
          <Cover src={post.playlist.coverUrl} seed={post.playlist.id + post.playlist.name} className="w-12 h-12" rounded="rounded-lg" iconSize={20} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{post.playlist.name}</p>
            <p className="text-xs text-muted truncate">Playlist · {post.playlist.trackCount} morceaux</p>
          </div>
          <ListMusic size={18} className="text-muted shrink-0" />
        </Link>
      )}

      {/* Actions */}
      <div className="flex items-center gap-5 mt-3 text-sm text-muted">
        <button className={`flex items-center gap-1.5 hover:text-ink ${isLiked ? 'text-accent2' : ''}`} onClick={toggleLike}>
          <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} /> {likeCount}
        </button>
        <button className="flex items-center gap-1.5 hover:text-ink" onClick={loadComments}>
          <MessageCircle size={16} /> {commentCount}
        </button>
      </div>

      {/* Commentaires */}
      {showComments && (
        <div className="mt-3 border-t border-line pt-3 flex flex-col gap-3">
          {comments === null ? (
            <Spinner className="mx-auto" size={16} />
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5">
                <Avatar src={c.user.avatarUrl} name={c.user.displayName} size={28} />
                <div className="flex-1 min-w-0 bg-raised rounded-xl px-3 py-2">
                  <p className="text-xs font-semibold">
                    {c.user.displayName} <span className="text-muted font-normal">· {timeAgo(c.createdAt)}</span>
                  </p>
                  <p className="text-sm mt-0.5 break-words">{c.content}</p>
                </div>
                {(c.isOwn || self?.role === 'admin') && (
                  <button className="p-1 text-muted hover:text-danger" onClick={() => delComment(c.id)} aria-label="Supprimer">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))
          )}
          <div className="flex gap-2">
            <input
              className="input !py-2"
              placeholder="Ajouter un commentaire…"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendComment()}
            />
            <button className="btn btn-accent btn-sm" onClick={sendComment} disabled={sending || !newComment.trim()}>
              Envoyer
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
