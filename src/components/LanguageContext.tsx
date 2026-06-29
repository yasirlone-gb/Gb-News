import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'en' | 'ur';

interface LanguageContextType {
  language: Language;
  toggleLanguage: () => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    // Navbar
    'gb_news': 'GB NEWS',
    'live': 'LIVE',
    'voice_gb': 'The Voice of Gilgit-Baltistan',
    'feed': 'News Feed',
    'developer_info': 'Developer Info',
    'admin_portal': 'Admin Portal',
    'login_register': 'Login / Register',
    'logout': 'Log Out',
    'contributor': 'Contributor',
    'regular_admin': 'Regular Admin',
    'super_admin': 'Super Admin',
    'guest': 'Guest',
    'guest_reader': 'Guest Reader',
    'continue_as_guest': 'Continue as Guest',
    'profile_settings': 'Profile & Notification Settings',
    
    // Left sidebar / submit banner
    'share_local_stories': 'Share Local Stories',
    'share_banner_desc': 'Are you in Astore, Skardu, Gilgit, or Hunza? Submit regional reports, announcements, or reviews!',
    'submit_news_report': 'Submit News Report',
    'browse_by_districts': 'Browse by Districts',
    
    // Search & Filter
    'search_placeholder': 'Search titles, report contents, authors...',
    'all_categories': 'All Categories',
    'general': 'General',
    'politics': 'Politics',
    'tourism': 'Tourism',
    'weather': 'Weather',
    'development': 'Development',
    'events': 'Events',
    
    // Post Details
    'back_to_feed': 'Back to News Feed',
    'share_article': 'Share Article',
    'reviews_comments': 'Reviews & Comments',
    'comment_placeholder': 'Write an authentic review, comment, or ask questions about this report...',
    'submit_review': 'Submit Review',
    'views': 'Views',
    'share': 'Share',
    'author': 'Author',
    'published': 'Published',
    'no_comments': 'No reviews or comments yet. Be the first to express your thoughts!',
    
    // Auth Modal
    'sign_in': 'Sign In',
    'create_account': 'Create Account',
    'email_address': 'Email Address',
    'password': 'Password',
    'full_name': 'Full Name',
    'already_have_account': 'Already have an account? Sign In',
    'dont_have_account': "Don't have an account? Create Account",
    
    // User Settings Modal
    'contributor_profile': 'Contributor Profile',
    'manage_settings_notif': 'Manage Your Settings and Notifications',
    'notification_settings': 'Notification Settings',
    'simulated_inbox': 'Simulated Inbox',
    'account_credentials': 'Account Credentials',
    'registered_email': 'Registered Email',
    'authorized_role': 'Authorized Role',
    'joined_date': 'Joined Date',
    'email_notif_pref': 'Email Notifications Preference',
    'email_notif_desc': 'Receive simulated email alerts and notifications when your submitted news articles are either approved or rejected by our media review administrators.',
    'status_enabled': 'Status: Email Notifications ENABLED',
    'status_disabled': 'Status: Email Notifications DISABLED',
    'save_changes': 'Save Changes & Preferences',
    'virtual_inbox': 'Your Virtual Inbox',
    'refresh': 'Refresh',
    'inbox_empty': 'Your inbox is empty',
    'inbox_empty_desc': 'Once administrators review your submitted articles, notification alerts will show up here as simulated emails.',
    'checking_mail': 'Checking mail servers...',
    'notif_suspended': 'Notifications Suspended:',
    'notif_suspended_desc': 'You currently have email notifications disabled in your preferences. You will not receive any further simulated email alerts when your posts are moderated.',
    
    // Submit Modal
    'submit_news_article': 'Submit News Article',
    'district_wise_journalism': 'Contribute to District-Wise Journalism',
    'article_title': 'Article Title',
    'title_placeholder': 'e.g. Historic Snowfall in Gupis-Yasin Valley Delights Locals',
    'select_district': 'Select District',
    'select_category': 'Select Category',
    'image_url': 'Cover Image URL',
    'image_url_placeholder': 'https://example.com/image.jpg',
    'news_content': 'News Article Content',
    'news_content_placeholder': 'Write details of your report here. Provide accurate names, dates, and locations...',
    'submit_disclaimer': 'By submitting this news article, you verify that this report is authentic and represents actual events. Contributors are subject to content moderation in accordance with Gilgit-Baltistan media policies.',
    'cancel': 'Cancel',
    'publish_article': 'Publish Article',
    'submitting_db': 'Submitting to database...',
    'success_submit': 'News Submitted Successfully!',
    'success_submit_desc': 'Your report has been written to the database. It is currently pending editorial moderation before public release.',
    'submit_another': 'Submit Another Article',
    
