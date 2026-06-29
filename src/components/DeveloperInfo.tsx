import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  User, 
  MapPin, 
  GraduationCap, 
  Building, 
  Star, 
  Award, 
  Heart, 
  Mail, 
  ExternalLink, 
  Edit3, 
  Save, 
  X, 
  Globe, 
  Phone, 
  Briefcase, 
  Code, 
  Image 
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';

interface DeveloperInfoProps {
  currentUser: UserProfile | null;
  developerProfile?: any;
  onUpdateProfile?: (updated: any) => void;
}

const DEFAULT_DEVELOPER_PROFILE = {
  fullName: "Muhammad Yasir Lone",
  avatarUrl: "",
  bio: "BSCS Student at Allama Iqbal Open University and visionary founder of GB NEWS, building tech platforms to empower local voices in Pakistan.",
  designation: "Lead Developer & Systems Architect",
  education: "Bachelor of Science in Computer Science (BSCS)",
  university: "Allama Iqbal Open University (AIOU), Islamabad",
  skills: "Node.js, React, TypeScript, Firestore, Tailwind CSS, Gemini API",
  experience: "Founder & Lead Dev of GB NEWS, AI-Integration Engineer",
  address: "Choungrah, Astore, Gilgit-Baltistan, Pakistan",
  city: "Astore",
  provinceState: "Gilgit-Baltistan",
  country: "Pakistan",
  phone: "+92 300 0000000",
  email: "yasir@gbnews.pk",
  website: "https://gbnews.pk",
  linkedin: "https://linkedin.com/in/yasir-lone",
  github: "https://github.com/yasirlone",
  facebook: "https://facebook.com/yasirlone",
  twitterX: "https://x.com/yasirlone",
  instagram: "https://instagram.com/yasirlone",
  portfolio: "https://yasirlone.dev",
};

