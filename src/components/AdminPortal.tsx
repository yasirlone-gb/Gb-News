import { useState, useEffect } from 'react';
import { collection, query, getDocs, doc, updateDoc, deleteDoc, addDoc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { NewsPost, UserProfile, Comment, ActivityLog, DISTRICTS, CATEGORIES } from '../types';
import { Settings, ShieldAlert, Users, FileText, CheckCircle, XCircle, Trash2, Edit3, MessageSquare, Clipboard, Plus, ShieldCheck, PlayCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface AdminPortalProps {
  currentUser: UserProfile | null;
  newsPosts: NewsPost[];
  onRefreshPosts: () => void;
}

export default function AdminPortal({
  currentUser,
  newsPosts,
  onRefreshPosts,
}: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<'posts' | 'users' | 'comments' | 'logs' | 'analytics'>('posts');
  
  // Data States
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allComments, setAllComments] = useState<Comment[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Edit/Moderation States
  const [editingPost, setEditingPost] = useState<NewsPost | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDistrict, setEditDistrict] = useState('');

  // Create Admin Form States
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [createAdminMsg, setCreateAdminMsg] = useState<string | null>(null);

  // Users Search, Filters, and Modal Detail States
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'user' | 'admin' | 'super_admin'>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [selectedUserForDetail, setSelectedUserForDetail] = useState<UserProfile | null>(null);

  // Load data depending on active tab
  const fetchData = async () => {
    setIsLoading(true);
    try {
      if (activeTab === 'users') {
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const usersList = usersSnapshot.docs.map((d) => d.data() as UserProfile);
        // Sort users by name
        usersList.sort((a, b) => a.name.localeCompare(b.name));
        setAllUsers(usersList);

        // Fetch activity logs as well to support viewing user activity in detail panels
        const logsSnapshot = await getDocs(collection(db, 'activity_logs'));
        const logsList = logsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog));
        logsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setActivityLogs(logsList);
      } else if (activeTab === 'comments') {
        const commentsSnapshot = await getDocs(collection(db, 'comments'));
        const commentsList = commentsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Comment));
        setAllComments(commentsList);
      } else if (activeTab === 'logs') {
        const logsSnapshot = await getDocs(collection(db, 'activity_logs'));
        const logsList = logsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog));
        // Sort logs by date descending
        logsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setActivityLogs(logsList);
      }
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Always fetch users on load for all authorized admins/super_admins to support analytics dashboard and quick lookups
    if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) {
      getDocs(collection(db, 'users')).then((usersSnapshot) => {
        const usersList = usersSnapshot.docs.map((d) => d.data() as UserProfile);
        setAllUsers(usersList);
      }).catch(err => console.error("Error loading users:", err));
    }
  }, [activeTab]);

  // Log activity helper
  const logSystemActivity = async (action: string, details: string, targetId?: string) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'activity_logs'), {
        userId: currentUser.id,
        userName: currentUser.name,
        userEmail: currentUser.email,
        action,
        targetId: targetId || '',
        details,
        createdAt: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Failed to save activity log:', e);
    }
  };

  // DUPLICATE NEWS DETECTION HELPER
  const checkDuplicate = (pendingPost: NewsPost): { isDuplicate: boolean; score: number; existingPost: NewsPost | null; reason: string } => {
    // Only compare with approved, published articles
    const approvedPosts = newsPosts.filter(p => p.status === 'approved' && p.id !== pendingPost.id);
    
    for (const exp of approvedPosts) {
      let score = 0;
      let reasons: string[] = [];
      
      const title1 = pendingPost.title.toLowerCase().trim();
      const title2 = exp.title.toLowerCase().trim();
      
      if (title1 === title2) {
        score += 65;
        reasons.push("Exact title match");
      } else {
        const words1 = title1.split(/\s+/).filter(w => w.length > 3);
        const words2 = title2.split(/\s+/).filter(w => w.length > 3);
        const commonWords = words1.filter(w => words2.includes(w));
        if (commonWords.length >= 3) {
          score += Math.min(commonWords.length * 10, 45);
          reasons.push(`Title word overlap (${commonWords.length} matching terms: ${commonWords.slice(0,3).join(', ')})`);
        } else if (title1.includes(title2) || title2.includes(title1)) {
          score += 35;
          reasons.push("Title contains matching phrases");
        }
      }
      
      if (pendingPost.district.toLowerCase() === exp.district.toLowerCase()) {
        score += 15;
        reasons.push("Same district");
      }
      
      if (pendingPost.category.toLowerCase() === exp.category.toLowerCase()) {
        score += 15;
        reasons.push("Same category");
      }
      
      const date1 = new Date(pendingPost.createdAt).getTime();
      const date2 = new Date(exp.createdAt).getTime();
      const diffDays = Math.abs(date1 - date2) / (1000 * 60 * 60 * 24);
      if (diffDays <= 7) {
        score += 15;
        reasons.push(`Submitted within ${Math.ceil(diffDays)} days of existing article`);
      }

      const content1 = pendingPost.content.toLowerCase();
      const content2 = exp.content.toLowerCase();
      const cWords1 = content1.split(/\s+/).filter(w => w.length > 4);
      const cWords2 = content2.split(/\s+/).filter(w => w.length > 4);
      const commonCWords = cWords1.filter(w => cWords2.includes(w));
      if (commonCWords.length > 10) {
        score += 30;
        reasons.push(`Significant text similarity (${commonCWords.length} similar content terms)`);
      } else if (content1.includes(content2.substring(0, Math.min(100, content2.length))) || content2.includes(content1.substring(0, Math.min(100, content1.length)))) {
        score += 25;
        reasons.push("Content introductory sentences are similar");
      }

      if (score >= 45) {
        return {
          isDuplicate: true,
          score,
          existingPost: exp,
          reason: reasons.join(", ")
        };
      }
    }
    
    return {
      isDuplicate: false,
      score: 0,
      existingPost: null,
      reason: ""
    };
  };

  const handleRejectPostWithReason = async (post: NewsPost, reason: string) => {
    try {
      const postRef = doc(db, 'news_posts', post.id);
      await updateDoc(postRef, {
        status: 'rejected',
        rejectReason: reason,
      });

      let emailNotificationsEnabled = true;
      try {
        const authorRef = doc(db, 'users', post.authorId);
        const authorSnap = await getDoc(authorRef);
        if (authorSnap.exists()) {
          const authorData = authorSnap.data();
          if (authorData.emailNotificationsEnabled === false) {
            emailNotificationsEnabled = false;
          }
        }
      } catch (err) {
        console.error('Error reading author notification setting:', err);
      }

      let logDetail = `Rejected news post "${post.title}" for reason: "${reason}"`;

      if (emailNotificationsEnabled) {
        logDetail += ` [Notification email queued for ${post.authorEmail}]`;
        try {
          const emailRef = doc(collection(db, 'simulated_emails'));
          await setDoc(emailRef, {
            id: emailRef.id,
            recipientId: post.authorId,
            recipientEmail: post.authorEmail,
            subject: `⚠️ GB NEWS: Your article "${post.title}" was not approved`,
            body: `Dear ${post.authorName},\n\nWe would like to inform you that your submitted news article titled "${post.title}" was reviewed by our administration and was not approved for publishing at this time.\n\nRejection Reason: "${reason}"\n\nYou can revise your content and submit a fresh article. Thank you for your interest in Gilgit-Baltistan news.\n\nBest regards,\nGB NEWS Editorial Team`,
            createdAt: new Date().toISOString(),
          });
        } catch (emailErr) {
          console.error('Error saving simulated email:', emailErr);
        }
      }

      await logSystemActivity('REJECT_POST', logDetail, post.id);
      onRefreshPosts();
      alert('Post successfully marked as duplicate and rejected.');
    } catch (error) {
      alert('Error rejecting duplicate post');
    }
  };

  // POST MODERATION ACTIONS
  const handleApprovePost = async (post: NewsPost) => {
    try {
      const postRef = doc(db, 'news_posts', post.id);
      await updateDoc(postRef, {
        status: 'approved',
      });

      // Check author notifications preference
      let emailNotificationsEnabled = true;
      try {
        const authorRef = doc(db, 'users', post.authorId);
        const authorSnap = await getDoc(authorRef);
        if (authorSnap.exists()) {
          const authorData = authorSnap.data();
          if (authorData.emailNotificationsEnabled === false) {
            emailNotificationsEnabled = false;
          }
        }
      } catch (err) {
        console.error('Error reading author notification setting:', err);
      }

      let logDetail = `Approved news post titled "${post.title}"`;

      if (emailNotificationsEnabled) {
        logDetail += ` [Notification email queued for ${post.authorEmail}]`;
        // Create simulated email in database
        try {
          const emailRef = doc(collection(db, 'simulated_emails'));
          await setDoc(emailRef, {
            id: emailRef.id,
            recipientId: post.authorId,
            recipientEmail: post.authorEmail,
            subject: `📢 GB NEWS: Your article "${post.title}" has been APPROVED!`,
            body: `Dear ${post.authorName},\n\nWe are pleased to inform you that your submitted news article titled "${post.title}" has been reviewed by our administration and is now APPROVED and published on the GB NEWS platform.\n\nThank you for your valuable contribution to district-wise journalism in Gilgit-Baltistan!\n\nBest regards,\nGB NEWS Editorial Team`,
            createdAt: new Date().toISOString(),
          });
        } catch (emailErr) {
          console.error('Error saving simulated email:', emailErr);
        }
      } else {
        logDetail += ` [Notification email suppressed per user preference]`;
      }

      await logSystemActivity('APPROVE_POST', logDetail, post.id);
      onRefreshPosts();
    } catch (error) {
      alert('Error approving post');
    }
  };

  const handleRejectPost = async (post: NewsPost) => {
    const reason = prompt('Please enter a rejection reason (optional):') || 'Rejected by administration';
    try {
      const postRef = doc(db, 'news_posts', post.id);
      await updateDoc(postRef, {
        status: 'rejected',
        rejectReason: reason,
      });

      // Check author notifications preference
      let emailNotificationsEnabled = true;
      try {
        const authorRef = doc(db, 'users', post.authorId);
        const authorSnap = await getDoc(authorRef);
        if (authorSnap.exists()) {
          const authorData = authorSnap.data();
          if (authorData.emailNotificationsEnabled === false) {
            emailNotificationsEnabled = false;
          }
        }
      } catch (err) {
        console.error('Error reading author notification setting:', err);
      }

      let logDetail = `Rejected news post "${post.title}" for reason: "${reason}"`;

      if (emailNotificationsEnabled) {
        logDetail += ` [Notification email queued for ${post.authorEmail}]`;
        // Create simulated email in database
        try {
          const emailRef = doc(collection(db, 'simulated_emails'));
          await setDoc(emailRef, {
            id: emailRef.id,
            recipientId: post.authorId,
            recipientEmail: post.authorEmail,
            subject: `⚠️ GB NEWS: Your article "${post.title}" was not approved`,
            body: `Dear ${post.authorName},\n\nWe would like to inform you that your submitted news article titled "${post.title}" was reviewed by our administration and was not approved for publishing at this time.\n\nRejection Reason: "${reason}"\n\nYou can revise your content and submit a fresh article. Thank you for your interest in Gilgit-Baltistan news.\n\nBest regards,\nGB NEWS Editorial Team`,
            createdAt: new Date().toISOString(),
          });
        } catch (emailErr) {
          console.error('Error saving simulated email:', emailErr);
        }
      } else {
        logDetail += ` [Notification email suppressed per user preference]`;
      }

      await logSystemActivity('REJECT_POST', logDetail, post.id);
      onRefreshPosts();
    } catch (error) {
      alert('Error rejecting post');
    }
  };

  const handleStartEditPost = (post: NewsPost) => {
    setEditingPost(post);
    setEditTitle(post.title);
    setEditContent(post.content);
    setEditCategory(post.category);
    setEditDistrict(post.district);
  };

  const handleSaveEditedPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;

    // Permissions check: Super Admin can edit any post, Regular Admin can edit only their own
    const isSuperAdmin = currentUser?.role === 'super_admin';
    const isAuthor = editingPost.authorId === currentUser?.id;
    if (!isSuperAdmin && !isAuthor) {
      alert('Unauthorized: Regular Admins are only permitted to edit their own articles.');
      return;
    }

    try {
      const postRef = doc(db, 'news_posts', editingPost.id);
      await updateDoc(postRef, {
        title: editTitle.trim(),
        content: editContent.trim(),
        category: editCategory,
        district: editDistrict,
      });
      await logSystemActivity('EDIT_POST', `Edited news post content/metadata for "${editTitle}"`, editingPost.id);
      setEditingPost(null);
      onRefreshPosts();
    } catch (error) {
      alert('Error editing post');
    }
  };

  const handleDeletePost = async (postId: string, title: string) => {
    const postToDelete = newsPosts.find(p => p.id === postId);
    if (!postToDelete) return;

    // Permissions check: Super Admin can delete any post, Regular Admin can delete only their own
    const isSuperAdmin = currentUser?.role === 'super_admin';
    const isAuthor = postToDelete.authorId === currentUser?.id;
    if (!isSuperAdmin && !isAuthor) {
      alert('Unauthorized: Regular Admins are only permitted to delete their own articles.');
      return;
    }

    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      await deleteDoc(doc(db, 'news_posts', postId));
      await logSystemActivity('DELETE_POST', `Deleted news post titled "${title}"`, postId);
      onRefreshPosts();
    } catch (error) {
      alert('Error deleting post');
    }
  };

  // USER MANAGEMENT ACTIONS (Super Admin Only)
  const handleToggleSuspendUser = async (user: UserProfile) => {
    if (user.role === 'super_admin') {
      alert('You cannot suspend the Super Admin!');
      return;
    }

    const newSuspended = !user.isSuspended;
    try {
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        isSuspended: newSuspended,
      });
      await logSystemActivity(
        newSuspended ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
        `${newSuspended ? 'Suspended' : 'Unsuspended'} user account: ${user.name} (${user.email})`,
        user.id
      );
      fetchData(); // Refresh users
    } catch (error) {
      alert('Error updating user suspension status');
    }
  };

  const handleChangeUserRole = async (user: UserProfile, newRole: 'user' | 'admin' | 'super_admin') => {
    if (user.role === 'super_admin' && currentUser?.id !== 'super_admin_yasir') {
      alert('Only the default Super Admin (Muhammad Yasir Lone) can change Super Admin roles!');
      return;
    }

    try {
      const userRef = doc(db, 'users', user.id);
      const updates: any = { role: newRole };
      if (newRole === 'admin') {
        updates.adminStatus = 'approved';
      }
      await updateDoc(userRef, updates);
      await logSystemActivity(
        'CHANGE_ROLE',
        `Changed role of ${user.name} from ${user.role} to ${newRole}`,
        user.id
      );
      fetchData(); // Refresh users
    } catch (error) {
      alert('Error changing user role');
    }
  };

  const handleDeleteUser = async (user: UserProfile) => {
    if (user.role === 'super_admin') {
      alert('You are forbidden from deleting the Super Admin account!');
      return;
    }

    if (!confirm(`Are you absolutely sure you want to delete user "${user.name}"? This action is irreversible.`)) return;

    try {
      await deleteDoc(doc(db, 'users', user.id));
      await logSystemActivity('DELETE_USER', `Deleted user profile: ${user.name} (${user.email})`, user.id);
      fetchData();
    } catch (error) {
      alert('Error deleting user');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateAdminMsg(null);

    if (!newAdminName.trim() || !newAdminEmail.trim() || !newAdminPassword.trim()) {
      setCreateAdminMsg('All fields are required.');
      return;
    }

    try {
      const adminId = `admin_${Date.now()}`;
      await setDoc(doc(db, 'users', adminId), {
        id: adminId,
        name: newAdminName.trim(),
        email: newAdminEmail.trim().toLowerCase(),
        password: newAdminPassword,
        role: 'admin',
        isSuspended: false,
        createdAt: new Date().toISOString(),
      });

      await logSystemActivity('CREATE_ADMIN', `Created new Admin account: ${newAdminName} (${newAdminEmail})`, adminId);
      
      setCreateAdminMsg('Success! New Admin account created successfully.');
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      fetchData(); // Refresh list
    } catch (error) {
      setCreateAdminMsg('Failed to create Admin. Try again.');
    }
  };

  const handleApproveAdmin = async (user: UserProfile) => {
    try {
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        adminStatus: 'approved'
      });

      // Send simulated email
      try {
        const emailRef = doc(collection(db, 'simulated_emails'));
        await setDoc(emailRef, {
          id: emailRef.id,
          recipientId: user.id,
          recipientEmail: user.email,
          subject: '🎉 GB NEWS: Your Admin Account Has Been Approved!',
          body: `Dear ${user.name},\n\nWe are pleased to inform you that your registration request for a Regular Admin account has been approved by the Super Admin.\n\nYou can now log in to the GB NEWS platform using your registered credentials to access admin tools, content reviews, and article management.\n\nBest regards,\nGB NEWS Systems Team`,
          createdAt: new Date().toISOString(),
        });
      } catch (emailErr) {
        console.error('Error saving simulated email for admin approval:', emailErr);
      }

      await logSystemActivity(
        'APPROVE_ADMIN',
        `Approved admin registration request for ${user.name} (${user.email})`,
        user.id
      );

      alert(`Successfully approved Admin registration for ${user.name}!`);
      fetchData(); // Refresh users
    } catch (err: any) {
      console.error('Error approving admin:', err);
      alert('Error approving admin: ' + (err.message || err));
    }
  };

  const handleRejectAdmin = async (user: UserProfile) => {
    try {
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        adminStatus: 'rejected'
      });

      // Send simulated email
      try {
        const emailRef = doc(collection(db, 'simulated_emails'));
        await setDoc(emailRef, {
          id: emailRef.id,
          recipientId: user.id,
          recipientEmail: user.email,
          subject: '❌ GB NEWS: Your Admin Account Request Was Rejected',
          body: `Dear ${user.name},\n\nWe regret to inform you that your registration request for a Regular Admin account has been rejected by the Super Admin.\n\nYou will not be able to log in to the platform with administrative permissions. If you believe this was an error, please contact the Super Admin team.\n\nBest regards,\nGB NEWS Systems Team`,
          createdAt: new Date().toISOString(),
        });
      } catch (emailErr) {
        console.error('Error saving simulated email for admin rejection:', emailErr);
      }

      await logSystemActivity(
        'REJECT_ADMIN',
        `Rejected admin registration request for ${user.name} (${user.email})`,
        user.id
      );

      alert(`Successfully rejected Admin registration for ${user.name}.`);
      fetchData(); // Refresh users
    } catch (err: any) {
      console.error('Error rejecting admin:', err);
      alert('Error rejecting admin: ' + (err.message || err));
    }
  };

  // COMMENT MODERATION ACTIONS
  const handleModerateComment = async (commentId: string, currentStatus: 'approved' | 'hidden') => {
    const newStatus = currentStatus === 'approved' ? 'hidden' : 'approved';
    try {
      const commentRef = doc(db, 'comments', commentId);
      await updateDoc(commentRef, {
        status: newStatus,
      });
      await logSystemActivity(
        newStatus === 'hidden' ? 'HIDE_COMMENT' : 'APPROVE_COMMENT',
        `Set comment ${commentId} status to ${newStatus}`,
        commentId
      );
      fetchData(); // Refresh comments
    } catch (error) {
      alert('Error updating comment');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Delete this comment permanently?')) return;
    try {
      await deleteDoc(doc(db, 'comments', commentId));
      await logSystemActivity('DELETE_COMMENT', `Deleted comment id: ${commentId}`, commentId);
      fetchData(); // Refresh comments
    } catch (error) {
      alert('Error deleting comment');
    }
  };

  // ANALYTICS CALCULATIONS
  const totalViews = newsPosts.reduce((acc, p) => acc + (p.views || 0), 0);
  const pendingCount = newsPosts.filter((p) => p.status === 'pending').length;
  const approvedCount = newsPosts.filter((p) => p.status === 'approved').length;
  const rejectedCount = newsPosts.filter((p) => p.status === 'rejected').length;

  const isSuperAdmin = currentUser?.role === 'super_admin';

  return (
    <div id="admin-portal-container" className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {isSuperAdmin && allUsers.filter(u => u.role === 'admin' && u.adminStatus === 'pending').length > 0 && (
        <div id="pending-admins-alert" className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-3xl flex items-center justify-between gap-4 shadow-sm animate-pulse">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-amber-950">Pending Admin Registrations</p>
              <p className="text-[11px] text-amber-700 font-medium">There are {allUsers.filter(u => u.role === 'admin' && u.adminStatus === 'pending').length} pending admin registration request(s) awaiting your security approval.</p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('users')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[11px] font-bold transition cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {/* Admin Title Card */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl mb-8 border border-slate-800 shadow-xl">
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Settings className="w-6 h-6 text-blue-400" /> GB NEWS Administration Portal
        </h2>
        <p className="text-slate-400 text-xs mt-1 leading-relaxed">
          Logged in as: <b className="text-blue-400 font-mono">{currentUser?.name}</b> • Authorized Level:{' '}
          <span className="text-white font-bold uppercase tracking-wider">{currentUser?.role.replace('_', ' ')}</span>
        </p>
      </div>

      {/* Tabs list */}
      <div className="flex border-b border-slate-100 mb-6 overflow-x-auto scrollbar-none gap-2">
        <button
          onClick={() => setActiveTab('posts')}
          className={`px-4 py-2.5 font-bold text-xs transition border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'posts'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" /> Content Reviews ({pendingCount} Pending)
        </button>

        {(isSuperAdmin || currentUser?.role === 'admin') && (
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 font-bold text-xs transition border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'users'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
          >
            <Users className="w-4 h-4" /> User Directory
          </button>
        )}

        <button
          onClick={() => setActiveTab('comments')}
          className={`px-4 py-2.5 font-bold text-xs transition border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'comments'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-4 h-4" /> Comment Moderation
        </button>

        {isSuperAdmin && (
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 font-bold text-xs transition border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'logs'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Clipboard className="w-4 h-4" /> Activity Logs Monitor
          </button>
        )}

        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2.5 font-bold text-xs transition border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'analytics'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Platform Analytics
        </button>
      </div>

      {/* Tab Panels */}
      <div>
        {/* TAB 1: PENDING & ACTIVE POSTS REVIEW */}
        {activeTab === 'posts' && (
          <div className="space-y-8">
            {/* Modal Edit Overlay (Conditional) */}
            {editingPost && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
                <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Edit3 className="w-5 h-5 text-blue-600" /> Edit News Post Before Approval
                  </h3>
                  
                  <form onSubmit={handleSaveEditedPost} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Article Title</label>
                      <input
                        type="text"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 transition"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Category</label>
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">District</label>
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none font-sans"
                          value={editDistrict}
                          onChange={(e) => setEditDistrict(e.target.value)}
                        >
                          {Object.values(DISTRICTS).flat().map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">News Article Content</label>
                      <textarea
                        rows={6}
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-blue-500 transition font-sans"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                      <button
                        type="button"
                        onClick={() => setEditingPost(null)}
                        className="px-4 py-2 bg-slate-100 rounded-xl text-slate-600 text-xs font-semibold hover:bg-slate-200 transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-blue-600 rounded-xl text-white text-xs font-semibold hover:bg-blue-500 transition cursor-pointer"
                      >
                        Save & Update Post
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Submissions Section */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5 font-sans">
                Pending Submissions Review ({pendingCount})
              </h3>

              <div className="space-y-4">
                {newsPosts.filter((p) => p.status === 'pending').length > 0 ? (
                  newsPosts
                    .filter((p) => p.status === 'pending')
                    .map((post) => {
                      const dupCheck = checkDuplicate(post);
                      return (
                        <div
                          key={post.id}
                          className="p-5 bg-slate-50/50 rounded-2xl border border-slate-100 flex flex-col justify-between gap-4"
                        >
                          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div className="space-y-1.5 flex-1 max-w-2xl">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="bg-amber-100 text-amber-800 text-[9px] font-bold font-mono px-2 py-0.5 rounded uppercase">
                                  PENDING REVIEW
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">By {post.authorName} ({post.authorEmail})</span>
                                <span className="text-[10px] font-mono text-slate-400">• District: {post.district}</span>
                                <span className="text-[10px] font-mono text-slate-400">• Category: {post.category}</span>
                              </div>
                              <h4 className="font-bold text-slate-900 text-sm leading-snug">{post.title}</h4>
                              <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">{post.content}</p>
                            </div>

                            {/* Approvals action buttons */}
                            <div className="flex items-center gap-2 self-stretch md:self-auto shrink-0 flex-wrap sm:flex-nowrap">
                              <button
                                onClick={() => handleStartEditPost(post)}
                                className="flex-1 sm:flex-none bg-slate-900 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-slate-800 transition flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                onClick={() => handleApprovePost(post)}
                                className="flex-1 sm:flex-none bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <CheckCircle className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                onClick={() => handleRejectPost(post)}
                                className="flex-1 sm:flex-none bg-rose-50 text-rose-600 text-xs font-semibold px-3 py-2 rounded-xl hover:bg-rose-100 transition flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reject
                              </button>
                            </div>
                          </div>

                          {/* Duplicate warning alert if detected */}
                          {dupCheck.isDuplicate && (
                            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl space-y-3 mt-2 animate-fade-in">
                              <div className="flex items-center gap-2 text-rose-800 font-extrabold text-xs">
                                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                                <span>⚠ Possible Duplicate Found (Similarity Score: {dupCheck.score}%)</span>
                              </div>
                              
                              <div className="text-[11px] text-slate-700 space-y-1 font-sans">
                                <p><b>Existing Published Article:</b> "{dupCheck.existingPost?.title}"</p>
                                <p><b>Existing Publication Date:</b> {dupCheck.existingPost ? new Date(dupCheck.existingPost.createdAt).toLocaleDateString() : 'N/A'}</p>
                                <p><b>Existing Location / District:</b> {dupCheck.existingPost?.district}</p>
                                <p><b>Similarity Reason:</b> <span className="text-rose-600 font-medium">{dupCheck.reason}</span></p>
                              </div>

                              <div className="flex flex-wrap gap-2 pt-2 border-t border-rose-100/50">
                                <button
                                  onClick={() => {
                                    alert(`--- EXISTING PUBLISHED ARTICLE ---\n\nTitle: "${dupCheck.existingPost?.title}"\nLocation: ${dupCheck.existingPost?.district}\nDate: ${dupCheck.existingPost ? new Date(dupCheck.existingPost.createdAt).toLocaleString() : 'N/A'}\nCategory: ${dupCheck.existingPost?.category}\n\nContent:\n${dupCheck.existingPost?.content}`);
                                  }}
                                  className="px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg hover:bg-slate-800 transition cursor-pointer"
                                >
                                  View Existing Article
                                </button>
                                <button
                                  onClick={() => handleApprovePost(post)}
                                  className="px-3 py-1.5 bg-blue-600 text-white text-[10px] font-bold rounded-lg hover:bg-blue-500 transition cursor-pointer"
                                >
                                  Continue Approval
                                </button>
                                <button
                                  onClick={() => {
                                    const reason = `Duplicate of existing article: "${dupCheck.existingPost?.title}"`;
                                    handleRejectPostWithReason(post, reason);
                                  }}
                                  className="px-3 py-1.5 bg-rose-600 text-white text-[10px] font-bold rounded-lg hover:bg-rose-500 transition cursor-pointer"
                                >
                                  Reject Duplicate
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                ) : (
                  <p className="text-center text-slate-400 text-xs py-6 font-mono bg-slate-50/50 rounded-2xl border border-slate-50">
                    No pending news posts awaiting moderation. All caught up!
                  </p>
                )}
              </div>
            </div>

            {/* Published & Rejected News Posts List */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5 font-sans">
                Active & Moderated News Feed ({newsPosts.filter((p) => p.status !== 'pending').length})
              </h3>

              <div className="space-y-4">
                {newsPosts.filter((p) => p.status !== 'pending').map((post) => (
                  <div
                    key={post.id}
                    className="p-4 bg-slate-50/20 rounded-2xl border border-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded uppercase ${
                          post.status === 'approved'
                            ? 'bg-blue-50 text-blue-800 border border-blue-100'
                            : 'bg-rose-50 text-rose-800 border border-rose-100'
                        }`}>
                          {post.status}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{post.district} • {post.category}</span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-xs truncate max-w-lg">{post.title}</h4>
                      {post.rejectReason && (
                        <p className="text-rose-600 text-[10px] font-mono leading-tight">Rejection Reason: "{post.rejectReason}"</p>
                      )}
                    </div>

                    {(currentUser?.role === 'super_admin' || post.authorId === currentUser?.id) ? (
                      <div className="flex items-center gap-2 w-full sm:w-auto self-stretch sm:self-auto">
                        <button
                          onClick={() => handleStartEditPost(post)}
                          className="flex-1 sm:flex-none p-1.5 hover:bg-slate-100 rounded text-slate-600 transition flex items-center justify-center gap-1 text-[10px] cursor-pointer"
                          title="Edit Article"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => handleDeletePost(post.id, post.title)}
                          className="flex-1 sm:flex-none p-1.5 hover:bg-rose-50 rounded text-rose-600 transition flex items-center justify-center gap-1 text-[10px] cursor-pointer"
                          title="Delete Article"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-medium italic">Read-only (Authored by {post.authorName || 'Staff'})</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USER PROFILES & ROLES MANAGEMENT */}
        {activeTab === 'users' && (isSuperAdmin || currentUser?.role === 'admin') && (
          <div className="space-y-8 animate-fade-in">
            {/* Pending Admin Approvals Section (Super Admin Only) */}
            {isSuperAdmin && (
              <div id="pending-admin-approvals-panel" className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
                <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5 font-sans">
                  <ShieldAlert className="w-4 h-4 text-amber-600" /> Pending Admin Registration Requests ({allUsers.filter(u => u.role === 'admin' && u.adminStatus === 'pending').length})
                </h3>
                
                <div className="space-y-4">
                  {allUsers.filter(u => u.role === 'admin' && u.adminStatus === 'pending').length > 0 ? (
                    allUsers.filter(u => u.role === 'admin' && u.adminStatus === 'pending').map((user) => (
                      <div
                        key={user.id}
                        className="p-5 bg-amber-50/30 rounded-2xl border border-amber-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-amber-100 text-amber-800 text-[9px] font-bold font-mono px-2 py-0.5 rounded uppercase">
                              Awaiting Super Admin Approval
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">Registered: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Unknown'}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm">{user.name}</h4>
                          <p className="text-slate-500 text-xs font-mono">Email: {user.email}</p>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                          <button
                            onClick={() => handleApproveAdmin(user)}
                            className="flex-1 md:flex-none bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <CheckCircle className="w-4 h-4" /> Approve Admin
                          </button>
                          <button
                            onClick={() => handleRejectAdmin(user)}
                            className="flex-1 md:flex-none bg-rose-50 text-rose-600 text-xs font-semibold px-4 py-2 rounded-xl hover:bg-rose-100 transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" /> Reject Request
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-slate-400 text-xs py-6 font-mono bg-slate-50/50 rounded-2xl border border-slate-50">
                      No pending admin registrations awaiting approval.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Create Admin Directly Form (Super Admin Only) */}
            {isSuperAdmin && (
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
                <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5 font-sans">
                  <Plus className="w-4 h-4 text-blue-600" /> Create Regular Admin Account Directly
                </h3>

                <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Yasir Admin"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-sans"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="Enter email address"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-sans"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">System Password</label>
                    <input
                      type="password"
                      placeholder="Enter password"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-sans"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-blue-600 text-white text-xs font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition shadow-sm cursor-pointer h-[38px] flex items-center justify-center font-sans"
                  >
                    Create Admin Profile
                  </button>
                </form>

                {createAdminMsg && (
                  <p className={`text-xs font-bold ${createAdminMsg.includes('Success') ? 'text-blue-600' : 'text-rose-600'}`}>
                    {createAdminMsg}
                  </p>
                )}
              </div>
            )}

            {/* User Directory Filters */}
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  placeholder="Search by name, email, or district..."
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-sans"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <select
                  className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none font-sans"
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as any)}
                >
                  <option value="all">All Roles</option>
                  <option value="user">Contributor</option>
                  <option value="admin">Regular Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>

                <select
                  className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none font-sans"
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value as any)}
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            {/* Users Database Table */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm overflow-hidden">
              <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 mb-4 font-sans flex items-center justify-between">
                <span>Users Database Records ({allUsers.length})</span>
                {userSearch && <span className="text-xs text-slate-400 font-normal">Filtered: {
                  allUsers.filter((user) => {
                    const matchesSearch = user.name.toLowerCase().includes(userSearch.toLowerCase()) || user.email.toLowerCase().includes(userSearch.toLowerCase()) || (user.district && user.district.toLowerCase().includes(userSearch.toLowerCase()));
                    const matchesRole = userRoleFilter === 'all' || user.role === userRoleFilter;
                    const matchesStatus = userStatusFilter === 'all' || (userStatusFilter === 'active' && !user.isSuspended) || (userStatusFilter === 'suspended' && user.isSuspended);
                    return matchesSearch && matchesRole && matchesStatus;
                  }).length
                } matches</span>}
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-mono text-slate-400 uppercase">
                      <th className="pb-3 font-semibold">User Details</th>
                      <th className="pb-3 font-semibold">Email</th>
                      <th className="pb-3 font-semibold">Phone / Location</th>
                      <th className="pb-3 font-semibold">Role</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {allUsers
                      .filter((user) => {
                        const matchesSearch = 
                          user.name.toLowerCase().includes(userSearch.toLowerCase()) ||
                          user.email.toLowerCase().includes(userSearch.toLowerCase()) ||
                          (user.phone && user.phone.includes(userSearch)) ||
                          (user.district && user.district.toLowerCase().includes(userSearch.toLowerCase())) ||
                          (user.city && user.city.toLowerCase().includes(userSearch.toLowerCase()));

                        const matchesRole = userRoleFilter === 'all' || user.role === userRoleFilter;

                        const matchesStatus = 
                          userStatusFilter === 'all' || 
                          (userStatusFilter === 'active' && !user.isSuspended) || 
                          (userStatusFilter === 'suspended' && user.isSuspended);

                        return matchesSearch && matchesRole && matchesStatus;
                      })
                      .map((user) => (
                        <tr key={user.id} className="hover:bg-slate-50/50">
                          <td className="py-3.5 font-bold text-slate-900">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-tr from-blue-600 to-indigo-505 flex items-center justify-center font-bold text-xs text-white shadow-sm shrink-0">
                                {user.avatarUrl ? (
                                  <img
                                    src={user.avatarUrl}
                                    alt={user.name}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  user.name.slice(0, 2).toUpperCase()
                                )}
                              </div>
                              <div>
                                <p className="text-slate-900 font-bold leading-none mb-1">{user.name}</p>
                                {user.role === 'admin' && (
                                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                                    user.adminStatus === 'approved' 
                                      ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                                      : user.adminStatus === 'rejected'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-100'
                                      : 'bg-amber-50 text-amber-700 border border-amber-100 animate-pulse'
                                  }`}>
                                    Admin: {user.adminStatus || 'approved'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 text-slate-600 font-mono">
                            {user.email}
                          </td>
                          <td className="py-3.5 font-sans text-slate-600">
                            <p className="font-semibold text-slate-900">{user.phone || 'Not Provided'}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{user.district || user.city || 'Gilgit-Baltistan'}</p>
                          </td>
                          <td className="py-3.5">
                            {isSuperAdmin && user.id !== 'super_admin_yasir' ? (
                              <select
                                className="bg-slate-50 border border-slate-100 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none"
                                value={user.role}
                                onChange={(e) => handleChangeUserRole(user, e.target.value as any)}
                              >
                                <option value="user">Contributor</option>
                                <option value="admin">Regular Admin</option>
                                <option value="super_admin">Super Admin</option>
                              </select>
                            ) : (
                              <span className="font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg text-[9px] uppercase tracking-wider">
                                {user.role === 'user' ? 'Contributor' : user.role.replace('_', ' ')}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              user.isSuspended ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                            }`}>
                              {user.isSuspended ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td className="py-3.5 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={() => setSelectedUserForDetail(user)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition cursor-pointer font-sans"
                            >
                              View Profile
                            </button>
                            {isSuperAdmin && (
                              <>
                                <button
                                  onClick={() => handleToggleSuspendUser(user)}
                                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                                    user.isSuspended ? 'bg-blue-50 text-blue-700 hover:bg-blue-100' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  }`}
                                  disabled={user.role === 'super_admin'}
                                >
                                  {user.isSuspended ? 'Unsuspend' : 'Suspend'}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(user)}
                                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-xl transition inline-flex items-center cursor-pointer"
                                  disabled={user.role === 'super_admin'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Full Profile Detail Popup Modal */}
            {selectedUserForDetail && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 font-sans backdrop-blur-sm">
                <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full border border-slate-100 shadow-2xl relative space-y-6 max-h-[90vh] overflow-y-auto scrollbar-none">
                  <button
                    onClick={() => setSelectedUserForDetail(null)}
                    className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700 transition cursor-pointer"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>

                  <div className="flex flex-col items-center text-center space-y-3">
                    <div className="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-bold text-2xl text-white shadow-md">
                      {selectedUserForDetail.avatarUrl ? (
                        <img
                          src={selectedUserForDetail.avatarUrl}
                          alt={selectedUserForDetail.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        selectedUserForDetail.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-lg">{selectedUserForDetail.name}</h3>
                      <span className="text-[9px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-100">
                        {selectedUserForDetail.role === 'user' ? 'Contributor' : selectedUserForDetail.role.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Email Address</span>
                      <span className="text-slate-900 font-bold font-mono">{selectedUserForDetail.email}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Phone Number</span>
                      <span className="text-slate-900 font-bold">{selectedUserForDetail.phone || 'Not Provided'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Country</span>
                      <span className="text-slate-900 font-bold">{selectedUserForDetail.country || 'Pakistan'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Province / State</span>
                      <span className="text-slate-900 font-bold">{selectedUserForDetail.provinceState || 'Gilgit-Baltistan'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">City / District</span>
                      <span className="text-slate-900 font-bold">{selectedUserForDetail.city || selectedUserForDetail.district || 'Gilgit'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Registration Date</span>
                      <span className="text-slate-900 font-bold">{selectedUserForDetail.createdAt ? new Date(selectedUserForDetail.createdAt).toLocaleDateString() : 'Unknown'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-50">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Last Login</span>
                      <span className="text-slate-900 font-bold font-mono">{selectedUserForDetail.lastLogin ? new Date(selectedUserForDetail.lastLogin).toLocaleString() : 'Never'}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-400 font-mono uppercase text-[9px]">Account Status</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedUserForDetail.isSuspended ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {selectedUserForDetail.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </div>
                  </div>

                  {/* USER RECENT ACTIVITY LOG HISTORY */}
                  <div className="border-t border-slate-100 pt-4 space-y-2">
                    <h4 className="text-xs font-extrabold text-slate-800 font-sans uppercase tracking-wider text-[10px]">Recent User Activity</h4>
                    <div className="space-y-1.5">
                      {activityLogs.filter(log => log.userId === selectedUserForDetail.id || log.userEmail === selectedUserForDetail.email).length > 0 ? (
                        activityLogs
                          .filter(log => log.userId === selectedUserForDetail.id || log.userEmail === selectedUserForDetail.email)
                          .slice(0, 3)
                          .map(log => (
                            <div key={log.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[10px] font-sans flex flex-col gap-1">
                              <div className="flex justify-between items-center text-slate-400">
                                <span className="font-extrabold text-[8px] tracking-widest uppercase text-blue-600 bg-blue-50 px-1 py-0.5 rounded">{log.action}</span>
                                <span className="font-mono text-[8px]">{new Date(log.createdAt).toLocaleString()}</span>
                              </div>
                              <p className="text-slate-600 leading-normal">{log.details}</p>
                            </div>
                          ))
                      ) : (
                        <p className="text-[10px] font-mono text-slate-400 italic">No recent system activity logged for this contributor.</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => setSelectedUserForDetail(null)}
                      className="w-full py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition cursor-pointer text-center"
                    >
                      Close Profile
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: COMMENTS MODERATION */}
        {activeTab === 'comments' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 font-sans">
              Reviews & Comments Moderation Queue ({allComments.length})
            </h3>

            <div className="space-y-4">
              {allComments.length > 0 ? (
                allComments.map((comment) => (
                  <div
                    key={comment.id}
                    className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                        <span className="font-bold text-slate-700">{comment.authorName}</span>
                        <span>•</span>
                        <span>{comment.authorEmail}</span>
                        <span>•</span>
                        <span>Post ID: {comment.postId}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{comment.content}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleModerateComment(comment.id, comment.status)}
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-semibold transition cursor-pointer ${
                          comment.status === 'hidden'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {comment.status === 'hidden' ? 'Show Comment' : 'Hide Comment'}
                      </button>
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="p-1.5 hover:bg-rose-50 rounded text-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-slate-400 text-xs py-6 font-mono">
                  No comments or reviews logged in database.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SYSTEM ACTIVITY LOGS MONITOR (Super Admin Only) */}
        {activeTab === 'logs' && isSuperAdmin && (
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-50 pb-3 font-sans flex items-center gap-2">
              <Clipboard className="w-5 h-5 text-blue-600" /> Platform System Activity Logs
            </h3>

            <div className="max-h-[500px] overflow-y-auto space-y-2.5 pr-2">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold bg-slate-900 text-blue-400 px-1.5 py-0.5 rounded uppercase">
                        {log.action}
                      </span>
                      <span className="text-slate-400 font-mono text-[10px]">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700">{log.details}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono text-slate-400 block">Operator: {log.userName}</span>
                    <span className="text-[10px] font-mono text-slate-400 block">{log.userEmail}</span>
                  </div>
                </div>
              ))}
              {activityLogs.length === 0 && (
                <p className="text-center text-slate-400 text-xs py-6 font-mono">No actions logged in database.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: ANALYTICS DASHBOARD */}
        {activeTab === 'analytics' && (
          <div className="space-y-8">
            {/* Visual Grid widgets */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm text-center">
                <span className="text-slate-400 text-[10px] font-mono uppercase font-bold">Approved News</span>
                <p className="text-3xl font-black text-slate-900 mt-1 font-sans">{approvedCount}</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm text-center">
                <span className="text-slate-400 text-[10px] font-mono uppercase font-bold">Pending Reviews</span>
                <p className="text-3xl font-black text-amber-600 mt-1 font-sans">{pendingCount}</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm text-center">
                <span className="text-slate-400 text-[10px] font-mono uppercase font-bold">Total Pageviews</span>
                <p className="text-3xl font-black text-blue-600 mt-1 font-sans">{totalViews}</p>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm text-center">
                <span className="text-slate-400 text-[10px] font-mono uppercase font-bold">Total Registered</span>
                <p className="text-3xl font-black text-slate-900 mt-1 font-sans">{allUsers.length || '3'}</p>
              </div>
            </div>

            {/* Geographical Distribution representation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
                <h4 className="font-extrabold text-slate-900 text-sm mb-4 font-sans border-b border-slate-50 pb-2">
                  District Activity Distribution
                </h4>
                <div className="space-y-3">
                  {Object.keys(DISTRICTS).map((division) => {
                    const divisionDistricts = DISTRICTS[division as keyof typeof DISTRICTS];
                    const divisionPosts = newsPosts.filter((p) => divisionDistricts.includes(p.district));
                    const percentage = newsPosts.length ? Math.round((divisionPosts.length / newsPosts.length) * 100) : 0;

                    return (
                      <div key={division} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-700">{division}</span>
                          <span className="text-slate-900 font-mono">{divisionPosts.length} posts ({percentage}%)</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Developer Dedication Section */}
              <div className="bg-gradient-to-br from-blue-950 to-slate-950 text-white rounded-3xl p-6 border border-blue-800/20 flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 bg-blue-900 text-blue-400 font-mono text-[10px] font-semibold px-2.5 py-1 rounded-full mb-3">
                    <ShieldAlert className="w-3 h-3" /> Core System Authority
                  </div>
                  <h4 className="font-extrabold text-lg tracking-tight font-sans">
                    GB NEWS Systems Core
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2">
                    Our servers are connected to a secure, cloud-provisioned Firestore instance monitoring news posts, public comments, district bulletins, and admin action logs.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-800/80 mt-4 flex justify-between items-center text-[10px] font-mono text-slate-500">
                  <span>Architecture Version: 1.0.4</span>
                  <span className="text-blue-400 font-bold">Online</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