    // Developer Portal / Info
    'about_developer': 'About the Developer',
    'developer_desc': 'Learn more about the architect behind this localized real-time news system.',
    'system_architecture': 'System Architecture',
    'auth_subsystem': 'Authentication Subsystem',
    'auth_subsystem_desc': 'Secure sign-ins and identity tokens backed by Firebase Authentication.',
    'firestore_persistence': 'Firestore Cloud Database',
    'firestore_persistence_desc': 'Persistent real-time storage for news stories, reviews, logs, and simulated emails.',
    'rbac_engine': 'Role-Based Access Control',
    'rbac_engine_desc': 'Strict hierarchy authorization levels (Contributor, Admin, Super Admin) keeping the platform safe.',
    'activity_audit': 'System Activity Audit Logging',
    'activity_audit_desc': 'Automatic tracking of administrative approvals, moderation, suspensions, and platform metrics.',
    
    // Admin Portal
    'admin_title': 'GB NEWS Administration Portal',
    'logged_in_as': 'Logged in as:',
    'authorized_lvl': 'Authorized Level:',
    'pending_moderation': 'Pending Moderation',
    'all_users': 'All Users',
    'comment_moderation': 'Comment Moderation',
    'system_logs': 'System Logs',
    'platform_analytics': 'Platform Analytics',
    'edit_post_before': 'Edit News Post Before Approval',
    'save_update': 'Save & Update Post',
    'approve': 'Approve',
    'reject': 'Reject',
    'rejection_reason': 'Rejection Reason:',
    'create_admin_directly': 'Create Regular Admin Account Directly',
    'create_admin_btn': 'Create Admin Profile',
    'system_activity_logs': 'Platform System Activity Logs',
    'total_views': 'Total Pageviews',
    'total_posts': 'Total News Posts',
    'contributors_count': 'Contributors Registered',
    'posts_by_district': 'Posts By District Distribution',
    'core_authority': 'Core System Authority',
    'super_admin_rights': 'You are logged in with Super Admin Authority. You have access to user role management, full system logs, and general moderation sweeps.',
    'regular_admin_rights': 'You are logged in with Regular Admin Authority. You can review pending posts, moderate comments, and view metrics.',
    'status_online': 'Online',
    
