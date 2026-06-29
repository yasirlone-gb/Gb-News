import { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { X, User, Mail, Calendar, Shield, Bell, Save, RefreshCw, Check, AlertTriangle, Inbox, LogOut, Phone, MapPin, FileText, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { doc, updateDoc, setDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

interface UserProfileSettingsModalProps {
  currentUser: UserProfile;
  onClose: () => void;
  onUpdateUser: (updatedUser: UserProfile) => void;
  onOpenAuth?: () => void;
  onLogout?: () => void;
}

interface SimulatedEmail {
  id: string;
  recipientId: string;
  recipientEmail: string;
  subject: string;
  body: string;
  createdAt: string;
}

export default function UserProfileSettingsModal({
  currentUser,
  onClose,
  onUpdateUser,
  onOpenAuth,
  onLogout,
}: UserProfileSettingsModalProps) {
  const [activeSubTab, setActiveSubTab] = useState<'settings' | 'inbox'>('settings');
  
  // Fields
  const [name, setName] = useState(currentUser.name);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl || '');
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    currentUser.emailNotificationsEnabled !== false
  );

  // New personal details and auth modification fields
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [district, setDistrict] = useState(currentUser.district || '');
  const [bio, setBio] = useState(currentUser.bio || '');

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Email update verification fields
  const [newEmail, setNewEmail] = useState(currentUser.email);
  const [verificationCode, setVerificationCode] = useState('');
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);

  // Status flags
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingInbox, setIsLoadingInbox] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 1MB max for profile base64
    const maxSize = 1 * 1024 * 1024;
    if (file.size > maxSize) {
      alert("This image exceeds the 1MB size limit. Please choose a smaller profile photo.");
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert("Please upload a valid image file (PNG, JPG, etc.) for your profile picture.");
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      const b64 = reader.result as string;
      setAvatarUrl(b64);
      setIsUploading(false);
    };
    reader.onerror = () => {
      alert("Failed to read image file.");
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };
  
  // Inbox data
  const [emails, setEmails] = useState<SimulatedEmail[]>([]);

  // Fetch virtual emails received by this user from Firestore
  const fetchVirtualEmails = async () => {
    setIsLoadingInbox(true);
    try {
      const q = query(
        collection(db, 'simulated_emails'),
        where('recipientId', '==', currentUser.id)
      );
      const snap = await getDocs(q);
      const fetched = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
      })) as SimulatedEmail[];
      
      // Sort descending by date
      fetched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setEmails(fetched);
    } catch (err) {
      console.error('Error fetching simulated emails:', err);
    } finally {
      setIsLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'inbox') {
      fetchVirtualEmails();
    }
  }, [activeSubTab]);

  // Simple and highly compatible SHA-256 hashing using the browser's Native Web Crypto API
  const sha256 = async (message: string): Promise<string> => {
    try {
      const msgBuffer = new TextEncoder().encode(message);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    } catch (err) {
      console.warn('Native SHA-256 digestion failed, using fallback hash encoding:', err);
      let hash = 0;
      for (let i = 0; i < message.length; i++) {
        const char = message.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return 'fallback_' + Math.abs(hash).toString(16);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setErrorMsg('Full name cannot be empty.');
      return;
    }

    setIsSaving(true);

    try {
      const userRef = doc(db, 'users', currentUser.id);

      // 1. Password change validation & update
      let updatedPasswordHash: string | null = null;
      if (newPassword || confirmNewPassword) {
        if (newPassword !== confirmNewPassword) {
          setErrorMsg('New passwords do not match.');
          setIsSaving(false);
          return;
        }
        if (newPassword.length < 6) {
          setErrorMsg('New password must be at least 6 characters.');
          setIsSaving(false);
          return;
        }
        if (!currentPassword) {
          setErrorMsg('Please enter your current password to authorize password change.');
          setIsSaving(false);
          return;
        }

        // Verify current password is correct
        const freshSnap = await getDocs(query(collection(db, 'users'), where('id', '==', currentUser.id)));
        if (freshSnap.empty) {
          setErrorMsg('Could not find user profile in database.');
          setIsSaving(false);
          return;
        }
        const freshUser = freshSnap.docs[0].data();
        const hashedCurrent = await sha256(currentPassword);
        if (freshUser.password !== currentPassword && freshUser.password !== hashedCurrent) {
          setErrorMsg('Incorrect current password.');
          setIsSaving(false);
          return;
        }

        updatedPasswordHash = await sha256(newPassword);
      }

      // 2. Email verification verification and updating
      const emailTrimmed = newEmail.trim().toLowerCase();
      let emailUpdated = false;
      if (emailTrimmed !== currentUser.email) {
        if (!sentCode) {
          // Generate 6 digit code
          const code = Math.floor(100000 + Math.random() * 900000).toString();
          setSentCode(code);
          setIsVerifyingEmail(true);

          // Write simulated email
          try {
            const emailDocRef = doc(collection(db, 'simulated_emails'));
            await setDoc(emailDocRef, {
              id: emailDocRef.id,
              recipientId: currentUser.id,
              recipientEmail: emailTrimmed,
              subject: '🔑 GB NEWS: Verify Your New Email Address',
              body: `Dear ${name},\n\nYou requested to change your email address on GB NEWS.\n\nYour 6-digit verification code is: ${code}\n\nPlease enter this code in the profile settings dialog to complete your email update.\n\nBest regards,\nGB NEWS Systems Team`,
              createdAt: new Date().toISOString(),
            });
            setSuccessMsg('A verification code has been sent to your new email address. Please enter it below to complete email change.');
          } catch (err) {
            console.error('Error writing simulated verification email:', err);
            setErrorMsg('Failed to send verification email.');
          }
          setIsSaving(false);
          return;
        } else {
          // Check verification code
          if (verificationCode !== sentCode) {
            setErrorMsg('Invalid verification code. Please try again.');
            setIsSaving(false);
            return;
          }
          emailUpdated = true;
        }
      }

      // Update in Firestore
      const updatedData: any = {
        name: name.trim(),
        emailNotificationsEnabled: emailNotificationsEnabled,
        avatarUrl: avatarUrl,
        phone: phone.trim(),
        district: district.trim(),
        bio: bio.trim(),
      };

      if (updatedPasswordHash) {
        updatedData.password = updatedPasswordHash;
      }
      if (emailUpdated) {
        updatedData.email = emailTrimmed;
      }

      await updateDoc(userRef, updatedData);

      // Create updated profile object
      const updatedProfile: UserProfile = {
        ...currentUser,
        name: name.trim(),
        emailNotificationsEnabled: emailNotificationsEnabled,
        avatarUrl: avatarUrl,
        phone: phone.trim(),
        district: district.trim(),
        bio: bio.trim(),
        ...(updatedPasswordHash ? { password: updatedPasswordHash } : {}),
        ...(emailUpdated ? { email: emailTrimmed } : {}),
      };

      onUpdateUser(updatedProfile);
      setSuccessMsg('Profile and settings updated successfully!');
      
      // Reset state for passwords and code
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSentCode(null);
      setIsVerifyingEmail(false);
      setVerificationCode('');

      // Clear success message after 3 seconds
      setTimeout(() => {
        setSuccessMsg(null);
      }, 3000);
    } catch (err: any) {
      console.error('Error updating user settings:', err);
      setErrorMsg(err.message || 'Failed to update preferences in Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div id="user-profile-settings-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <motion.div
        className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-100 max-w-lg w-full flex flex-col max-h-[85vh]"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
      >
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-extrabold text-sm font-sans">Contributor Profile</h3>
              <p className="text-[10px] text-slate-400 font-mono">Manage Your Settings and Notifications</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 transition cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex bg-slate-50 border-b border-slate-100 px-6 shrink-0">
          <button
            onClick={() => setActiveSubTab('settings')}
            className={`py-3.5 px-4 font-bold text-xs font-sans border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'settings'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Notification Settings
          </button>
          <button
            onClick={() => setActiveSubTab('inbox')}
            className={`py-3.5 px-4 font-bold text-xs font-sans border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'inbox'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            Simulated Inbox
            {emails.length > 0 && activeSubTab !== 'inbox' && (
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            )}
          </button>
        </div>

        {/* Content Section */}
        <div className="flex-grow overflow-y-auto p-6 space-y-5">
          {/* Messages */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2 text-rose-700 text-xs font-sans">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <p className="font-semibold leading-relaxed">{errorMsg}</p>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-start gap-2 text-blue-800 text-xs font-sans">
              <Check className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
              <p className="font-semibold leading-relaxed">{successMsg}</p>
            </div>
          )}

          {activeSubTab === 'settings' ? (
            currentUser.role === 'guest' ? (
              <div className="bg-gradient-to-br from-slate-50 to-blue-50/20 border border-slate-200/60 rounded-3xl p-6 text-center space-y-4">
                <div className="mx-auto w-12 h-12 bg-blue-100/80 text-blue-600 rounded-full flex items-center justify-center shadow-sm">
                  <User className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-sm font-bold text-slate-800">You are browsing as a Guest</h4>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed font-sans font-medium">
                    You currently have read-only permissions. To write news reports, leave comments, react to community posts, and access personalized features, sign in to your registered account.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAuth) {
                        onOpenAuth();
                      }
                    }}
                    className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-blue-500/10 hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer text-xs"
                  >
                    Log In or Create Account
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveSettings} className="space-y-5 text-xs font-sans">
                {/* Profile Card Read Only Info */}
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-3">
                  <h4 className="font-bold text-slate-900 font-sans text-xs uppercase tracking-wider text-slate-500">Account Credentials</h4>
                  
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div>
                      <span className="text-slate-400 font-medium block">Registered Email</span>
                      <span className="font-mono text-slate-800 font-semibold truncate block flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-slate-400" /> {currentUser.email ? currentUser.email.replace(/^(.)(.*)(.@.*)$/, (_, a, b, c) => a + b.replace(/./g, '*') + c) : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-medium block">Authorized Role</span>
                      <span className="font-bold text-slate-800 capitalize mt-0.5 block flex items-center gap-1">
                        <Shield className="w-3 h-3 text-slate-400" /> {currentUser.role.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 font-medium block">Joined Date</span>
                      <span className="font-mono text-slate-800 font-semibold block flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3 text-slate-400" /> {new Date(currentUser.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Profile Picture Upload Section */}
                <div className="space-y-2">
                  <label className="text-slate-700 font-extrabold block">Profile Photo</label>
                  <div className="flex items-center gap-4">
                    {/* Photo Preview Circle */}
                    <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-lg text-slate-500 shrink-0 shadow-inner relative">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Avatar preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        name.slice(0, 2).toUpperCase()
                      )}
                      {isUploading && (
                        <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center">
                          <RefreshCw className="w-4 h-4 text-white animate-spin" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 flex-grow">
                      <div className="flex items-center gap-2">
                        {/* File selector input button */}
                        <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-bold cursor-pointer transition flex items-center gap-1 border border-slate-200">
                          <User className="w-3.5 h-3.5" />
                          Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarFileChange}
                            className="hidden"
                          />
                        </label>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrl('')}
                            className="px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 rounded-xl text-[11px] font-bold transition cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-sans">
                        Select any picture from your device (Max 1MB).
                      </p>
                    </div>
                  </div>

                  {/* Paste URL field */}
                  <div className="relative mt-2">
                    <input
                      type="url"
                      placeholder="Or paste profile image URL (e.g. https://example.com/pic.jpg)"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-[10px] text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400 font-mono"
                      value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                    />
                  </div>
                </div>

                {/* Edit Name input */}
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-extrabold block">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-medium"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Edit Email Input with verification alert */}
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-extrabold block">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-medium"
                      value={newEmail}
                      onChange={(e) => {
                        setNewEmail(e.target.value);
                        if (e.target.value === currentUser.email) {
                          setSentCode(null);
                          setIsVerifyingEmail(false);
                        }
                      }}
                      required
                    />
                  </div>
                  {newEmail.trim().toLowerCase() !== currentUser.email && !isVerifyingEmail && (
                    <p className="text-[10px] text-blue-600 font-semibold font-mono animate-pulse">
                      ℹ️ Email change requires verification code check before saving.
                    </p>
                  )}
                </div>

                {/* Verification Code Box (Only if verifying email) */}
                {isVerifyingEmail && (
                  <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl space-y-3">
                    <h4 className="font-extrabold text-blue-900 font-sans text-xs">Verify New Email</h4>
                    <p className="text-[10px] text-blue-700 leading-relaxed font-semibold">
                      Please check your inbox at <b>{newEmail}</b> for the 6-digit verification code and enter it below.
                    </p>
                    <div className="relative">
                      <Check className="absolute left-3 top-3 w-4 h-4 text-blue-400" />
                      <input
                        type="text"
                        placeholder="Enter 6-digit code"
                        maxLength={6}
                        className="w-full bg-white border border-blue-200 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-950 focus:outline-none focus:border-blue-500 transition font-mono tracking-widest font-extrabold"
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value.trim())}
                      />
                    </div>
                  </div>
                )}

                {/* Personal Information Fields */}
                <div className="border-t border-slate-100 pt-4 space-y-4">
                  <h4 className="font-extrabold text-slate-900 font-sans text-xs uppercase tracking-wider text-slate-400">Personal Information</h4>
                  
                  <div className="space-y-1.5">
                    <label className="text-slate-700 font-extrabold block">Phone Number</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        placeholder="e.g. +1 (555) 000-0000"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-medium"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-700 font-extrabold block">District / Residence</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. Gilgit, Pakistan"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-medium"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-700 font-extrabold block">Biography / Bio</label>
                    <div className="relative">
                      <FileText className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
                      <textarea
                        rows={3}
                        placeholder="Write a brief intro about yourself..."
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-medium resize-none"
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Change Password Section */}
                <div className="border-t border-slate-100 pt-4 space-y-4">
                  <h4 className="font-extrabold text-slate-900 font-sans text-xs uppercase tracking-wider text-slate-400">Security Credentials (Change Password)</h4>
                  
                  <div className="space-y-1.5">
                    <label className="text-slate-700 font-extrabold block">Current Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        placeholder="Verify current password"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-mono"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-slate-700 font-extrabold block">New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <input
                          type="password"
                          placeholder="Min 6 characters"
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-mono"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-slate-700 font-extrabold block">Confirm New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <input
                          type="password"
                          placeholder="Match new password"
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition font-mono"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Email Notifications Toggle section */}
                <div className="border-t border-slate-100 pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-slate-900 font-sans text-xs">Email Notifications Preference</h4>
                      <p className="text-slate-500 font-medium leading-relaxed">
                        Receive simulated email alerts and notifications when your submitted news articles are either <b>approved</b> or <b>rejected</b> by our media review administrators.
                      </p>
                    </div>
                    
                    {/* Styled Switch Component */}
                    <label className="relative inline-flex items-center cursor-pointer select-none shrink-0 mt-1">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={emailNotificationsEnabled}
                        onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
                      />
                      <div className="w-10 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
                  
                  {/* State explanation badge */}
                  <div className={`p-3 rounded-xl border flex items-center gap-2 font-semibold ${
                    emailNotificationsEnabled 
                      ? 'bg-blue-50/50 border-blue-100 text-blue-800' 
                      : 'bg-slate-50 border-slate-100 text-slate-500'
                  }`}>
                    <Bell className={`w-4 h-4 ${emailNotificationsEnabled ? 'text-blue-500' : 'text-slate-400'}`} />
                    <span>
                      Status: {emailNotificationsEnabled ? 'Email Notifications ENABLED' : 'Email Notifications DISABLED'}
                    </span>
                  </div>
                </div>

                {/* Footer buttons: Save and Logout */}
                <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5">
                  <button
                    type="submit"
                    className="w-full bg-slate-900 text-white font-bold py-2.5 rounded-xl hover:bg-slate-800 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    disabled={isSaving}
                  >
                    {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Changes & Preferences
                  </button>

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      className="w-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer border border-rose-100"
                    >
                      <LogOut className="w-4 h-4 text-rose-600" />
                      Sign Out / Log Out
                    </button>
                  )}
                </div>
              </form>
            )
          ) : (
            <div className="space-y-4 font-sans text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900">Your Virtual Inbox</h4>
                <button 
                  onClick={fetchVirtualEmails}
                  className="text-[10px] text-blue-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  disabled={isLoadingInbox}
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingInbox ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>

              {/* Suppressed notice if notifications disabled */}
              {!currentUser.emailNotificationsEnabled && (
                <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-amber-800 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Notifications Suspended:</span> You currently have email notifications disabled in your preferences. You will not receive any further simulated email alerts when your posts are moderated.
                  </div>
                </div>
              )}

              {isLoadingInbox ? (
                <div className="py-12 text-center space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-slate-400 mx-auto" />
                  <p className="text-slate-400 font-medium">Checking mail servers...</p>
                </div>
              ) : emails.length === 0 ? (
                <div className="py-12 text-center border-2 border-dashed border-slate-100 rounded-2xl space-y-2">
                  <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
                  <h5 className="font-bold text-slate-800 text-sm">Your inbox is empty</h5>
                  <p className="text-slate-400 max-w-xs mx-auto leading-relaxed font-medium">
                    Once administrators review your submitted articles, notification alerts will show up here as simulated emails.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
                  {emails.map((email) => (
                    <div 
                      key={email.id} 
                      className="bg-slate-50 border border-slate-100 rounded-xl p-4 hover:border-blue-200 transition space-y-2 relative"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-bold text-slate-900 leading-tight block">{email.subject}</span>
                        <span className="text-[9px] font-mono text-slate-400 whitespace-nowrap">
                          {new Date(email.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      
                      <div className="text-[11px] text-slate-600 font-medium whitespace-pre-line leading-relaxed border-t border-slate-100/60 pt-2 font-sans">
                        {email.body}
                      </div>
                      
                      <div className="flex items-center gap-1 text-[9px] text-slate-400 font-mono">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                        <span>Delivered to: {email.recipientEmail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
