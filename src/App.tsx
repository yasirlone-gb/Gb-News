import { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc, setDoc, query, where } from 'firebase/firestore';
import { db, auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { seedDatabaseIfEmpty } from './dbSeed';
import { NewsPost, UserProfile } from './types';

// Import Custom Components
import Splash from './components/Splash';
import Navbar from './components/Navbar';
import NewsFeed from './components/NewsFeed';
import DeveloperInfo from './components/DeveloperInfo';
import AdminPortal from './components/AdminPortal';
import Chatbot from './components/Chatbot';
import AuthModal from './components/AuthModal';
import SubmitNewsModal from './components/SubmitNewsModal';
import UserProfileSettingsModal from './components/UserProfileSettingsModal';

export default function App() {
  // Application Loading states
  const [showSplash, setShowSplash] = useState(true);
  const [isSeeding, setIsSeeding] = useState(true);
  
  // Navigation & Content states
  const [activeTab, setActiveTab] = useState<'feed' | 'developer' | 'admin'>('feed');
  const [newsPosts, setNewsPosts] = useState<NewsPost[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  
  // Developer Profile state
  const [developerProfile, setDeveloperProfile] = useState<any>(null);

  // Load developer profile from settings collection
  useEffect(() => {
    const loadDevProfile = async () => {
      try {
        const docRef = doc(db, 'settings', 'developer_profile');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setDeveloperProfile(docSnap.data());
        }
      } catch (err) {
        console.error('Error loading developer profile:', err);
      }
    };
    loadDevProfile();
  }, []);

  // Authentication states
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSubmitNewsModal, setShowSubmitNewsModal] = useState(false);
  const [showProfileSettingsModal, setShowProfileSettingsModal] = useState(false);

  // Handle updated user profile
  const handleUpdateCurrentUser = (updatedProfile: UserProfile) => {
    setCurrentUser(updatedProfile);
    sessionStorage.setItem('gbnews_user', JSON.stringify(updatedProfile));
  };

  // 1. Listen to Firebase Auth state changes to manage the actual production session
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          // Try to fetch the user profile from the users Firestore collection
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const profile: UserProfile = {
              ...userData,
              id: userData.id,
              name: userData.name,
              email: userData.email,
              role: userData.role,
              isSuspended: userData.isSuspended,
              createdAt: userData.createdAt,
              emailNotificationsEnabled: userData.emailNotificationsEnabled !== false,
            } as UserProfile;

            if (profile.isSuspended) {
              console.error('Account has been suspended by the administration.');
              await auth.signOut();
              setCurrentUser(null);
              sessionStorage.removeItem('gbnews_user');
            } else {
              setCurrentUser(profile);
              sessionStorage.setItem('gbnews_user', JSON.stringify(profile));
            }
          } else {
            // Document might have been registered with a custom seed ID, check by email
            const q = query(collection(db, 'users'), where('email', '==', firebaseUser.email?.toLowerCase()));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
              const userData = querySnapshot.docs[0].data();
              const profile: UserProfile = {
                ...userData,
                id: userData.id,
                name: userData.name,
                email: userData.email,
                role: userData.role,
                isSuspended: userData.isSuspended,
                createdAt: userData.createdAt,
                emailNotificationsEnabled: userData.emailNotificationsEnabled !== false,
              } as UserProfile;

              if (profile.isSuspended) {
                console.error('Account has been suspended by the administration.');
                await auth.signOut();
                setCurrentUser(null);
                sessionStorage.removeItem('gbnews_user');
              } else {
                setCurrentUser(profile);
                sessionStorage.setItem('gbnews_user', JSON.stringify(profile));
              }
            } else {
              // Create default profile for newly registered users if somehow missing in Firestore
              const userId = firebaseUser.uid;
              const newProfile: UserProfile = {
                id: userId,
                name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
                email: firebaseUser.email || '',
                role: 'user',
                isSuspended: false,
                createdAt: new Date().toISOString(),
              };
              await setDoc(doc(db, 'users', userId), newProfile);
              setCurrentUser(newProfile);
              sessionStorage.setItem('gbnews_user', JSON.stringify(newProfile));
            }
          }
        } else {
          // No active Firebase User session; check if there is a stored user session in session storage
          const storedUser = sessionStorage.getItem('gbnews_user');
          if (storedUser) {
            const parsed = JSON.parse(storedUser);
            if (parsed.role === 'guest') {
              // Enforce strict registration or login by clearing any stored guest sessions
              setCurrentUser(null);
              sessionStorage.removeItem('gbnews_user');
            } else {
              // Fallback/Firestore-only session check
              try {
                const userDoc = await getDoc(doc(db, 'users', parsed.id));
                if (userDoc.exists()) {
                  const userData = userDoc.data();
                  if (userData.isSuspended) {
                    setCurrentUser(null);
                    sessionStorage.removeItem('gbnews_user');
                  } else {
                    const profile: UserProfile = {
                      ...userData,
                      id: userData.id,
                      name: userData.name,
                      email: userData.email,
                      role: userData.role,
                      isSuspended: userData.isSuspended,
                      createdAt: userData.createdAt,
                      emailNotificationsEnabled: userData.emailNotificationsEnabled !== false,
                    } as UserProfile;
                    setCurrentUser(profile);
                    sessionStorage.setItem('gbnews_user', JSON.stringify(profile));
                  }
                } else {
                  // User doc no longer exists in Firestore
                  setCurrentUser(null);
                  sessionStorage.removeItem('gbnews_user');
                }
              } catch (e) {
                // If checking fails (e.g. offline), preserve the existing local session to prevent disruption
                console.warn('Could not verify fallback session with Firestore, preserving local session:', e);
                setCurrentUser(parsed);
              }
            }
          } else {
            setCurrentUser(null);
          }
        }
      } catch (err) {
        console.error('Error handling authentication state changed listener:', err);
      } finally {
        setAuthChecking(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // 1b. Run database initialization on startup
  useEffect(() => {
    // Clear any legacy/shared localStorage user session to prevent session leakage across tabs/browsers
    localStorage.removeItem('gbnews_user');

    const initializeDatabase = async () => {
      try {
        await seedDatabaseIfEmpty();
      } catch (e) {
        console.error('Failed to initialize database:', e);
      } finally {
        setIsSeeding(false);
      }
    };

    initializeDatabase();
  }, []);

  // 2. Fetch all news posts dynamically from Firestore
  const fetchNewsPosts = async () => {
    setNewsLoading(true);
    try {
      const postsSnapshot = await getDocs(collection(db, 'news_posts'));
      const postsList = postsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as NewsPost[];

      // Sort posts by date descending
      postsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setNewsPosts(postsList);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setNewsLoading(false);
    }
  };

  // Fetch news posts when seeding completes or on startup
  useEffect(() => {
    if (!isSeeding) {
      fetchNewsPosts();
    }
  }, [isSeeding]);

  // Handle successful login
  const handleLoginSuccess = (userProfile: UserProfile) => {
    setCurrentUser(userProfile);
    sessionStorage.setItem('gbnews_user', JSON.stringify(userProfile));
    
    // Redirect Super Admin & Admin to Admin portal directly for easier access, others to feed
    if (userProfile.role === 'admin' || userProfile.role === 'super_admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('feed');
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (e) {
      console.error('Error signing out:', e);
    }
    setCurrentUser(null);
    sessionStorage.removeItem('gbnews_user');
    localStorage.removeItem('gbnews_user');
    setActiveTab('feed');
  };

  // Render Splash Screen initially
  if (showSplash || isSeeding) {
    return <Splash onComplete={() => setShowSplash(false)} developerProfile={developerProfile} />;
  }

  // Show a clean connection/restoring loader while auth is resolving
  if (authChecking) {
    return (
      <div id="auth-checking-loader" className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-4 border-blue-600/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-[10px] text-slate-400 font-mono tracking-widest uppercase">Securing Connection...</p>
        </div>
      </div>
    );
  }

  // Auth Gate: If user is not logged in or continuing as guest, show secure Auth Gate
  if (!currentUser) {
    return (
      <div id="auth-gate-wrapper" className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Beautiful regional background graphic */}
        <div className="absolute inset-0 bg-cover bg-center opacity-30 blur-sm bg-[url('https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&q=80&w=1200')]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/90 to-slate-950" />
        <div className="relative z-10 w-full max-w-md">
          <div className="text-center mb-6">
            <h1 className="text-3xl font-extrabold text-white tracking-tight">GB NEWS</h1>
            <p className="text-[10px] text-slate-300 font-mono mt-1 uppercase tracking-widest">Gilgit-Baltistan Digital News Gateway</p>
          </div>
          <AuthModal
            onClose={() => {}}
            onLoginSuccess={handleLoginSuccess}
            isGateMode={true}
          />
        </div>
      </div>
    );
  }

  return (
    <div id="application-root" className="min-h-screen bg-slate-50 flex flex-col font-sans select-none antialiased">
      
      {/* Top Main Navigation Bar */}
      <Navbar
        currentUser={currentUser}
        activeTab={activeTab}
        onChangeTab={(tab) => setActiveTab(tab)}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenProfile={() => setShowProfileSettingsModal(true)}
        onLogout={handleLogout}
      />

      {/* Main Workspace Frame */}
      <main className="flex-grow pb-16">
        {activeTab === 'feed' && (
          <NewsFeed
            currentUser={currentUser}
            newsPosts={newsPosts}
            onRefreshPosts={fetchNewsPosts}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenSubmitNews={() => setShowSubmitNewsModal(true)}
          />
        )}

        {activeTab === 'developer' && (
          <DeveloperInfo 
            currentUser={currentUser} 
            developerProfile={developerProfile} 
            onUpdateProfile={(updated: any) => setDeveloperProfile(updated)} 
          />
        )}

        {/* Admin portal (secured with auth verification badge) */}
        {activeTab === 'admin' && (currentUser?.role === 'admin' || currentUser?.role === 'super_admin') && (
          <AdminPortal
            currentUser={currentUser}
            newsPosts={newsPosts}
            onRefreshPosts={fetchNewsPosts}
          />
        )}
      </main>

      {/* Grounded Floating AI Chatbot Widget (Always available to discuss Gilgit-Baltistan news!) */}
      <Chatbot currentNews={newsPosts} />

      {/* Authentication Modals */}
      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {/* News Submission Modals */}
      {showSubmitNewsModal && (
        <SubmitNewsModal
          currentUser={currentUser}
          onClose={() => setShowSubmitNewsModal(false)}
          onRefreshPosts={fetchNewsPosts}
        />
      )}

      {/* User Profile Settings Modal */}
      {showProfileSettingsModal && currentUser && (
        <UserProfileSettingsModal
          currentUser={currentUser}
          onClose={() => setShowProfileSettingsModal(false)}
          onUpdateUser={handleUpdateCurrentUser}
          onOpenAuth={() => {
            setShowProfileSettingsModal(false);
            setShowAuthModal(true);
          }}
          onLogout={handleLogout}
        />
      )}

    </div>
  );
}