    // Alerts
    'enter_reject_reason': 'Please enter a rejection reason (optional):',
    'no_pending_posts': 'No news articles are currently pending approval. Good job!',
    'approve_confirm': 'Are you sure you want to approve this article?',
  },
  ur: {
    // Navbar
    'gb_news': 'جی بی نیوز',
    'live': 'لائیو',
    'voice_gb': 'گلگت بلتستان کی آواز',
    'feed': 'خبریں',
    'developer_info': 'ڈیولپر کی معلومات',
    'admin_portal': 'ایڈمن پورٹل',
    'login_register': 'لاگ ان / رجسٹریشن',
    'logout': 'لاگ آؤٹ',
    'contributor': 'معاون',
    'regular_admin': 'ریگولر ایڈمن',
    'super_admin': 'سپر ایڈمن',
    'guest': 'مہمان',
    'guest_reader': 'مہمان قاری',
    'continue_as_guest': 'بطور مہمان جاری رکھیں',
    'profile_settings': 'پروفائل اور اطلاعات کی ترتیبات',
    
    // Left sidebar / submit banner
    'share_local_stories': 'مقامی کہانیاں شیئر کریں',
    'share_banner_desc': 'کیا آپ استور، سکردو، گلگت، یا ہنزہ میں ہیں؟ علاقائی رپورٹس، اعلانات، یا تبصرے جمع کروائیں!',
    'submit_news_report': 'خبر جمع کروائیں',
    'browse_by_districts': 'اضلاع کے لحاظ سے دیکھیں',
    
    // Search & Filter
    'search_placeholder': 'عنوانات، رپورٹ کے مندرجات، مصنفین تلاش کریں...',
    'all_categories': 'تمام کیٹیگریز',
    'general': 'عام خبریں',
    'politics': 'سیاست',
    'tourism': 'سیاحت',
    'weather': 'موسم',
    'development': 'ترقیاتی کام',
    'events': 'واقعات',
    
    // Post Details
    'back_to_feed': 'خبروں پر واپس جائیں',
    'share_article': 'مضمون شیئر کریں',
    'reviews_comments': 'تبصرے اور جائزے',
    'comment_placeholder': 'اس رپورٹ کے بارے میں کوئی تبصرہ، جائزہ یا سوال لکھیں...',
    'submit_review': 'تبصرہ جمع کروائیں',
    'views': 'مناظر',
    'share': 'شیئر',
    'author': 'مصنف',
    'published': 'شائع شدہ',
    'no_comments': 'ابھی تک کوئی تبصرہ یا جائزہ نہیں ہے۔ اپنے خیالات کا اظہار کرنے والے پہلے بنیں!',
    
    // Auth Modal
    'sign_in': 'سائن ان کریں',
    'create_account': 'اکاؤنٹ بنائیں',
    'email_address': 'ای میل ایڈریس',
    'password': 'پاس ورڈ',
    'full_name': 'پورا نام',
    'already_have_account': 'پہلے سے ہی ایک اکاؤنٹ ہے؟ سائن ان کریں',
    'dont_have_account': 'اکاؤنٹ نہیں ہے؟ نیا اکاؤنٹ بنائیں',
    
    // User Settings Modal
    'contributor_profile': 'معاون کا پروفائل',
    'manage_settings_notif': 'اپنی ترتیبات اور اطلاعات کا نظم کریں',
    'notification_settings': 'اطلاعات کی ترتیبات',
    'simulated_inbox': 'ورچوئل ان باکس',
    'account_credentials': 'اکاؤنٹ کی تفصیلات',
    'registered_email': 'رجسٹرڈ ای میل',
    'authorized_role': 'مجاز کردار',
    'joined_date': 'شامل ہونے کی تاریخ',
    'email_notif_pref': 'ای میل اطلاعات کی ترجیحات',
    'email_notif_desc': 'جب آپ کے جمع کردہ مضامین کو ہمارے میڈیا ریویو ایڈمنسٹریٹر منظور یا مسترد کریں تو ورچوئل ای میل الرٹس موصول کریں۔',
    'status_enabled': 'حیثیت: ای ای میل اطلاعات فعال ہیں',
    'status_disabled': 'حیثیت: ای میل اطلاعات غیر فعال ہیں',
    'save_changes': 'تبدیلیاں اور ترجیحات محفوظ کریں',
    'virtual_inbox': 'آپ کا ورچوئل ان باکس',
    'refresh': 'تازہ کریں',
    'inbox_empty': 'آپ کا ان باکس خالی ہے',
    'inbox_empty_desc': 'جیسے ہی ایڈمنسٹریٹر آپ کے جمع کردہ مضامین کا جائزہ لیں گے، یہاں اطلاعات ظاہر ہوں گی۔',
    'checking_mail': 'میل سرورز چیک ہو رہے ہیں...',
    'notif_suspended': 'اطلاعات معطل ہیں:',
    'notif_suspended_desc': 'آپ نے فی الحال ترتیبات میں ای میل اطلاعات کو غیر فعال کر دیا ہے۔ آپ کو کوئی ورچوئل ای میل موصول نہیں ہوگی۔',
    
    // Submit Modal
    'submit_news_article': 'مضمون جمع کروائیں',
    'district_wise_journalism': 'ضلعی صحافت میں اپنا حصہ ڈالیں',
    'article_title': 'مضمون کا عنوان',
    'title_placeholder': 'مثال کے طور پر: گوپس یاسین میں تاریخی برف باری سے مقامی لوگ خوش',
    'select_district': 'ضلع منتخب کریں',
    'select_category': 'کیٹیگری منتخب کریں',
    'image_url': 'کور امیج کا لنک (یو آر ایل)',
    'image_url_placeholder': 'https://example.com/image.jpg',
    'news_content': 'مضمون کی تفصیل',
    'news_content_placeholder': 'اپنی رپورٹ کی تفصیلات یہاں لکھیں۔ درست نام، تاریخیں اور مقامات فراہم کریں...',
    'submit_disclaimer': 'اس مضمون کو جمع کروا کر، آپ تصدیق کرتے ہیں کہ یہ رپورٹ حقیقی ہے اور حقیقی واقعات کی نمائندگی کرتی ہے۔ معاونین میڈیا پالیسیوں کے تحت اعتدال کے پابند ہیں۔',
    'cancel': 'منسوخ کریں',
    'publish_article': 'مضمون شائع کریں',
    'submitting_db': 'ڈیٹا بیس میں محفوظ ہو رہا ہے...',
    'success_submit': 'خبر کامیابی سے جمع ہو گئی ہے!',
    'success_submit_desc': 'آپ کی رپورٹ محفوظ ہو گئی ہے۔ پبلک ہونے سے پہلے یہ فی الحال ایڈمنسٹریٹر کی منظوری کی منتظر ہے۔',
    'submit_another': 'ایک اور مضمون جمع کروائیں',
    
    // Developer Portal / Info
    'about_developer': 'ڈیولپر کے بارے میں',
    'developer_desc': 'اس مقامی ریئل ٹائم نیوز سسٹم کے معمار کے بارے میں مزید جانیں۔',
    'system_architecture': 'سسٹم آرکیٹیکچر',
    'auth_subsystem': 'سیکیورٹی سب سسٹم',
    'auth_subsystem_desc': 'فائر بیس توثیق کے ذریعے محفوظ سائن ان اور شناختی ٹوکن۔',
    'firestore_persistence': 'فائر اسٹور کلاؤڈ ڈیٹا بیس',
    'firestore_persistence_desc': 'خبروں، تبصروں، لاگز اور ورچوئل ای میلز کے لیے کلاؤڈ اسٹوریج۔',
    'rbac_engine': 'کردار پر مبنی رسائی کنٹرول (RBAC)',
    'rbac_engine_desc': 'پلیٹ فارم کو محفوظ رکھنے کے لیے سخت درجہ بندی کے اجازت نامے (معاون، ایڈمن، سپر ایڈمن)۔',
    'activity_audit': 'سسٹم سرگرمی آڈٹ لاگنگ',
    'activity_audit_desc': 'ایڈمنسٹریٹو منظوریوں، معطلیوں اور پلیٹ فارم کے تجزیات کی خودکار ٹریکنگ۔',
    
    // Admin Portal
    'admin_title': 'جی بی نیوز ایڈمنسٹریشن پورٹل',
    'logged_in_as': 'لاگ ان بحیثیت:',
    'authorized_lvl': 'مجاز لیول:',
    'pending_moderation': 'منظوری کے منتظر',
    'all_users': 'تمام صارفین',
    'comment_moderation': 'تبصروں کی اعتدال پسندی',
    'system_logs': 'سسٹم لاگز',
    'platform_analytics': 'پلیٹ فارم کے تجزیات',
    'edit_post_before': 'منظوری سے پہلے مضمون میں ترمیم کریں',
    'save_update': 'ترمیم شدہ مضمون محفوظ کریں',
    'approve': 'منظور کریں',
    'reject': 'مسترد کریں',
    'rejection_reason': 'مسترد کرنے کی وجہ:',
    'create_admin_directly': 'ایڈمن اکاؤنٹ براہ راست بنائیں',
    'create_admin_btn': 'ایڈمن پروفائل بنائیں',
    'system_activity_logs': 'سسٹم کی سرگرمیوں کے لاگز',
    'total_views': 'کل مناظر (ویوز)',
    'total_posts': 'کل مضامین',
    'contributors_count': 'رجسٹرڈ معاونین',
    'posts_by_district': 'اضلاع کے لحاظ سے مضامین کی تقسیم',
    'core_authority': 'بنیادی سسٹمی اتھارٹی',
    'super_admin_rights': 'آپ سپر ایڈمنسٹریٹر کے طور پر لاگ ان ہیں۔ آپ کو صارف کے کرداروں کے انتظام، مکمل سسٹم لاگز اور عمومی اعتدال تک رسائی حاصل ہے۔',
    'regular_admin_rights': 'آپ ریگولر ایڈمنسٹریٹر کے طور پر لاگ ان ہیں۔ آپ زیر التواء مضامین کا جائزہ لے سکتے ہیں، تبصروں کو معتدل کر سکتے ہیں اور میٹرکس دیکھ سکتے ہے۔',
    'status_online': 'آن لائن',
    
    // Alerts
    'enter_reject_reason': 'براہ کرم مسترد کرنے کی وجہ درج کریں (اختیاری):',
    'no_pending_posts': 'فی الحال کوئی مضمون منظوری کا منتظر نہیں ہے۔ بہت اچھا کام!',
    'approve_confirm': 'کیا آپ واقعی اس مضمون کی منظوری دینا چاہتے ہیں؟',
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('gbnews_language');
    return (saved === 'ur' || saved === 'en') ? saved : 'en';
  });

  useEffect(() => {
    localStorage.setItem('gbnews_language', language);
    // Apply reading direction (RTL for Urdu, LTR for English)
    const docHtml = document.documentElement;
    if (language === 'ur') {
      docHtml.setAttribute('dir', 'rtl');
      docHtml.classList.add('urdu-mode');
    } else {
      docHtml.setAttribute('dir', 'ltr');
      docHtml.classList.remove('urdu-mode');
    }
  }, [language]);

  const toggleLanguage = () => {
    setLanguage(prev => (prev === 'en' ? 'ur' : 'en'));
  };

  const t = (key: string): string => {
    const dict = translations[language];
    if (dict && dict[key]) {
      return dict[key];
    }
    // Fallback to English translation
    const enDict = translations['en'];
    if (enDict && enDict[key]) {
      return enDict[key];
    }
    return key;
  };

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
