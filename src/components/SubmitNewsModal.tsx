import { useState, useEffect } from 'react';
import { NewsPost, DISTRICTS, CATEGORIES, UserProfile } from '../types';
import { X, Send, MapPin, Tag, Check, Image, AlertCircle, Sparkles, Link2, Globe, RefreshCw, PlayCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

interface SubmitNewsModalProps {
  currentUser: UserProfile | null;
  onClose: () => void;
  onRefreshPosts: () => void;
}

export default function SubmitNewsModal({
  currentUser,
  onClose,
  onRefreshPosts,
}: SubmitNewsModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('Baltistan Division');
  const [selectedDistrict, setSelectedDistrict] = useState('Skardu');
  const [category, setCategory] = useState('Tourism');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New state for media uploads supporting single/multiple images & videos up to 500MB
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadedVideo, setUploadedVideo] = useState<string>('');
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadTasks, setUploadTasks] = useState<{
    id: string;
    name: string;
    progress: number;
    status: 'uploading' | 'completed' | 'failed';
    error?: string;
  }[]>([]);

  // Helper to upload a single file with progress using XMLHttpRequest
  const uploadFileWithProgress = (file: File, taskId: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          setUploadTasks(prev =>
            prev.map(t => t.id === taskId ? { ...t, progress: percent } : t)
          );
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);
            resolve(res.url);
          } catch (e) {
            reject(new Error('Invalid response received from upload server.'));
          }
        } else {
          try {
            const res = JSON.parse(xhr.responseText);
            reject(new Error(res.error || `Upload failed with status ${xhr.status}`));
          } catch (e) {
            reject(new Error(`Server error: status ${xhr.status}`));
          }
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network connection error during file upload.'));
      };

      const formData = new FormData();
      formData.append('file', file);
      xhr.send(formData);
    });
  };

  // Main file processing handler
  const processFiles = async (filesList: FileList | File[]) => {
    const files = Array.from(filesList);
    if (files.length === 0) return;

    const maxSize = 500 * 1024 * 1024; // 500MB maximum upload size
    const allowedImageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
    const allowedVideoExts = ['mp4', 'mov', 'avi', 'mkv', 'webm'];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isImage = file.type.startsWith('image/') || allowedImageExts.includes(ext);
      const isVideo = file.type.startsWith('video/') || allowedVideoExts.includes(ext);

      // Validate format
      if (!isImage && !isVideo) {
        alert(`Unsupported file format for "${file.name}". Allowed types: PNG, JPG, JPEG, GIF, WEBP, MP4, MOV, AVI, MKV, WEBM.`);
        continue;
      }

      // Validate size
      if (file.size > maxSize) {
        alert(`File "${file.name}" exceeds the 500 MB maximum size limit.`);
        continue;
      }

      // Create a unique task ID
      const taskId = Math.random().toString(36).substring(2, 9);
      const newTask = {
        id: taskId,
        name: file.name,
        progress: 0,
        status: 'uploading' as const,
      };

      setUploadTasks(prev => [...prev, newTask]);

      try {
        const fileUrl = await uploadFileWithProgress(file, taskId);
        
        // Update task status
        setUploadTasks(prev =>
          prev.map(t => t.id === taskId ? { ...t, status: 'completed' as const, progress: 100 } : t)
        );

        if (isImage) {
          setUploadedImages(prev => [...prev, fileUrl]);
        } else {
          setUploadedVideo(fileUrl);
        }
      } catch (error: any) {
        console.error('File upload task failed:', error);
        setUploadTasks(prev =>
          prev.map(t => t.id === taskId ? { ...t, status: 'failed' as const, error: error.message || 'Upload failed' } : t)
        );
        alert(`Failed to upload "${file.name}": ${error.message || 'Server error'}`);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(e.target.files);
    }
  };

  // Drag and drop event handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    if (e.dataTransfer.files) {
      processFiles(e.dataTransfer.files);
    }
  };

  // AI Import states
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);

  const handleImportNews = async () => {
    if (!importUrl.trim()) return;
    setIsImporting(true);
    setErrorMsg(null);
    setImportSuccess(false);

    try {
      const response = await fetch('/api/import-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: importUrl.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to import news from the provided URL.');
      }

      const data = await response.json();
      
      // Populate state values
      if (data.title) setTitle(data.title);
      if (data.content) setContent(data.content);
      if (data.category) setCategory(data.category);
      if (data.division) {
        const mappedDivision = data.division.includes('Division') ? data.division : `${data.division} Division`;
        setSelectedDivision(mappedDivision);
      }
      
      setTimeout(() => {
        if (data.district) {
          setSelectedDistrict(data.district);
        }
      }, 100);

      setImportSuccess(true);
    } catch (error: any) {
      console.error('Import error:', error);
      setErrorMsg(error.message || 'Failed to import from the URL. Verify link or try again.');
    } finally {
      setIsImporting(false);
    }
  };

  // Update selected district when division changes
  useEffect(() => {
    const districts = DISTRICTS[selectedDivision as keyof typeof DISTRICTS] || [];
    if (districts.length > 0) {
      setSelectedDistrict(districts[0]);
    }
  }, [selectedDivision]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (currentUser.isSuspended) {
      setErrorMsg('Your account is currently suspended and cannot submit articles.');
      return;
    }

    if (!title.trim() || !content.trim()) {
      setErrorMsg('Title and Content are required fields.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      // Set the cover image (image) to the first uploaded image, if available
      let finalImg = imageUrl.trim();
      if (uploadedImages.length > 0) {
        finalImg = uploadedImages[0];
      }

      // Preload a beautiful regional default image if empty based on category
      if (!finalImg) {
        if (category === 'Tourism') {
          finalImg = 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&q=80&w=800';
        } else if (category === 'Education') {
          finalImg = 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=800';
        } else {
          finalImg = 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=800';
        }
      }

      // Determine starting status based on roles
      // Admins and Super Admins bypass review and publish directly!
      const isPrivileged = currentUser.role === 'admin' || currentUser.role === 'super_admin';
      const initialStatus = isPrivileged ? 'approved' : 'pending';

      const postData: any = {
        title: title.trim(),
        content: content.trim(),
        image: finalImg,
        images: uploadedImages,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        status: initialStatus,
        category,
        district: selectedDistrict,
        createdAt: new Date().toISOString(),
        views: 0,
      };

      if (uploadedVideo) {
        postData.videoUrl = uploadedVideo;
      } else if (videoUrl) {
        postData.videoUrl = videoUrl;
      }

      // Add to Firestore news_posts
      const docRef = await addDoc(collection(db, 'news_posts'), postData);

      // Log action in activity logs
      await addDoc(collection(db, 'activity_logs'), {
        userId: currentUser.id,
        userName: currentUser.name,
        userEmail: currentUser.email,
        action: isPrivileged ? 'CREATE_POST_DIRECT' : 'SUBMIT_POST_PENDING',
        targetId: docRef.id,
        details: `${currentUser.name} submitted post: "${title.trim()}" (Status: ${initialStatus})`,
        createdAt: new Date().toISOString(),
      });

      setSuccess(true);
      onRefreshPosts();
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (error: any) {
      console.error('Error submitting news:', error);
      setErrorMsg(error.message || 'Failed to submit article to the database. Check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="submit-news-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <motion.div
        className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-100 max-w-2xl w-full flex flex-col max-h-[90vh]"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
      >
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-extrabold text-sm font-sans">Submit News Article</h3>
              <p className="text-[10px] text-slate-400 font-mono">Contribute to District-Wise Journalism</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {success ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto text-blue-600">
                <Check className="w-8 h-8" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">News Submitted Successfully!</h4>
              <p className="text-slate-500 text-xs">
                {currentUser?.role === 'user'
                  ? 'Your article is currently pending administrator moderation before public release.'
                  : 'Your article has been successfully published to the live news feed!'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 font-sans text-xs">
              
              {/* AI Import Panel for Admins & Super Admins */}
              {(currentUser?.role === 'admin' || currentUser?.role === 'super_admin') && (
                <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-inner space-y-3">
                  <div className="flex items-center gap-1.5 text-blue-400 font-sans">
                    <Sparkles className="w-4 h-4 text-blue-400 animate-pulse" />
                    <span className="font-extrabold text-xs uppercase tracking-wider">AI URL News Importer (Admins Only)</span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-normal">
                    Paste a social media post (Facebook, Twitter/X) or news website link. Gemini AI will instantly extract and pre-populate the headline, content, category, and location.
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Link2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                      <input
                        type="url"
                        placeholder="e.g., https://www.facebook.com/pamirtimes/posts/123"
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-blue-500 placeholder-slate-600 transition"
                        value={importUrl}
                        onChange={(e) => setImportUrl(e.target.value)}
                        disabled={isImporting}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleImportNews}
                      disabled={isImporting || !importUrl.trim()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition flex items-center gap-1 cursor-pointer text-xs disabled:opacity-50"
                    >
                      {isImporting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Importing...</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>AI Fetch</span>
                        </>
                      )}
                    </button>
                  </div>
                  {importSuccess && (
                    <div className="text-[10px] text-emerald-400 font-mono font-bold flex items-center gap-1 bg-emerald-950/40 p-1.5 px-2.5 rounded-lg border border-emerald-900/50">
                      <Check className="w-3 h-3 text-emerald-400" />
                      Form pre-populated successfully! Review the extracted details below.
                    </div>
                  )}
                </div>
              )}

              {/* Warnings/Error alert */}
              {errorMsg && (
                <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2 text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <p className="leading-relaxed font-semibold">{errorMsg}</p>
                </div>
              )}

              {/* Title input */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Article Headline</label>
                <input
                  type="text"
                  placeholder="e.g. Historic Snowfall in Gupis-Yasin Valley Delights Locals"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
              </div>

              {/* Categorization grids */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                {/* Division Selector */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Select Division</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-700 focus:outline-none"
                    value={selectedDivision}
                    onChange={(e) => setSelectedDivision(e.target.value)}
                    disabled={isSubmitting}
                  >
                    {Object.keys(DISTRICTS).map((divName) => (
                      <option key={divName} value={divName}>{divName}</option>
                    ))}
                  </select>
                </div>

                {/* District Selector (Dynamic based on division selection!) */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Select District</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-700 focus:outline-none font-sans"
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    disabled={isSubmitting}
                  >
                    {(DISTRICTS[selectedDivision as keyof typeof DISTRICTS] || []).map((dstName) => (
                      <option key={dstName} value={dstName}>{dstName}</option>
                    ))}
                  </select>
                </div>

                {/* News Category selection */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Select Category</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-slate-700 focus:outline-none"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={isSubmitting}
                  >
                    {CATEGORIES.map((catName) => (
                      <option key={catName} value={catName}>{catName}</option>
                    ))}
                  </select>
                </div>

              </div>

              {/* Cover Image & Local Media Upload */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 block">Attach Media (Pictures or Videos)</label>
                
                {/* Local Upload Box (Drag & Drop) */}
                <div 
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition relative ${
                    isDragActive ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-slate-50 hover:border-blue-400'
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isSubmitting}
                  />
                  <div className="space-y-1">
                    <div className="mx-auto w-10 h-10 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center">
                      <Image className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-bold text-slate-700">Drag & drop or click to upload</p>
                    <p className="text-[10px] text-slate-400">Supports Images (PNG, JPG, JPEG, GIF, WEBP) & Videos (MP4, MOV, AVI, MKV, WEBM) up to 500MB</p>
                  </div>
                </div>

                {/* Upload Tasks / Progress Bars */}
                {uploadTasks.some(t => t.status === 'uploading') && (
                  <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <h5 className="font-bold text-slate-700 text-[10px] uppercase tracking-wider">Uploading files...</h5>
                    {uploadTasks.filter(t => t.status === 'uploading').map(task => (
                      <div key={task.id} className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-600 font-mono">
                          <span className="truncate max-w-[250px]">{task.name}</span>
                          <span className="font-bold text-blue-600">{task.progress}%</span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-blue-600 h-full transition-all duration-150" style={{ width: `${task.progress}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Previews Grid for Uploaded Images */}
                {uploadedImages.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 block uppercase tracking-wider">Uploaded Images ({uploadedImages.length})</label>
                    <div className="grid grid-cols-4 gap-3">
                      {uploadedImages.map((imgUrl, idx) => (
                        <div key={idx} className="relative aspect-video rounded-xl overflow-hidden border border-slate-100 group shadow-sm bg-slate-50">
                          <img src={imgUrl} alt={`Uploaded thumbnail ${idx}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setUploadedImages(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute top-1 right-1 bg-rose-600 text-white p-1 rounded-full hover:bg-rose-500 transition shadow cursor-pointer opacity-80 group-hover:opacity-100"
                            title="Remove Image"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          {idx === 0 && (
                            <span className="absolute bottom-1 left-1 bg-blue-600 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow">
                              COVER
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Preview for Uploaded Video */}
                {uploadedVideo && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 block uppercase tracking-wider">Uploaded Video Preview</label>
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-800 bg-black group shadow-sm">
                      <video
                        src={uploadedVideo}
                        controls
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setUploadedVideo('')}
                        className="absolute top-2 right-2 bg-rose-600/90 text-white p-1 rounded-full hover:bg-rose-500 transition shadow cursor-pointer opacity-80 group-hover:opacity-100"
                        title="Remove Video"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Show Legacy URL Preview Status if set */}
                {(imageUrl || videoUrl) && !uploadedVideo && uploadedImages.length === 0 && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate max-w-[200px] text-slate-600 font-mono text-[10px]">
                      {videoUrl ? '📹 External Video Link' : '🌐 External URL Loaded'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl('');
                        setVideoUrl('');
                      }}
                      className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {/* Image URL fallback */}
                {uploadedImages.length === 0 && (
                  <div>
                    <div className="relative">
                      <Link2 className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="url"
                        placeholder="Or paste external image URL: https://example.com/image.jpg"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-[11px] text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={imageUrl}
                        onChange={(e) => {
                          setImageUrl(e.target.value);
                          setVideoUrl('');
                        }}
                        disabled={isSubmitting}
                      />
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1">
                      If left completely empty, a beautiful Gilgit-Baltistan mountains banner will be assigned.
                    </p>
                  </div>
                )}
              </div>

              {/* News content body */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">News Article / Report Content</label>
                <textarea
                  rows={8}
                  placeholder="Write details of your report here. Provide accurate names, dates, and locations..."
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400 resize-none font-sans"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
              </div>

              {/* Footnote about user guidelines */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[10px] text-slate-500 leading-normal flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 mt-0.5 text-blue-600" />
                <p>
                  By submitting this news article, you verify that this report is authentic and represents actual events. Contributors are subject to content moderation in accordance with Gilgit-Baltistan media policies.
                </p>
              </div>

              {/* Footer CTAs */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-100 rounded-xl text-slate-600 text-xs font-semibold hover:bg-slate-200 transition cursor-pointer"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 rounded-xl text-white text-xs font-semibold hover:bg-blue-500 transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-blue-500/10"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Submitting to database...' : 'Publish Article'} <Send className="w-3.5 h-3.5" />
                </button>
              </div>

            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