export default function DeveloperInfo({ currentUser, developerProfile, onUpdateProfile }: DeveloperInfoProps) {
  const [profile, setProfile] = useState(DEFAULT_DEVELOPER_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);

  // Sync profile state with developerProfile prop
  useEffect(() => {
    if (developerProfile) {
      setProfile(prev => ({ ...prev, ...developerProfile }));
    }
  }, [developerProfile]);

  // Load profile from Firestore settings collection if not provided by parent
  useEffect(() => {
    if (!developerProfile) {
      const loadProfile = async () => {
        try {
          const docRef = doc(db, 'settings', 'developer_profile');
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            setProfile(prev => ({ ...prev, ...data }));
            if (onUpdateProfile) {
              onUpdateProfile(data);
            }
          }
        } catch (err) {
          console.error('Error loading developer profile:', err);
        }
      };
      loadProfile();
    }
  }, [developerProfile, onUpdateProfile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("Profile picture should be less than 10MB.");
      return;
    }

    setUploadingAvatar(true);
    setAvatarProgress(0);

    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          setAvatarProgress(percent);
        }
      };

      const uploadPromise = new Promise<string>((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const res = JSON.parse(xhr.responseText);
              resolve(res.url);
            } catch {
              reject(new Error('Invalid response from upload server.'));
            }
          } else {
            reject(new Error('Upload failed.'));
          }
        };
        xhr.onerror = () => reject(new Error('Network error.'));
      });

      const formData = new FormData();
      formData.append('file', file);
      xhr.send(formData);

      const url = await uploadPromise;
      setProfile(prev => ({ ...prev, avatarUrl: url }));
    } catch (err: any) {
      alert(`Avatar upload failed: ${err.message || 'Error'}`);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.role !== 'super_admin') {
      alert('Access Denied: Only Super Admins can update Developer Info.');
      return;
    }

    setIsSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'developer_profile'), profile);
      if (onUpdateProfile) {
        onUpdateProfile(profile);
      }
      setIsEditing(false);
      alert('Developer profile updated successfully!');
    } catch (err) {
      console.error('Error saving developer profile:', err);
      alert('Failed to update developer profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const isSuperAdmin = currentUser?.role === 'super_admin';

  return (
    <motion.div
      id="developer-info-page"
      className="max-w-4xl mx-auto py-8 px-4 font-sans"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Super Admin Edit Action Bar */}
      {isSuperAdmin && !isEditing && (
        <div className="mb-6 flex justify-end">
          <button
            onClick={() => setIsEditing(true)}
            className="flex items-center gap-2 bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl hover:bg-slate-800 transition shadow cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit Developer Profile (Super Admin Only)
          </button>
        </div>
      )}

      {isEditing ? (
        <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-extrabold text-slate-900">Edit Developer Information</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Picture upload block */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col sm:flex-row items-center gap-4">
            <div className="relative shrink-0">
              {profile.avatarUrl ? (
                <img 
                  src={profile.avatarUrl} 
                  alt="Profile Preview" 
                  className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-blue-600 text-white font-mono text-xl font-bold flex items-center justify-center">
                  MYL
                </div>
              )}
            </div>
            <div className="flex-grow space-y-2 text-center sm:text-left">
              <label className="text-xs font-bold text-slate-700 block">Upload Profile Picture</label>
              <div className="relative inline-block">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={uploadingAvatar}
                />
                <button
                  type="button"
                  className="px-4 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg hover:bg-slate-800 transition cursor-pointer flex items-center gap-1 mx-auto sm:mx-0"
                >
                  <Image className="w-3.5 h-3.5" /> Choose New Photo
                </button>
              </div>
              {uploadingAvatar && (
                <div className="space-y-1 w-full max-w-[200px] mx-auto sm:mx-0">
                  <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full" style={{ width: `${avatarProgress}%` }} />
                  </div>
                  <p className="text-[9px] text-slate-500 font-mono">Uploading: {avatarProgress}%</p>
                </div>
              )}
            </div>
          </div>

          {/* Form input fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Primary Details */}
            <div className="space-y-4">
              <h4 className="font-extrabold text-blue-600 border-b border-blue-50 pb-1 text-[11px] uppercase tracking-wider">Primary Details</h4>
              
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.fullName}
                  onChange={e => setProfile(prev => ({ ...prev, fullName: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Designation</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.designation}
                  onChange={e => setProfile(prev => ({ ...prev, designation: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Biography / Narrative Description</label>
                <textarea
                  rows={4}
                  required
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition resize-none"
                  value={profile.bio}
                  onChange={e => setProfile(prev => ({ ...prev, bio: e.target.value }))}
                />
              </div>
            </div>

            {/* Academic & Experience */}
            <div className="space-y-4">
              <h4 className="font-extrabold text-blue-600 border-b border-blue-50 pb-1 text-[11px] uppercase tracking-wider">Academic & Professional</h4>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Education / Degree</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.education}
                  onChange={e => setProfile(prev => ({ ...prev, education: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">University / Institute</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.university}
                  onChange={e => setProfile(prev => ({ ...prev, university: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Skills (comma separated)</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.skills}
                  onChange={e => setProfile(prev => ({ ...prev, skills: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Key Experience</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.experience}
                  onChange={e => setProfile(prev => ({ ...prev, experience: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Address & Residential Info */}
            <div className="space-y-4">
              <h4 className="font-extrabold text-blue-600 border-b border-blue-50 pb-1 text-[11px] uppercase tracking-wider">Address & Contacts</h4>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Country</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                    value={profile.country}
                    onChange={e => setProfile(prev => ({ ...prev, country: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Province/State</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                    value={profile.provinceState}
                    onChange={e => setProfile(prev => ({ ...prev, provinceState: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">City/Town</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                    value={profile.city}
                    onChange={e => setProfile(prev => ({ ...prev, city: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                    value={profile.phone}
                    onChange={e => setProfile(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Complete Residential Address</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.address}
                  onChange={e => setProfile(prev => ({ ...prev, address: e.target.value }))}
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition"
                  value={profile.email}
                  onChange={e => setProfile(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            {/* Websites & Social URLs */}
            <div className="space-y-4">
              <h4 className="font-extrabold text-blue-600 border-b border-blue-50 pb-1 text-[11px] uppercase tracking-wider">Websites & Social Media</h4>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Website URL</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[11px]"
                    value={profile.website}
                    onChange={e => setProfile(prev => ({ ...prev, website: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Portfolio Link</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[11px]"
                    value={profile.portfolio}
                    onChange={e => setProfile(prev => ({ ...prev, portfolio: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">LinkedIn URL</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[11px]"
                    value={profile.linkedin}
                    onChange={e => setProfile(prev => ({ ...prev, linkedin: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GitHub URL</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[11px]"
                    value={profile.github}
                    onChange={e => setProfile(prev => ({ ...prev, github: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Facebook</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[10px]"
                    value={profile.facebook}
                    onChange={e => setProfile(prev => ({ ...prev, facebook: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Twitter/X</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[10px]"
                    value={profile.twitterX}
                    onChange={e => setProfile(prev => ({ ...prev, twitterX: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Instagram</label>
                  <input
                    type="url"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-2 py-2 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition text-[10px]"
                    value={profile.instagram}
                    onChange={e => setProfile(prev => ({ ...prev, instagram: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold cursor-pointer transition"
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition flex items-center gap-1.5"
              disabled={isSaving}
            >
              {isSaving ? (
                <span>Saving Profile...</span>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-8 animate-fade-in">
          {/* Hero Header Card */}
          <div className="relative overflow-hidden bg-slate-900 rounded-3xl text-white p-8 md:p-12 shadow-xl border border-slate-800">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />

            <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
              {/* Avatar / Portrait */}
              <div className="relative">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="w-32 h-32 md:w-40 md:h-40 rounded-2xl object-cover border-2 border-blue-500/30 p-0.5 shadow-xl bg-slate-950"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-32 h-32 md:w-40 md:h-40 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 p-1 shadow-xl">
                    <div className="w-full h-full bg-slate-950 rounded-xl flex flex-col items-center justify-center border border-slate-800 text-blue-400 font-mono text-3xl font-bold">
                      MYL
                    </div>
                  </div>
                )}
                <span className="absolute -bottom-2 -right-2 bg-blue-600 text-white text-[10px] font-bold font-mono px-3 py-1 rounded-full border-2 border-slate-950 shadow-md">
                  FOUNDER
                </span>
              </div>

              {/* Core Info */}
              <div className="text-center md:text-left flex-1">
                <div className="inline-flex items-center gap-2 bg-slate-800 text-blue-400 font-mono text-xs font-semibold px-3 py-1 rounded-full mb-3 border border-slate-700">
                  <Star className="w-3.5 h-3.5 fill-current" /> {profile.designation}
                </div>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                  {profile.fullName}
                </h2>
                <p className="text-slate-300 font-sans mt-2 max-w-xl text-sm md:text-base leading-relaxed">
                  {profile.bio}
                </p>
                
                <div className="mt-6 flex flex-wrap justify-center md:justify-start gap-4 text-xs font-mono text-slate-400">
                  <div className="flex items-center gap-2 bg-slate-800/50 px-3 py-2 rounded-xl border border-slate-800">
                    <MapPin className="w-4 h-4 text-blue-400" /> {profile.city}, {profile.provinceState}
                  </div>
                  <div className="flex items-center gap-2 bg-slate-800/50 px-3 py-2 rounded-xl border border-slate-800">
                    <Building className="w-4 h-4 text-blue-400" /> GB NEWS HQ
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Grid of Profile Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Education & Academic Profile */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-950">Academic Profile</h3>
              </div>
              
              <div className="space-y-4 font-sans text-sm text-slate-600 leading-relaxed flex-grow">
                <div className="relative pl-6 border-l-2 border-blue-600">
                  <h4 className="font-bold text-slate-900 text-base">{profile.education}</h4>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">Undergraduate Degree Program</p>
                  <div className="flex items-center gap-2 mt-2 text-xs text-slate-500 font-mono">
                    <Building className="w-3.5 h-3.5" /> {profile.university}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 font-mono text-xs">
                  <span className="font-bold text-slate-900 block mb-1">Location Details:</span>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                    <div><span className="text-slate-400">Address:</span> {profile.address}</div>
                    <div><span className="text-slate-400">Country:</span> {profile.country}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Professional Role & Objective */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-950">Role & Technical Expertise</h3>
              </div>

              <div className="space-y-3 font-sans text-sm text-slate-600 leading-relaxed flex-grow">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 font-mono text-xs text-slate-700">
                  <span className="font-bold text-slate-950 block mb-1 text-sm flex items-center gap-1">
                    <Code className="w-4 h-4 text-blue-600" /> Technology stack:
                  </span>
                  {profile.skills}
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 font-mono text-xs text-slate-700">
                  <span className="font-bold text-slate-950 block mb-1 text-sm flex items-center gap-1">
                    <Briefcase className="w-4 h-4 text-blue-600" /> Focus & Experience:
                  </span>
                  {profile.experience}
                </div>
              </div>
            </div>
          </div>

          {/* Contact & Social Links Section */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-950 mb-4 flex items-center gap-2">
              <Mail className="w-5 h-5 text-blue-600" /> Contact & Developer Links
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs font-mono text-slate-600">
              {profile.email && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">Email Address</span>
                    <a href={`mailto:${profile.email}`} className="hover:underline text-blue-600 font-semibold">{profile.email}</a>
                  </div>
                </div>
              )}
              {profile.phone && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">Phone Number</span>
                    <a href={`tel:${profile.phone}`} className="hover:underline text-blue-600 font-semibold">{profile.phone}</a>
                  </div>
                </div>
              )}
              {profile.website && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">Website</span>
                    <a href={profile.website} target="_blank" rel="noopener noreferrer" className="hover:underline text-blue-600 font-semibold flex items-center gap-0.5">{profile.website.replace('https://', '')} <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  </div>
                </div>
              )}
              {profile.github && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Building className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">GitHub</span>
                    <a href={profile.github} target="_blank" rel="noopener noreferrer" className="hover:underline text-blue-600 font-semibold flex items-center gap-0.5">{profile.github.replace('https://github.com/', '').replace('http://github.com/', '').replace(/\/$/, '')} <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  </div>
                </div>
              )}
              {profile.linkedin && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <Star className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">LinkedIn</span>
                    <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="hover:underline text-blue-600 font-semibold flex items-center gap-0.5">{profile.linkedin.replace('https://linkedin.com/in/', '').replace('http://linkedin.com/in/', '').replace(/\/$/, '')} <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  </div>
                </div>
              )}
              {profile.portfolio && (
                <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="truncate">
                    <span className="text-[9px] text-slate-400 block font-sans">Portfolio</span>
                    <a href={profile.portfolio} target="_blank" rel="noopener noreferrer" className="hover:underline text-blue-600 font-semibold flex items-center gap-0.5">{profile.portfolio.replace('https://', '').replace('http://', '').replace(/\/$/, '')} <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  </div>
                </div>
              )}
            </div>

            {/* Minor Social Badge row */}
            {(profile.facebook || profile.twitterX || profile.instagram) && (
              <div className="mt-4 pt-3 border-t border-slate-50 flex items-center gap-3">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Social Connections:</span>
                <div className="flex items-center gap-2 text-xs">
                  {profile.facebook && (
                    <a href={profile.facebook} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-blue-600 font-semibold flex items-center gap-0.5">Facebook <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  )}
                  {profile.twitterX && (
                    <a href={profile.twitterX} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-slate-900 font-semibold flex items-center gap-0.5">Twitter/X <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  )}
                  {profile.instagram && (
                    <a href={profile.instagram} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-rose-600 font-semibold flex items-center gap-0.5">Instagram <ExternalLink className="w-2.5 h-2.5 inline" /></a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Narrative Section: About the Developer */}
          <div className="bg-gradient-to-br from-blue-500/5 to-indigo-500/5 rounded-3xl p-8 border border-blue-500/10">
            <div className="flex items-center gap-3 mb-4">
              <Heart className="w-5 h-5 text-blue-600 fill-current" />
              <h3 className="text-xl font-extrabold text-slate-900 font-sans">About {profile.fullName}</h3>
            </div>
            
            <p className="text-slate-700 text-sm md:text-base leading-relaxed font-sans mb-4">
              {profile.fullName} is a Computer Science student at {profile.university} and the founder of GB NEWS. He is passionate about technology, software development, artificial intelligence, and digital journalism. 
            </p>
            
            <p className="text-slate-700 text-sm md:text-base leading-relaxed font-sans">
              His vision is to create a modern platform dedicated to promoting authentic, district-wise news and information from Gilgit-Baltistan while empowering local communities to share their voices through digital media. By building robust full-stack software, he hopes to nurture digital skills, boost tourism, and encourage citizen journalism across Astore, Skardu, Gilgit, Hunza, and the entire Gilgit-Baltistan region.
            </p>

            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-mono text-slate-400">
              <span>© 2026 GB NEWS • All Rights Reserved</span>
              <div className="flex items-center gap-1.5 text-blue-600 font-semibold">
                <span>Powered by Gemini & Firestore</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
