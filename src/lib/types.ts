/* Types partagés client — miroirs des réponses API. */

export interface TrackJSON {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number | null;
  trackNo: number | null;
  durationSec: number;
  format: string;
  mime: string;
  sizeBytes: number;
  bitrateKbps: number | null;
  sampleRate: number | null;
  source: string;
  sharedPublicly: boolean;
  playCount: number;
  lastPlayedAt: number | null;
  createdAt: number;
  audioUrl: string;
  coverUrl: string | null;
  hasCover: boolean;
  ownerId: string;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  isFavorite: boolean;
}

export interface PlaylistJSON {
  id: string;
  name: string;
  description: string;
  visibility: 'private' | 'public' | 'link' | string;
  shareSlug: string | null;
  trackCount: number;
  totalDuration: number;
  createdAt: number;
  updatedAt: number;
  coverUrl: string | null;
  ownerId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  isOwner: boolean;
  isSaved: boolean;
}

export interface UserPublicJSON {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl?: string | null;
  createdAt: number;
  followers: number;
  following: number;
  isFollowing: boolean;
  tracksCount?: number;
  playlistsCount?: number;
  topArtists?: string[];
}

export interface PostUserLite {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface PostJSON {
  id: string;
  type: 'text' | 'track' | 'playlist' | string;
  content: string;
  createdAt: number;
  user: PostUserLite;
  track: TrackJSON | null;
  playlist: PlaylistJSON | null;
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isOwn: boolean;
}

export interface CommentJSON {
  id: string;
  content: string;
  createdAt: number;
  user: PostUserLite;
  isOwn: boolean;
}

export interface SelfJSON {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string;
  role: 'user' | 'admin' | string;
  avatarUrl: string | null;
  coverUrl?: string | null;
  createdAt: number;
  storage: { usedBytes: number; limitBytes: number };
  telegram: { linked: boolean; username: string | null };
}

export interface AlbumItem {
  key: string;
  name: string;
  artist: string;
  count: number;
  duration: number;
  coverTrackId: string | null;
}

export interface ArtistItem {
  key: string;
  name: string;
  count: number;
  duration: number;
  coverTrackId: string | null;
}

export interface Paged<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface HomeData {
  continueListening: { track: TrackJSON; playedAt: number }[];
  recent: TrackJSON[];
  favorites: TrackJSON[];
  playlists: PlaylistJSON[];
  recommended: TrackJSON[];
  trending: { track: TrackJSON; plays: number }[];
  followedPosts: PostJSON[];
  stats: {
    tracks: number;
    playlists: number;
    favorites: number;
    following: number;
    storageUsedBytes: number;
    storageLimitBytes: number;
  };
}

export interface SearchData {
  q: string;
  tracks: TrackJSON[];
  communityTracks: TrackJSON[];
  playlists: PlaylistJSON[];
  users: UserPublicJSON[];
  albums: AlbumItem[];
  artists: ArtistItem[];
}

export interface TelegramStatus {
  configured: boolean;
  botUsername: string | null;
  cyberBotUsername?: string | null;
  linked: boolean;
  telegramUsername: string | null;
  pendingToken: { token: string; expiresAt: number } | null;
  downloadLimitMb: number;
}
