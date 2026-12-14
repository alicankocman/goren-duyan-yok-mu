export type PostType = 'kayip' | 'bulundu';
export type PostStatus = 'aktif' | 'cozuldu';
export type CategoryId = 'evcil-hayvan' | 'arac' | 'esya' | 'belge' | 'diger';
export type CommentType = 'yorum' | 'gordum';

export interface Post {
  id: string;
  type: PostType;
  category: CategoryId;
  title: string;
  description: string;
  city: string;
  district?: string;
  location?: string;
  eventDate?: string;
  reward?: number;
  contactPhone?: string;
  images: string[];
  details: Record<string, string>;
  status: PostStatus;
  authorId: string;
  authorName: string;
  authorHeadline?: string;
  authorAvatar?: string;
  commentCount: number;
  supportCount: number;
  sightingCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

/** Yeni ilan oluştururken gönderilen alanlar */
export interface PostInput {
  type: PostType;
  category: CategoryId;
  title: string;
  description: string;
  city: string;
  district?: string;
  location?: string;
  eventDate?: string;
  reward?: number;
  contactPhone?: string;
  images: string[];
  details: Record<string, string>;
}

export interface PostSupporter {
  id: string;
  name: string;
  headline?: string;
  avatar?: string;
  supportedAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  type: CommentType;
  text: string;
  location?: string;
  authorId: string;
  authorName: string;
  authorHeadline?: string;
  authorAvatar?: string;
  createdAt: string;
  editedAt?: string;
}

export interface Profile {
  id: string;
  name: string;
  email?: string;
  headline: string;
  city: string;
  bio: string;
  avatar: string;
  cover?: string;
  createdAt?: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface Session {
  user: SessionUser;
  idToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface AppNotification {
  id: string;
  kind: 'sighting' | 'comment';
  postId: string;
  postTitle: string;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  preview: string;
  read: boolean;
  createdAt: string;
}

export interface Stats {
  total: number;
  active: number;
  resolved: number;
}

export interface ListParams {
  category?: string;
  type?: string;
  city?: string;
  status?: string;
  q?: string;
  limit?: number;
  cursor?: string;
}

export interface PostList {
  items: Post[];
  nextCursor: string | null;
}

export interface AuthApi {
  signUp(input: { email: string; password: string; name: string }): Promise<{ needsConfirmation: boolean }>;
  confirm(input: { email: string; code: string }): Promise<unknown>;
  resendCode(input: { email: string }): Promise<unknown>;
  signIn(input: { email: string; password: string }): Promise<Session>;
  forgotPassword(input: { email: string }): Promise<unknown>;
  confirmForgotPassword(input: { email: string; code: string; password: string }): Promise<unknown>;
  signOut(): void;
  getSession(): Promise<Session | null>;
}

/** Hem gerçek AWS istemcisi hem de demo (mock) istemcisi bu sözleşmeyi uygular. */
export interface Api {
  auth: AuthApi;
  listPosts(params?: ListParams): Promise<PostList>;
  getPost(id: string): Promise<{ post: Post; comments: PostComment[] }>;
  createPost(data: PostInput): Promise<{ post: Post }>;
  updatePost(id: string, data: Partial<Post>): Promise<{ post: Post }>;
  deletePost(id: string): Promise<unknown>;
  addComment(id: string, data: { text: string; type?: CommentType; location?: string }): Promise<{ comment: PostComment }>;
  updateComment(
    postId: string,
    commentId: string,
    data: { text: string; location?: string },
  ): Promise<{ comment: PostComment }>;
  deleteComment(
    postId: string,
    commentId: string,
  ): Promise<{ id: string; type: CommentType; commentCount: number; sightingCount: number }>;
  toggleSupport(id: string): Promise<{ supported: boolean; supportCount: number }>;
  getPostSupporters(
    id: string,
    params?: { limit?: number; cursor?: string; q?: string },
  ): Promise<{ items: PostSupporter[]; nextCursor: string | null; total?: number }>;
  getMySupports(): Promise<{ postIds: string[] }>;
  getMe(): Promise<{ profile: Profile; posts: Post[] }>;
  updateMe(data: Partial<Profile>): Promise<{ profile: Profile }>;
  getUser(id: string): Promise<{ profile: Profile; posts: Post[] }>;
  getNotifications(): Promise<{ items: AppNotification[]; unread: number }>;
  markNotificationsRead(): Promise<unknown>;
  getStats(): Promise<Stats>;
  uploadImage(file: File): Promise<string>;
}

/** API'den dönen hatalar */
export class ApiError extends Error {
  status?: number;
  code?: string;
  errors?: Record<string, string>;

  constructor(message: string, opts: { status?: number; code?: string; errors?: Record<string, string> } = {}) {
    super(message);
    this.name = 'ApiError';
    Object.assign(this, opts);
  }
}
