import { UserProfile } from '../types';
import { Newspaper, User, Settings, LogOut, ShieldAlert, FileText, Globe } from 'lucide-react';
import { useLanguage } from './LanguageContext';

interface NavbarProps {
  currentUser: UserProfile | null;
  activeTab: 'feed' | 'developer' | 'admin';
  onChangeTab: (tab: 'feed' | 'developer' | 'admin') => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export default function Navbar({
  currentUser,
  activeTab,
  onChangeTab,
  onOpenAuth,
  onOpenProfile,
  onLogout,
}: NavbarProps) {
  const { language, toggleLanguage, t } = useLanguage();

  return (
    <header id="main-header" className="sticky top-0 z-30 w-full bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand/Logo */}
        <div 
          className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer select-none shrink-0"
          onClick={() => onChangeTab('feed')}
        >
          <div className="p-1.5 sm:p-2 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/10 shrink-0">
            <Newspaper className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm sm:text-lg font-black tracking-wider text-white font-sans flex items-center gap-1 sm:gap-1.5 leading-none">
              {t('gb_news')}
              <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded text-[8px] font-mono tracking-normal bg-blue-950 text-blue-400 border border-blue-500/20">{t('live')}</span>
            </h1>
            <p className="hidden sm:block text-[9px] text-slate-400 font-mono mt-0.5">{t('voice_gb')}</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => onChangeTab('feed')}
            className={`px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-1 sm:gap-1.5 ${
              activeTab === 'feed'
                ? 'bg-slate-800 text-blue-400'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span className="hidden md:inline">{t('feed')}</span>
          </button>

          <button
            onClick={() => onChangeTab('developer')}
            className={`px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-1 sm:gap-1.5 ${
              activeTab === 'developer'
                ? 'bg-slate-800 text-blue-400'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span className="hidden md:inline">{t('developer_info')}</span>
          </button>

          {/* Secure Admin Portal Tab (Only visible to Admin or Super Admin) */}
          {currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
            <button
              onClick={() => onChangeTab('admin')}
              className={`px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-1 sm:gap-1.5 ${
                activeTab === 'admin'
                  ? 'bg-blue-950 text-blue-400 border border-blue-500/20'
                  : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4 text-blue-500" />
              <span className="hidden md:inline">{t('admin_portal')}</span>
            </button>
          )}
        </nav>

        {/* User Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Language Switcher Icon */}
          <button
            onClick={toggleLanguage}
            className="p-1 sm:p-1.5 hover:bg-slate-800 rounded-xl text-slate-300 hover:text-blue-400 border border-slate-800 transition cursor-pointer flex items-center gap-1 sm:gap-1.5 text-xs font-bold bg-slate-950/40 shrink-0"
            title={language === 'en' ? 'اردو زبان میں تبدیل کریں' : 'Switch to English'}
          >
            <Globe className="w-3.5 h-3.5 text-blue-400" />
            <span className="font-sans text-[10px]">{language === 'en' ? 'اردو' : 'EN'}</span>
          </button>

          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-3 bg-slate-950 p-1 sm:pr-3 rounded-full border border-slate-800 shrink-0">
              {/* User Avatar Badge */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-bold text-[10px] sm:text-xs text-white shrink-0">
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  currentUser.name.slice(0, 2).toUpperCase()
                )}
              </div>
              
              {/* User Info (Hidden on very small screens) */}
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-bold text-white truncate max-w-[120px]">{currentUser.name}</span>
                <span className={`text-[9px] font-mono font-bold px-1 py-0.2 rounded w-fit capitalize mt-0.5 ${
                  currentUser.role === 'super_admin'
                    ? 'bg-rose-950/60 text-rose-400 border border-rose-800/30'
                    : currentUser.role === 'admin'
                    ? 'bg-amber-950/60 text-amber-400 border border-amber-800/30'
                    : currentUser.role === 'guest'
                    ? 'bg-blue-950/60 text-blue-400 border border-blue-800/30'
                    : 'bg-slate-800 text-slate-400'
                }`}>
                  {currentUser.role === 'super_admin' 
                    ? t('super_admin') 
                    : currentUser.role === 'admin' 
                    ? t('regular_admin') 
                    : currentUser.role === 'guest'
                    ? t('guest')
                    : t('contributor')}
                </span>
              </div>

              {/* If guest, show a button to Log In / Register to contribute */}
              {currentUser.role === 'guest' && (
                <button
                  onClick={onOpenAuth}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white transition rounded-full text-[10px] font-bold border border-blue-500/30 cursor-pointer mr-0.5"
                >
                  <User className="w-3 h-3" />
                  <span>{t('login_register')}</span>
                </button>
              )}

              {/* Settings button */}
              <button
                onClick={() => {
                  if (currentUser.role === 'guest') {
                    onOpenAuth();
                  } else {
                    onOpenProfile();
                  }
                }}
                className="p-1 sm:p-1.5 hover:bg-slate-800 rounded-full text-slate-400 hover:text-blue-400 transition cursor-pointer shrink-0"
                title={t('profile_settings')}
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 h-4" />
              </button>

              {/* Logout button */}
              <button
                onClick={onLogout}
                className="p-1 sm:p-1.5 hover:bg-slate-800 rounded-full text-slate-400 hover:text-rose-400 transition cursor-pointer shrink-0"
                title={t('logout')}
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-500 text-white rounded-full hover:shadow-lg hover:shadow-blue-500/10 hover:scale-105 active:scale-95 transition cursor-pointer flex items-center gap-1.5 sm:gap-2 shrink-0"
            >
              <User className="w-4 h-4" />
              <span>{t('login_register')}</span>
            </button>
          )}
        </div>

      </div>
    </header>
  );
}
