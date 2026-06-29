import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, doc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import { NewsPost, Comment, UserProfile, DISTRICTS, CATEGORIES } from '../types';
import { Search, MapPin, Calendar, Eye, MessageSquare, ArrowLeft, Send, CheckCircle2, AlertTriangle, ChevronRight, Share2, Star, Newspaper, CheckCircle, PlayCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from './LanguageContext';

interface NewsFeedProps {
  currentUser: UserProfile | null;
  newsPosts: NewsPost[];
  onRefreshPosts: () => void;
  onOpenAuth: () => void;
  onOpenSubmitNews: () => void;
}

export default function NewsFeed({
  currentUser,
  newsPosts,
  onRefreshPosts,
  onOpenAuth,
  onOpenSubmitNews,
}: NewsFeedProps) {
  const { language, t } = useLanguage();
  const [selectedPost, setSelectedPost] = useState<NewsPost | null>(null);

  // Dynamic Translation States for newly published/user generated posts
  const [translatedTitles, setTranslatedTitles] = useState<Record<string, string>>({});
  const [translatedContents, setTranslatedContents] = useState<Record<string, string>>({});
  const [loadingTranslations, setLoadingTranslations] = useState<Record<string, boolean>>({});

  const getTranslatedText = async (postId: string, text: string, type: 'title' | 'content', targetLang: 'en' | 'ur') => {
    const cacheKey = `${postId}_${targetLang}`;
    if (type === 'title' && translatedTitles[cacheKey]) {
      return;
    }
    if (type === 'content' && translatedContents[cacheKey]) {
      return;
    }

    const loadKey = `${postId}_${type}_${targetLang}`;
    if (loadingTranslations[loadKey]) return;

    setLoadingTranslations(prev => ({ ...prev, [loadKey]: true }));

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, targetLang }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.translatedText) {
          if (type === 'title') {
            setTranslatedTitles(prev => ({ ...prev, [cacheKey]: data.translatedText }));
          } else {
            setTranslatedContents(prev => ({ ...prev, [cacheKey]: data.translatedText }));
          }
        }
      }
    } catch (err) {
      console.error('Translation error:', err);
    } finally {
      setLoadingTranslations(prev => ({ ...prev, [loadKey]: false }));
    }
  };

  // Auto-translate visible posts when newsPosts or language changes
  useEffect(() => {
    if (newsPosts.length === 0) return;
    newsPosts.forEach((post) => {
      if (language === 'ur') {
        getTranslatedText(post.id, post.title, 'title', 'ur');
        getTranslatedText(post.id, post.content, 'content', 'ur');
      } else {
        getTranslatedText(post.id, post.title, 'title', 'en');
        getTranslatedText(post.id, post.content, 'content', 'en');
      }
    });
  }, [newsPosts, language]);

  // Auto-translate active selectedPost
  useEffect(() => {
    if (!selectedPost) return;
    if (language === 'ur') {
      getTranslatedText(selectedPost.id, selectedPost.title, 'title', 'ur');
      getTranslatedText(selectedPost.id, selectedPost.content, 'content', 'ur');
    } else {
      getTranslatedText(selectedPost.id, selectedPost.title, 'title', 'en');
      getTranslatedText(selectedPost.id, selectedPost.content, 'content', 'en');
    }
  }, [selectedPost, language]);

  const [comments, setComments] = useState<Comment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDivision, setSelectedDivision] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');

  // Load comments for selected post
  useEffect(() => {
    if (!selectedPost) return;

    const fetchComments = async () => {
      try {
        const commentsQuery = query(
          collection(db, 'comments'),
          where('postId', '==', selectedPost.id)
        );
        const snapshot = await getDocs(commentsQuery);
        const commentsList = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Comment[];
        
        // Sort comments by date descending
        commentsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setComments(commentsList);
      } catch (error) {
        console.error('Error fetching comments:', error);
      }
    };

    fetchComments();
  }, [selectedPost]);

  // Check for post ID in query parameters on mount or when posts load to auto-select
  useEffect(() => {
    if (newsPosts.length === 0 || selectedPost) return;
    const params = new URLSearchParams(window.location.search);
    const postId = params.get('post');
    if (postId) {
      const foundPost = newsPosts.find((p) => p.id === postId);
      if (foundPost) {
        setSelectedPost(foundPost);
      }
    }
  }, [newsPosts]);

  // Handle detailed view and increment views in firestore
  const handleViewPost = async (post: NewsPost) => {
    setSelectedPost(post);
    // Update URL query parameters so deep link represents the article
    const newUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}?post=${post.id}`;
    window.history.pushState({ path: newUrl }, '', newUrl);

    try {
      const postRef = doc(db, 'news_posts', post.id);
      await updateDoc(postRef, {
        views: increment(1),
      });
      onRefreshPosts(); // Refresh parent posts
    } catch (error) {
      console.error('Error incrementing post views:', error);
    }
  };

  // Handle Web Share API or Clipboard Copy Fallback
  const handleSharePost = async (post: NewsPost) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?post=${post.id}`;
    const shareData = {
      title: `GB NEWS: ${post.title}`,
      text: `${post.title} - Read details on Gilgit-Baltistan News.`,
      url: shareUrl,
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Error sharing using Web Share API:', err);
        } else {
          return; // Cancelled
        }
      }
    }

    // Fallback: Clipboard copy
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareFeedback(`Link copied to clipboard for: "${post.title.substring(0, 25)}..."`);
      setTimeout(() => setShareFeedback(null), 3500);
    } catch (clipboardErr) {
      console.error('Failed to copy to clipboard:', clipboardErr);
      alert(`Share link: ${shareUrl}`);
    }
  };

  // Toggle user reaction on a news post
  const handleReactToPost = async (post: NewsPost, reactionType: string) => {
    if (!currentUser || currentUser.role === 'guest') {
      onOpenAuth();
      return;
    }
    if (currentUser.isSuspended) {
      alert('Your account is suspended and cannot react to posts.');
      return;
    }

    try {
      const postRef = doc(db, 'news_posts', post.id);
      const currentReactions = post.reactions ? { ...post.reactions } : {};
      
      const reactionTypes = ['like', 'love', 'support', 'insight', 'sad'];
      reactionTypes.forEach((t) => {
        if (!currentReactions[t]) {
          currentReactions[t] = [];
        }
      });

      const userId = currentUser.id;
      const alreadyHasThisReaction = currentReactions[reactionType]?.includes(userId);

      // Clean all other reactions from this user to maintain single reaction constraint
      reactionTypes.forEach((t) => {
        currentReactions[t] = (currentReactions[t] || []).filter((id) => id !== userId);
      });

      // Add if new
      if (!alreadyHasThisReaction) {
        currentReactions[reactionType].push(userId);
      }

      // Update local state if we are inside detailed view
      if (selectedPost && selectedPost.id === post.id) {
        setSelectedPost({
          ...selectedPost,
          reactions: currentReactions,
        });
      }

      await updateDoc(postRef, {
        reactions: currentReactions,
      });

      onRefreshPosts();
    } catch (error) {
      console.error('Error toggling reaction:', error);
    }
  };

  // Add Comment/Review
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.role === 'guest') {
      onOpenAuth();
      return;
    }
    if (currentUser.isSuspended) {
      alert('Your account is currently suspended and cannot submit comments.');
      return;
    }
    if (!newCommentText.trim() || !selectedPost) return;

    setIsSubmittingComment(true);
    try {
      const commentData = {
        postId: selectedPost.id,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        content: newCommentText.trim(),
        createdAt: new Date().toISOString(),
        status: 'approved', // Default is approved, can be moderated later
      };

      const docRef = await addDoc(collection(db, 'comments'), commentData);
      
      const newComment: Comment = {
        id: docRef.id,
        ...commentData,
      } as Comment;

      setComments((prev) => [newComment, ...prev]);
      setNewCommentText('');
    } catch (error) {
      console.error('Error saving comment:', error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Filter Logic
  const filteredPosts = newsPosts.filter((post) => {
    // Only show approved articles in public feed
    if (post.status !== 'approved') return false;

    // Search query match
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesTitle = post.title.toLowerCase().includes(q);
      const matchesContent = post.content.toLowerCase().includes(q);
      const matchesAuthor = post.authorName.toLowerCase().includes(q);
      if (!matchesTitle && !matchesContent && !matchesAuthor) return false;
    }

    // Category match
    if (selectedCategory && post.category !== selectedCategory) return false;

    // Division & District match
    if (selectedDistrict) {
      if (post.district !== selectedDistrict) return false;
    } else if (selectedDivision) {
      const districtsInDivision = DISTRICTS[selectedDivision as keyof typeof DISTRICTS] || [];
      if (!districtsInDivision.includes(post.district)) return false;
    }

    return true;
  });

  // Sort logic
  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (sortBy === 'popular') {
      return b.views - a.views;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div id="news-feed-container" className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <AnimatePresence mode="wait">
        {!selectedPost ? (
          // NEWS FEED OVERVIEW LIST
          <motion.div
            key="feed-list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* LEFT PANEL: Filters, Divisions & Districts Selector */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* Submission banner callout for contributors */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl p-5 text-white shadow-md">
                <h4 className="font-extrabold text-base flex items-center gap-1.5 font-sans">
                  <CheckCircle2 className="w-5 h-5 text-blue-100" /> {t('share_local_stories')}
                </h4>
                <p className="text-xs text-blue-50 mt-1 leading-relaxed">
                  {t('share_banner_desc')}
                </p>
                <button
                  onClick={currentUser && currentUser.role !== 'guest' ? onOpenSubmitNews : onOpenAuth}
                  className="mt-4 w-full bg-slate-900 text-white font-semibold text-xs py-2.5 rounded-xl hover:bg-slate-800 transition shadow-sm cursor-pointer"
                >
                  {currentUser && currentUser.role !== 'guest' ? t('submit_news_report') : t('login_register')}
                </button>
              </div>

              {/* Division / District Filter Panel */}
              <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 font-sans border-b border-slate-100 pb-2.5">
                  <MapPin className="w-4 h-4 text-blue-600" /> {t('browse_by_districts')}
                </h3>
                
                <div className="space-y-4">
                  {Object.entries(DISTRICTS).map(([division, districts]) => (
                    <div key={division} className="space-y-1.5">
                      <button
                        onClick={() => {
                          setSelectedDivision(selectedDivision === division ? null : division);
                          setSelectedDistrict(null);
                        }}
                        className={`w-full text-left font-bold text-xs flex items-center justify-between p-1 rounded hover:text-blue-600 transition ${
                          selectedDivision === division ? 'text-blue-600' : 'text-slate-700'
                        }`}
                      >
                        <span className="font-sans">{division}</span>
                        <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-mono font-normal">
                          {districts.length}
                        </span>
                      </button>

                      {/* Districts in division */}
                      {selectedDivision === division && (
                        <div className="pl-3 py-1 space-y-1 border-l border-slate-100 ml-1.5">
                          {districts.map((district) => (
                            <button
                              key={district}
                              onClick={() => setSelectedDistrict(selectedDistrict === district ? null : district)}
                              className={`w-full text-left text-xs py-1 px-2 rounded font-sans transition flex items-center justify-between ${
                                selectedDistrict === district
                                  ? 'bg-blue-50 text-blue-700 font-semibold'
                                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-950'
                              }`}
                            >
                              <span>{district}</span>
                              <ChevronRight className="w-3 h-3 opacity-60" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {(selectedDivision || selectedDistrict) && (
                  <button
                    onClick={() => {
                      setSelectedDivision(null);
                      setSelectedDistrict(null);
                    }}
                    className="w-full text-center text-xs text-rose-500 hover:underline font-mono"
                  >
                    Clear Location Filters
                  </button>
                )}
              </div>

              {/* Categories Selector Panel */}
              <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3">
                <h3 className="font-bold text-slate-900 text-sm font-sans border-b border-slate-100 pb-2">
                  {t('all_categories')}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedCategory(null)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition ${
                      !selectedCategory
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t('all_categories')}
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition ${
                        selectedCategory === cat
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {t(cat.toLowerCase())}
                    </button>
                  ))}
                </div>
              </div>

            </div>

            {/* RIGHT PANEL: Main News Feed Grid & Search */}
            <div className="lg:col-span-9 space-y-6">
              
              {/* Feed Header with Search & Sort controls */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={t('search_placeholder')}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-10 pr-4 py-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-xs font-mono text-slate-400">{language === 'en' ? 'Sort by:' : 'ترتیب دیں:'}</label>
                  <select
                    className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none font-sans"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'latest' | 'popular')}
                  >
                    <option value="latest">{language === 'en' ? 'Latest News' : 'تازہ ترین خبریں'}</option>
                    <option value="popular">{language === 'en' ? 'Most Viewed' : 'سب سے زیادہ دیکھی گئی'}</option>
                  </select>
                </div>
              </div>

              {/* News Grid */}
              {sortedPosts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {sortedPosts.map((post) => (
                    <motion.article
                      key={post.id}
                      className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-md transition flex flex-col cursor-pointer"
                      whileHover={{ y: -3 }}
                      onClick={() => handleViewPost(post)}
                    >
                      {/* Media header (Prioritizes Video) */}
                      <div className="h-48 w-full bg-slate-100 relative overflow-hidden">
                        {post.videoUrl ? (
                          <div 
                            className="w-full h-full bg-black relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <video
                              src={post.videoUrl}
                              controls
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : post.image ? (
                          <img
                            src={post.image}
                            alt={post.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-400">
                            <Newspaper className="w-12 h-12 stroke-1" />
                          </div>
                        )}
                        <span className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-mono font-bold px-2 py-1 rounded-lg">
                          {post.category}
                        </span>
                        <span className="absolute bottom-3 left-3 bg-blue-600/90 backdrop-blur-md text-white text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {post.district}
                        </span>
                        {post.videoUrl && (
                          <span className="absolute top-3 right-3 bg-rose-600/95 backdrop-blur-md text-white text-[10px] font-mono font-bold px-2 py-1 rounded-lg flex items-center gap-1 shadow-sm">
                            📹 Video
                          </span>
                        )}
                      </div>

                      {/* Post Details */}
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                            <span>By {post.authorName}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(post.createdAt).toLocaleDateString()}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-base font-extrabold text-slate-900 leading-snug hover:text-blue-600 transition">
                            {translatedTitles[`${post.id}_${language}`] || post.title}
                          </h3>

                          <p className="mt-2 text-xs text-slate-500 line-clamp-3 leading-relaxed">
                            {translatedContents[`${post.id}_${language}`] || post.content}
                          </p>
                        </div>

                        {/* Quick Reactions Bar */}
                        <div className="mt-4 flex items-center gap-1.5 flex-wrap">
                          {[
                            { type: 'like', emoji: '👍', label: 'Like' },
                            { type: 'love', emoji: '❤️', label: 'Love' },
                            { type: 'support', emoji: '👏', label: 'Support' },
                            { type: 'insight', emoji: '💡', label: 'Smart' },
                            { type: 'sad', emoji: '😢', label: 'Sad' },
                          ].map((react) => {
                            const count = post.reactions?.[react.type]?.length || 0;
                            const hasReacted = currentUser && post.reactions?.[react.type]?.includes(currentUser.id);
                            return (
                              <button
                                key={react.type}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReactToPost(post, react.type);
                                }}
                                className={`px-2 py-1 rounded-lg border text-[10px] flex items-center gap-1 transition-all cursor-pointer ${
                                  hasReacted
                                    ? 'bg-blue-50 border-blue-200 text-blue-700 font-bold scale-105'
                                    : 'bg-slate-50/55 border-slate-100 text-slate-500 hover:bg-slate-100 hover:border-slate-200'
                                }`}
                                title={react.label}
                              >
                                <span>{react.emoji}</span>
                                {count > 0 && <span className="font-mono font-bold text-slate-600">{count}</span>}
                              </button>
                            );
                          })}
                        </div>

                        {/* Footer Counters */}
                        <div className="mt-5 pt-3 border-t border-slate-50 flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span className="flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5 text-slate-400" /> {post.views} {t('views')}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSharePost(post);
                            }}
                            className="flex items-center gap-1 hover:text-blue-600 transition cursor-pointer font-bold"
                            title={t('share_article')}
                          >
                            <Share2 className="w-3.5 h-3.5" /> {t('share')}
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-4">
                  <div className="p-4 bg-slate-50 rounded-full w-fit mx-auto text-slate-400">
                    <Search className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{language === 'en' ? 'No news articles found' : 'کوئی خبر نہیں ملی'}</h3>
                  <p className="text-slate-500 text-xs max-w-sm mx-auto">
                    {language === 'en' 
                      ? `We couldn't find any approved news matches for "${searchQuery || 'your criteria'}" in the selected district or category. Let's try resetting the search filter.`
                      : `ہمیں منتخب کردہ ضلع یا کیٹیگری میں تلاش کے معیار کے مطابق کوئی خبر نہیں ملی۔ براہ کرم فلٹرز صاف کر کے دیکھیں۔`
                    }
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedDivision(null);
                      setSelectedDistrict(null);
                      setSelectedCategory(null);
                    }}
                    className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                  >
                    {language === 'en' ? 'Reset Search Filters' : 'فلٹرز صاف کریں'}
                  </button>
                </div>
              )}

            </div>
          </motion.div>
        ) : (
          // NEWS ARTICLE DETAIL VIEW
          <motion.div
            key="feed-detail"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="max-w-4xl mx-auto space-y-8"
          >
            {/* Top Navigation Row */}
            <div className="flex items-center justify-between gap-4">
              <button
                onClick={() => {
                  setSelectedPost(null);
                  const cleanUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}`;
                  window.history.pushState({ path: cleanUrl }, '', cleanUrl);
                }}
                className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-blue-600 transition cursor-pointer bg-white py-2.5 px-4 rounded-xl border border-slate-100 shadow-sm"
              >
                <ArrowLeft className="w-4 h-4" /> {language === 'en' ? 'Back to News Feed' : 'خبروں کی فیڈ پر واپس جائیں'}
              </button>

              <button
                onClick={() => handleSharePost(selectedPost)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 transition cursor-pointer bg-white py-2.5 px-4 rounded-xl border border-slate-100 shadow-sm"
                title={t('share_article')}
              >
                <Share2 className="w-4 h-4 text-blue-500" /> {language === 'en' ? 'Share Article' : 'مضمون شیئر کریں'}
              </button>
            </div>

            {/* Main Article Body Card */}
            <article className="bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm">
              <div className="h-64 sm:h-96 bg-slate-100 relative">
                {selectedPost.videoUrl ? (
                  <video
                    src={selectedPost.videoUrl}
                    controls
                    className="w-full h-full object-cover bg-black"
                  />
                ) : selectedPost.image ? (
                  <img
                    src={selectedPost.image}
                    alt={selectedPost.title}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 flex items-center justify-center text-slate-400">
                    <Newspaper className="w-20 h-20 stroke-1" />
                  </div>
                )}
                
                {/* Overlay only for non-video covers */}
                {!selectedPost.videoUrl && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                    <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-blue-600/95 backdrop-blur-md text-white text-xs font-mono font-bold px-2.5 py-1 rounded-lg">
                          {selectedPost.category}
                        </span>
                        <span className="bg-slate-900/90 backdrop-blur-md text-white text-xs font-mono font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {selectedPost.district}
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
                        {translatedTitles[`${selectedPost.id}_${language}`] || selectedPost.title}
                      </h2>
                    </div>
                  </>
                )}
              </div>

              {/* Static Metadata for Video coverage */}
              {selectedPost.videoUrl && (
                <div className="px-6 sm:px-8 pt-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="bg-blue-600 text-white text-xs font-mono font-bold px-2.5 py-1 rounded-lg">
                      {selectedPost.category}
                    </span>
                    <span className="bg-slate-900 text-white text-xs font-mono font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {selectedPost.district}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
                    {translatedTitles[`${selectedPost.id}_${language}`] || selectedPost.title}
                  </h2>
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-6">
                {/* Meta details */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold font-sans text-sm border border-blue-200">
                      {selectedPost.authorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{language === 'en' ? 'By' : 'بذریعہ'} {selectedPost.authorName}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{selectedPost.authorEmail}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {new Date(selectedPost.createdAt).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-4 h-4 text-slate-400" />
                      {selectedPost.views} {t('views')}
                    </span>
                  </div>
                </div>

                {/* Content Paragraphs */}
                <div className="text-slate-700 text-sm sm:text-base leading-relaxed font-sans whitespace-pre-wrap">
                  {translatedContents[`${selectedPost.id}_${language}`] || selectedPost.content}
                </div>

                {/* Detailed reactions bar inside full view */}
                <div className="pt-6 border-t border-slate-100 space-y-3">
                  <p className="text-xs font-bold text-slate-500 font-sans uppercase tracking-wider">
                    {language === 'en' ? 'How do you react to this report?' : 'آپ کا اس رپورٹ پر کیا ردعمل ہے؟'}
                  </p>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {[
                      { type: 'like', emoji: '👍', label: language === 'en' ? 'Like' : 'پسند' },
                      { type: 'love', emoji: '❤️', label: language === 'en' ? 'Love' : 'محبت' },
                      { type: 'support', emoji: '👏', label: language === 'en' ? 'Support' : 'تعاون' },
                      { type: 'insight', emoji: '💡', label: language === 'en' ? 'Insightful' : 'معلوماتی' },
                      { type: 'sad', emoji: '😢', label: language === 'en' ? 'Concerned' : 'افسوس' },
                    ].map((react) => {
                      const count = selectedPost.reactions?.[react.type]?.length || 0;
                      const hasReacted = currentUser && selectedPost.reactions?.[react.type]?.includes(currentUser.id);
                      return (
                        <button
                          key={react.type}
                          onClick={() => handleReactToPost(selectedPost, react.type)}
                          className={`px-4 py-2.5 rounded-2xl border text-xs flex items-center gap-2.5 transition-all shadow-sm hover:shadow cursor-pointer ${
                            hasReacted
                              ? 'bg-blue-50 border-blue-200 text-blue-700 font-bold scale-105'
                              : 'bg-white border-slate-100 text-slate-600 hover:bg-slate-50 hover:border-slate-200'
                          }`}
                        >
                          <span className="text-lg">{react.emoji}</span>
                          <span className="font-semibold">{react.label}</span>
                          {count > 0 && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                              hasReacted ? 'bg-blue-200 text-blue-800' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>

            {/* Comments & Community Reviews Section */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 font-sans pb-3 border-b border-slate-100">
                <MessageSquare className="w-5 h-5 text-blue-600" /> {language === 'en' ? 'Reviews & Comments' : 'تبصرے اور جائزے'}
              </h3>

              {/* Add Comment Form */}
              {currentUser && currentUser.role !== 'guest' ? (
                <form onSubmit={handleAddComment} className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold font-sans shrink-0">
                      {currentUser.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 space-y-2">
                      <textarea
                        rows={3}
                        placeholder={language === 'en' ? 'Write an authentic review, comment, or ask questions about this report...' : 'اس رپورٹ کے بارے میں تبصرہ یا کوئی سوال لکھیں...'}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition resize-none font-sans"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        required
                        disabled={isSubmittingComment}
                      />
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {language === 'en' ? 'Posting as' : 'تبصرہ بطور'} <b className="text-slate-600">{currentUser.name}</b>
                        </span>
                        <button
                          type="submit"
                          className="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-500 transition cursor-pointer flex items-center gap-1.5 shadow-sm shadow-blue-500/10"
                          disabled={isSubmittingComment}
                        >
                          <Send className="w-3.5 h-3.5" /> {language === 'en' ? 'Submit Review' : 'تبصرہ بھیجیں'}
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-slate-50 p-4 rounded-2xl text-center space-y-2 border border-slate-100">
                  <p className="text-xs text-slate-500 font-sans">
                    {language === 'en' ? 'You must be logged in to participate in reviews, ask questions, or comment.' : 'تبصرہ کرنے یا سوال پوچھنے کے لیے آپ کا لاگ ان ہونا ضروری ہے۔'}
                  </p>
                  <button
                    onClick={onOpenAuth}
                    className="px-4 py-1.5 bg-slate-950 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                  >
                    {language === 'en' ? 'Login to Participate' : 'لاگ ان کریں'}
                  </button>
                </div>
              )}

              {/* Comments List */}
              <div className="space-y-4">
                {comments.length > 0 ? (
                  comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex gap-3 p-4 bg-slate-50/50 rounded-2xl border border-slate-50"
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold font-sans shrink-0">
                        {comment.authorName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 font-sans">{comment.authorName}</span>
                          <span className="text-[9px] font-mono text-slate-400">
                            {new Date(comment.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed font-sans">{comment.content}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-center text-slate-400 text-xs py-4 font-mono">
                    {language === 'en' ? 'No comments or reviews yet. Be the first to start the discussion!' : 'ابھی تک کوئی تبصرہ نہیں ہے۔ بحث شروع کرنے والے پہلے فرد بنیں!'}
                  </p>
                )}
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Toast Feedback Overlay */}
      {shareFeedback && (
        <div id="share-feedback-toast" className="fixed bottom-6 right-6 bg-slate-950 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-800 flex items-center gap-2.5 text-xs font-sans z-50">
          <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-semibold">{shareFeedback}</span>
        </div>
      )}
    </div>
  );
}
