export type UserRole = 'super_admin' | 'admin' | 'user' | 'guest';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isSuspended: boolean;
  createdAt: string;
  emailNotificationsEnabled?: boolean;
  avatarUrl?: string;
  adminStatus?: 'pending' | 'approved' | 'rejected';
  phone?: string;
  district?: string;
  bio?: string;
  country?: string;
  provinceState?: string;
  city?: string;
  lastLogin?: string;
  dob?: string;
  gender?: string;
  division?: string;
  residentialAddress?: string;
}

export type PostStatus = 'pending' | 'approved' | 'rejected';

export interface NewsPost {
  id: string;
  title: string;
  content: string;
  image?: string;
  images?: string[];
  videoUrl?: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  status: PostStatus;
  rejectReason?: string;
  category: string;
  district: string;
  createdAt: string;
  views: number;
  reactions?: {
    [reactionType: string]: string[]; // array of userIds who reacted
  };
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  content: string;
  createdAt: string;
  status: 'approved' | 'hidden';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  action: string;
  targetId?: string;
  details: string;
  createdAt: string;
}

export const DISTRICTS = {
  'Baltistan Division': ['Skardu', 'Ghanche', 'Shigar', 'Kharmang', 'Rondu'],
  'Gilgit Division': ['Gilgit', 'Hunza', 'Nagar', 'Ghizer', 'Gupis-Yasin'],
  'Diamer Division': ['Diamer', 'Astore', 'Tangir', 'Darel'],
};

export const CATEGORIES = [
  'Politics',
  'Education',
  'Sports',
  'Health',
  'Technology',
  'Tourism',
  'Culture',
  'Business',
  'Entertainment',
  'Environment',
  'Community News',
  'Government Announcements',
];
