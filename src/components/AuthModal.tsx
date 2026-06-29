import { useState } from 'react';
import { UserProfile } from '../types';
import { 
  X, Lock, Mail, User, Key, Check, RefreshCw, AlertTriangle, ArrowLeft, ArrowRight,
  Phone, Calendar, MapPin, Globe, Compass, FileText, ShieldCheck, Home
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc, updateDoc, collection, query, where, getDocs, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { useLanguage } from './LanguageContext';

// Cascading options data for registration address fields
const COUNTRIES_DATA = {
  'Pakistan': {
    provinces: {
      'Gilgit-Baltistan': {
        divisions: {
          'Baltistan Division': {
            districts: ['Skardu', 'Ghanche', 'Shigar', 'Kharmang', 'Rondu'],
            cities: {
              'Skardu': ['Skardu City', 'Shagari Kalan', 'Gambasing', 'Sok', 'Other'],
              'Ghanche': ['Khaplu', 'Machulo', 'Thalley', 'Keris', 'Other'],
              'Shigar': ['Shigar City', 'Gulabpur', 'Basha', 'Chutron', 'Other'],
              'Kharmang': ['Tolti', 'Kharmang City', 'Karkitchoo', 'Mehdiabad', 'Other'],
              'Rondu': ['Dambudas', 'Rondu City', 'Shengus', 'Stak', 'Other']
            }
          },
          'Gilgit Division': {
            districts: ['Gilgit', 'Hunza', 'Nagar', 'Ghizer', 'Gupis-Yasin'],
            cities: {
              'Gilgit': ['Gilgit City', 'Danyore', 'Jalalabad', 'Nomal', 'Other'],
              'Hunza': ['Aliabad', 'Karimabad', 'Ganish', 'Ghulkin', 'Other'],
              'Nagar': ['Nagar Khas', 'Sikandarabad', 'Chalt', 'Minapin', 'Other'],
              'Ghizer': ['Gahkuch', 'Punial', 'Ishkoman', 'Gupis', 'Other'],
              'Gupis-Yasin': ['Yasin', 'Phander', 'Gupis Town', 'Other']
            }
          },
          'Diamer Division': {
            districts: ['Diamer', 'Astore', 'Tangir', 'Darel'],
            cities: {
              'Diamer': ['Chilas', 'Tangir', 'Darel', 'Babusar', 'Other'],
              'Astore': ['Eidgah', 'Gorikot', 'Trashing', 'Chilim', 'Other'],
              'Tangir': ['Koro', 'Tangir Town', 'Other'],
              'Darel': ['Phuguch', 'Darel Town', 'Other']
            }
          }
        }
      },
      'Punjab': {
        divisions: {
          'Rawalpindi Division': {
            districts: ['Rawalpindi', 'Attock', 'Jhelum'],
            cities: {
              'Rawalpindi': ['Rawalpindi City', 'Taxila', 'Gujar Khan', 'Other'],
              'Attock': ['Attock City', 'Hazro', 'Hassan Abdal', 'Other'],
              'Jhelum': ['Jhelum City', 'Dina', 'Sohawa', 'Other']
            }
          },
          'Lahore Division': {
            districts: ['Lahore', 'Kasur', 'Sheikhupura'],
            cities: {
              'Lahore': ['Lahore City', 'Model Town', 'Johar Town', 'Other'],
              'Kasur': ['Kasur City', 'Pattoki', 'Chunian', 'Other'],
              'Sheikhupura': ['Sheikhupura City', 'Ferozewala', 'Muridke', 'Other']
            }
          }
        }
      },
      'Sindh': {
        divisions: {
          'Karachi Division': {
            districts: ['Karachi Central', 'Karachi East', 'Karachi South'],
            cities: {
              'Karachi Central': ['Karachi Central City', 'Other'],
              'Karachi East': ['Karachi East City', 'Other'],
              'Karachi South': ['Karachi South City', 'Other']
            }
          }
        }
      }
    }
  },
  'United States': {
    provinces: {
      'New York': {
        divisions: {
          'New York City Division': {
            districts: ['Manhattan', 'Brooklyn', 'Queens'],
            cities: {
              'Manhattan': ['New York City', 'Other'],
              'Brooklyn': ['New York City', 'Other'],
              'Queens': ['New York City', 'Other']
            }
          }
        }
      },
      'California': {
        divisions: {
          'Northern California': {
            districts: ['San Francisco', 'Santa Clara'],
            cities: {
              'San Francisco': ['San Francisco', 'Other'],
              'Santa Clara': ['San Jose', 'Santa Clara', 'Other']
            }
          }
        }
      }
    }
  },
  'Other': {
    provinces: {
      'Other Province/State': {
        divisions: {
          'Other Division': {
            districts: ['Other District'],
            cities: {
              'Other District': ['Other City']
            }
          }
        }
      }
    }
  }
};

// Simple and highly compatible SHA-256 hashing using the browser's Native Web Crypto API
async function sha256(message: string): Promise<string> {
  try {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
  } catch (err) {
    console.warn('Native SHA-256 digestion failed, using fallback hash encoding:', err);
    // Safe standard string fallback encoding in rare legacy browsers/contexts
    let hash = 0;
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return 'fallback_' + Math.abs(hash).toString(16);
  }
}

interface AuthModalProps {
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
  isGateMode?: boolean;
}

export default function AuthModal({ onClose, onLoginSuccess, isGateMode = false }: AuthModalProps) {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'forgot'>(isGateMode ? 'register' : 'login');
  
  // Input fields
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [registeredRole, setRegisteredRole] = useState<'user' | 'admin'>('user');

  // Enhanced registration fields
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Male');

  const [country, setCountry] = useState('Pakistan');
  const [provinceState, setProvinceState] = useState('Gilgit-Baltistan');
  const [division, setDivision] = useState('Baltistan Division');
  const [district, setDistrict] = useState('Skardu');
  const [city, setCity] = useState('Skardu City');
  const [residentialAddress, setResidentialAddress] = useState('');
  const [agreedToPolicies, setAgreedToPolicies] = useState(false);

  // Multi-step Registration Wizard State (now 4 steps)
  const [registerStep, setRegisterStep] = useState(1);

  // Status flags
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleTabChange = (tab: 'login' | 'register' | 'forgot') => {
    setActiveTab(tab);
    setRegisterStep(1);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  // Cascading dropdown logic
  const handleCountryChange = (val: string) => {
    setCountry(val);
    const countryData = (COUNTRIES_DATA as any)[val];
    if (countryData) {
      const provinces = Object.keys(countryData.provinces);
      if (provinces.length > 0) {
        const nextProvince = provinces[0];
        setProvinceState(nextProvince);
        const provinceData = countryData.provinces[nextProvince];
        if (provinceData && provinceData.divisions) {
          const divisions = Object.keys(provinceData.divisions);
          if (divisions.length > 0) {
            const nextDivision = divisions[0];
            setDivision(nextDivision);
            const divisionData = provinceData.divisions[nextDivision];
            if (divisionData) {
              const districts = divisionData.districts || [];
              if (districts.length > 0) {
                const nextDistrict = districts[0];
                setDistrict(nextDistrict);
                const cities = (divisionData.cities as any)[nextDistrict] || [];
                setCity(cities[0] || '');
              }
            }
          }
        }
      }
    }
  };

  const handleProvinceChange = (val: string) => {
    setProvinceState(val);
    const countryData = (COUNTRIES_DATA as any)[country];
    if (countryData) {
      const provinceData = countryData.provinces[val];
      if (provinceData && provinceData.divisions) {
        const divisions = Object.keys(provinceData.divisions);
        if (divisions.length > 0) {
          const nextDivision = divisions[0];
          setDivision(nextDivision);
          const divisionData = provinceData.divisions[nextDivision];
          if (divisionData) {
            const districts = divisionData.districts || [];
            if (districts.length > 0) {
              const nextDistrict = districts[0];
              setDistrict(nextDistrict);
              const cities = (divisionData.cities as any)[nextDistrict] || [];
              setCity(cities[0] || '');
            }
          }
        }
      }
    }
  };

  const handleDivisionChange = (val: string) => {
    setDivision(val);
    const countryData = (COUNTRIES_DATA as any)[country];
    if (countryData) {
      const provinceData = countryData.provinces[provinceState];
      if (provinceData && provinceData.divisions) {
        const divisionData = provinceData.divisions[val];
        if (divisionData) {
          const districts = divisionData.districts || [];
          if (districts.length > 0) {
            const nextDistrict = districts[0];
            setDistrict(nextDistrict);
            const cities = (divisionData.cities as any)[nextDistrict] || [];
            setCity(cities[0] || '');
          }
        }
      }
    }
  };

  const handleDistrictChange = (val: string) => {
    setDistrict(val);
    const countryData = (COUNTRIES_DATA as any)[country];
    if (countryData) {
      const provinceData = countryData.provinces[provinceState];
      if (provinceData && provinceData.divisions) {
        const divisionData = provinceData.divisions[division];
        if (divisionData) {
          const cities = (divisionData.cities as any)[val] || [];
          setCity(cities[0] || '');
        }
      }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      // Find user by email in Firestore
      const q = query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        throw new Error('No account found with this email. Please register or check details.');
      }

      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data();

      // Check Password with SHA-256 hash or plain fallback for backwards compatibility with seeded accounts
      const hashedPassword = await sha256(password);
      if (userData.password !== password && userData.password !== hashedPassword) {
        throw new Error('Incorrect password. Please try again.');
      }

      // Check Suspension
      if (userData.isSuspended) {
        let devName = "Muhammad Yasir Lone";
        try {
          const devSnap = await getDoc(doc(db, 'settings', 'developer_profile'));
          if (devSnap.exists() && devSnap.data().fullName) {
            devName = devSnap.data().fullName;
          }
        } catch (e) {
          console.error('Error fetching developer name during suspension check:', e);
        }
        throw new Error(`This account has been suspended by the administration. Contact ${devName} for assistance.`);
      }

      // Check Admin Approval status
      if (userData.role === 'admin' && userData.adminStatus === 'pending') {
        throw new Error('Your Admin account registration is pending approval by the Super Admin. You will be notified via email once approved.');
      }
      if (userData.role === 'admin' && userData.adminStatus === 'rejected') {
        throw new Error('Your Admin account registration request was rejected by the Super Admin.');
      }

      // Try to sign in or create user in Firebase Auth
      let userCredential;
      try {
        try {
          userCredential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        } catch (authError: any) {
          if (authError.code === 'auth/user-not-found' || authError.code === 'auth/invalid-credential') {
            // Since password was already checked and is correct, create in Firebase Auth
            userCredential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
          } else {
            throw authError;
          }
        }
      } catch (authError: any) {
        if (authError.code === 'auth/operation-not-allowed') {
          console.warn('Firebase Auth: Email and Password provider is disabled. Falling back to secure Firestore validation.');
        } else {
          throw authError;
        }
      }

      // Create profile object
      const profile: UserProfile = {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        role: userData.role,
        isSuspended: userData.isSuspended,
        createdAt: userData.createdAt,
        emailNotificationsEnabled: userData.emailNotificationsEnabled !== false,
        phone: userData.phone || '',
        district: userData.district || '',
        bio: userData.bio || '',
        country: userData.country || 'Pakistan',
        provinceState: userData.provinceState || 'Gilgit-Baltistan',
        city: userData.city || userData.district || 'Gilgit',
        lastLogin: new Date().toISOString(),
      };

      // Update lastLogin in Firestore
      try {
        await updateDoc(doc(db, 'users', userData.id), {
          lastLogin: profile.lastLogin
        });
      } catch (err) {
        console.warn('Could not update lastLogin in database', err);
      }

      onLoginSuccess(profile);
      onClose();
    } catch (error: any) {
      console.error('Login error:', error);
      let msg = error.message || 'Verification failed. Try again.';
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        msg = 'Incorrect password or credentials. Please try again.';
      } else if (error.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      } else if (error.code === 'auth/user-disabled') {
        msg = 'This user account has been disabled.';
      } else if (error.code === 'auth/operation-not-allowed') {
        msg = 'Email and Password sign-in is not enabled on the server. Please contact support.';
      }
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper validations for registration form
  const validateEmail = (emailStr: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr);
  };

  const validatePhone = (phoneStr: string) => {
    const digitsOnly = phoneStr.replace(/\D/g, '');
    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
  };

  const validateDOB = (dobStr: string) => {
    if (!dobStr) return false;
    const birthDate = new Date(dobStr);
    const today = new Date();
    if (isNaN(birthDate.getTime())) return false;
    if (birthDate > today) return false;
    
    // Calculate age
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age >= 10 && age <= 100; // Between 10 and 100 years old
  };

  const handleNextStep1 = () => {
    if (!name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!email.trim() || !validateEmail(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Please enter your phone number.');
      return;
    }
    if (!validatePhone(phone.trim())) {
      setErrorMsg('Please enter a valid phone number (7 to 15 digits).');
      return;
    }
    if (!dob) {
      setErrorMsg('Please select your date of birth.');
      return;
    }
    if (!validateDOB(dob)) {
      setErrorMsg('Please enter a valid date of birth. You must be at least 10 years old.');
      return;
    }
    setErrorMsg(null);
    setRegisterStep(2);
  };

  const handleNextStep2 = () => {
    if (!country.trim()) {
      setErrorMsg('Please select your country.');
      return;
    }
    if (!provinceState.trim()) {
      setErrorMsg('Please select your province / state.');
      return;
    }
    if (!division.trim()) {
      setErrorMsg('Please select your division.');
      return;
    }
    if (!district.trim()) {
      setErrorMsg('Please select your district.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('Please select or specify your city / town.');
      return;
    }
    if (!residentialAddress.trim()) {
      setErrorMsg('Please enter your complete residential address.');
      return;
    }
    setErrorMsg(null);
    setRegisterStep(3);
  };

  const handleNextStep3 = () => {
    if (!password.trim() || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setErrorMsg(null);
    setRegisterStep(4);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setErrorMsg('Full Name is required.');
      return;
    }

    if (!email.trim() || !validateEmail(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!phone.trim() || !validatePhone(phone.trim())) {
      setErrorMsg('Please enter a valid phone number (7 to 15 digits).');
      return;
    }

    if (!dob || !validateDOB(dob)) {
      setErrorMsg('Please select a valid date of birth (you must be at least 10 years old).');
      return;
    }

    if (!country.trim() || !provinceState.trim() || !division.trim() || !district.trim() || !city.trim() || !residentialAddress.trim()) {
      setErrorMsg('Please complete all personal and address information fields.');
      return;
    }

    if (!password.trim() || password.length < 6) {
      setErrorMsg('Password should be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (!agreedToPolicies) {
      setErrorMsg('You must agree to the Terms, Privacy Policy, and Community Guidelines to register.');
      return;
    }

    setIsLoading(true);

    try {
      // Check if email already registered in Firestore (to prevent duplicate registrations)
      const q = query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase()));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        throw new Error('An account with this email already exists.');
      }

      // Create user in Firebase Auth
      let userId;
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        userId = userCredential.user.uid;
      } catch (authError: any) {
        if (authError.code === 'auth/operation-not-allowed') {
          console.warn('Firebase Auth: Email and Password provider is disabled. Using Firestore secure registration fallback.');
          userId = `user_${Date.now()}`;
        } else {
          throw authError;
        }
      }

      // Hashing password for security before storing in Firestore
      const hashedPassword = await sha256(password);

      const newUser = {
        id: userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashedPassword, // SECURED VIA SHA-256
        role: registeredRole,
        isSuspended: false,
        createdAt: new Date().toISOString(),
        emailNotificationsEnabled: true,
        adminStatus: registeredRole === 'admin' ? 'pending' : 'approved',
        phone: phone.trim(),
        dob: dob,
        gender: gender,
        country: country,
        provinceState: provinceState,
        division: division,
        district: district,
        city: city.trim(),
        residentialAddress: residentialAddress.trim(),
        lastLogin: new Date().toISOString(),
      };

      // Write to Firestore users
      await setDoc(doc(db, 'users', userId), newUser);

      setSuccessMsg('Account registered successfully! Please log in below.');
      handleTabChange('login');
      // Reset all form inputs to default values
      setPassword('');
      setConfirmPassword('');
      setName('');
      setEmail('');
      setPhone('');
      setDob('');
      setGender('Male');
      setCountry('Pakistan');
      setProvinceState('Gilgit-Baltistan');
      setDivision('Baltistan Division');
      setDistrict('Skardu');
      setCity('Skardu City');
      setResidentialAddress('');
      setAgreedToPolicies(false);
    } catch (error: any) {
      console.error('Registration error:', error);
      let msg = error.message || 'Registration failed.';
      if (error.code === 'auth/email-already-in-use') {
        msg = 'An account with this email already exists.';
      } else if (error.code === 'auth/weak-password') {
        msg = 'Password should be at least 6 characters.';
      } else if (error.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      } else if (error.code === 'auth/operation-not-allowed') {
        msg = 'Email and Password registration is not enabled on the server. Please contact support.';
      }
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email and new password.');
      return;
    }

    setIsLoading(true);

    try {
      // Find user
      const q = query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        throw new Error('No account found with this email.');
      }

      const userDoc = querySnapshot.docs[0];
      const userRef = doc(db, 'users', userDoc.id);

      // Securely hash the new password
      const hashedPassword = await sha256(password);

      // Update password
      await updateDoc(userRef, {
        password: hashedPassword, // SECURED VIA SHA-256
      });

      setSuccessMsg('Your security password has been updated in Firestore. Please log in.');
      handleTabChange('login');
      setPassword('');
    } catch (error: any) {
      setErrorMsg(error.message || 'Password update failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Determine if we should render as a standalone gate card or overlay modal
  const cardContent = (
    <motion.div
      id="auth-gate-card"
      className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-100 w-full flex flex-col max-w-md"
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* Header */}
      <div className="p-5 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-blue-400" />
          <div>
            <h3 className="font-extrabold text-sm font-sans">GB NEWS Auth Core</h3>
            <p className="text-[10px] text-slate-400 font-mono">Secure Access and Permissions Gateway</p>
          </div>
        </div>
        {!isGateMode && (
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 transition cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Modal body */}
      <div className="p-6 space-y-5">
        {/* Tabs */}
        <div className="flex border-b border-slate-100 text-xs">
          <button
            onClick={() => handleTabChange('login')}
            className={`flex-1 py-2 font-bold transition border-b-2 cursor-pointer ${
              activeTab === 'login' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-400'
            }`}
          >
            Log In
          </button>
          <button
            onClick={() => handleTabChange('register')}
            className={`flex-1 py-2 font-bold transition border-b-2 cursor-pointer ${
              activeTab === 'register' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-400'
            }`}
          >
            Register
          </button>
          <button
            onClick={() => handleTabChange('forgot')}
            className={`flex-1 py-2 font-bold transition border-b-2 cursor-pointer ${
              activeTab === 'forgot' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-400'
            }`}
          >
            Reset Pass
          </button>
        </div>

        {/* Messages alerts */}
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

        {/* Form */}
        <AnimatePresence mode="wait">
          {activeTab === 'login' && (
            <motion.form
              key="login-form"
              onSubmit={handleLogin}
              className="space-y-3.5 text-xs font-sans"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div>
                <label className="text-slate-600 font-bold block mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="Enter email address"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Account Password</label>
                <div className="relative">
                  <Key className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full bg-slate-900 text-white font-semibold py-2.5 rounded-xl hover:bg-slate-800 transition flex items-center justify-center gap-1.5 cursor-pointer"
                disabled={isLoading}
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Log In Securely'}
              </button>
            </motion.form>
          )}

          {activeTab === 'register' && (
            <motion.form
              key="register-form"
              onSubmit={handleRegister}
              className="space-y-3.5 text-xs font-sans"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {/* Step Indicators */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                  Step {registerStep} of 4
                </span>
                <div className="flex gap-1.5">
                  <span className={`w-2 h-2 rounded-full transition-colors ${registerStep >= 1 ? 'bg-blue-600' : 'bg-slate-200'}`} />
                  <span className={`w-2 h-2 rounded-full transition-colors ${registerStep >= 2 ? 'bg-blue-600' : 'bg-slate-200'}`} />
                  <span className={`w-2 h-2 rounded-full transition-colors ${registerStep >= 3 ? 'bg-blue-600' : 'bg-slate-200'}`} />
                  <span className={`w-2 h-2 rounded-full transition-colors ${registerStep >= 4 ? 'bg-blue-600' : 'bg-slate-200'}`} />
                </div>
              </div>

              {/* Step 1: Personal Information */}
              {registerStep === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Enter your full name"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        placeholder="Enter email address"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Phone Number</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        placeholder="e.g., +92 300 1234567"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-600 font-bold block mb-1">Date of Birth</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <input
                          type="date"
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400 cursor-pointer text-xs"
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-600 font-bold block mb-1">Gender</label>
                      <div className="relative">
                        <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                          value={gender}
                          onChange={(e) => setGender(e.target.value)}
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                          <option value="Prefer not to say">Prefer not to say</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextStep1}
                    className="w-full bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                  >
                    Next Step <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              )}

              {/* Step 2: Address Information */}
              {registerStep === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-3.5"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-600 font-bold block mb-1">Country</label>
                      <div className="relative">
                        <Globe className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                          value={country}
                          onChange={(e) => handleCountryChange(e.target.value)}
                        >
                          {Object.keys(COUNTRIES_DATA).map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-600 font-bold block mb-1">Province / State</label>
                      <div className="relative">
                        <Compass className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                          value={provinceState}
                          onChange={(e) => handleProvinceChange(e.target.value)}
                        >
                          {Object.keys((COUNTRIES_DATA as any)[country]?.provinces || {}).map((prov) => (
                            <option key={prov} value={prov}>{prov}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-600 font-bold block mb-1">Division</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                          value={division}
                          onChange={(e) => handleDivisionChange(e.target.value)}
                        >
                          {Object.keys((COUNTRIES_DATA as any)[country]?.provinces[provinceState]?.divisions || {}).map((div) => (
                            <option key={div} value={div}>{div}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-600 font-bold block mb-1">District</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <select
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                          value={district}
                          onChange={(e) => handleDistrictChange(e.target.value)}
                        >
                          {((COUNTRIES_DATA as any)[country]?.provinces[provinceState]?.divisions[division]?.districts || []).map((dist: string) => (
                            <option key={dist} value={dist}>{dist}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">City / Town</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <select
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      >
                        {((COUNTRIES_DATA as any)[country]?.provinces[provinceState]?.divisions[division]?.cities[district] || []).map((c: string) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Complete Residential Address</label>
                    <div className="relative">
                      <Home className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="House / Street / Area / Ward Address"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={residentialAddress}
                        onChange={(e) => setResidentialAddress(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRegisterStep(1)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer font-sans"
                    >
                      <ArrowLeft className="w-4 h-4" /> Go Back
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep2}
                      className="flex-1 bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                    >
                      Next Step <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Step 3: Passwords */}
              {registerStep === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Password</label>
                    <div className="relative">
                      <Key className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        placeholder="Create a strong password"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Confirm Password</label>
                    <div className="relative">
                      <Key className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        placeholder="Confirm password"
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRegisterStep(2)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer font-sans"
                    >
                      <ArrowLeft className="w-4 h-4" /> Go Back
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep3}
                      className="flex-1 bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                    >
                      Next Step <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Step 4: Role Selection and Register */}
              {registerStep === 4 && (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="text-slate-600 font-bold block mb-1">Account Role / Type</label>
                    <select
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition cursor-pointer"
                      value={registeredRole}
                      onChange={(e) => setRegisteredRole(e.target.value as 'user' | 'admin')}
                    >
                      <option value="user">✍️ Regular Contributor (Report district news)</option>
                      <option value="admin">🛡️ Regular Admin (Approve posts & AI URL Importer)</option>
                    </select>
                  </div>

                  <div className="border border-slate-100 bg-slate-50 rounded-xl p-3 max-h-24 overflow-y-auto text-[10px] text-slate-500 space-y-2">
                    <p className="font-bold text-slate-700 flex items-center gap-1"><FileText className="w-3 h-3 text-slate-400" /> 1. Terms & Conditions</p>
                    <p>Welcome to GB NEWS. By registering as a regular contributor or regular admin, you agree to post authentic and non-fictional local journalism, preserve source integrity, and comply with all regional and national media broadcasting guidelines.</p>
                    <p className="font-bold text-slate-700 flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-slate-400" /> 2. Privacy Policy</p>
                    <p>We take your privacy seriously. Your registration details, including your phone number and complete residential address, are securely stored inside cloud-provisioned Firestore instances and are used solely for identity verification and administrative review.</p>
                    <p className="font-bold text-slate-700 flex items-center gap-1"><Compass className="w-3 h-3 text-slate-400" /> 3. Community Guidelines</p>
                    <p>GB NEWS promotes respectful and factual community engagement. Harassment, spreading fake news, hate speech, or publishing unauthorized or plagiarized materials will lead to immediate account suspension.</p>
                  </div>

                  <label className="flex items-start gap-2 cursor-pointer select-none py-1.5">
                    <input
                      type="checkbox"
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      checked={agreedToPolicies}
                      onChange={(e) => setAgreedToPolicies(e.target.checked)}
                    />
                    <span className="text-[10px] text-slate-600 font-semibold leading-snug">
                      I have read and agree to the Terms & Conditions, Privacy Policy, and Community Guidelines.
                    </span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRegisterStep(3)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer font-sans"
                      disabled={isLoading}
                    >
                      <ArrowLeft className="w-4 h-4" /> Go Back
                    </button>
                    <button
                      type="submit"
                      className="flex-1 bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1.5 cursor-pointer font-sans disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isLoading || !agreedToPolicies}
                    >
                      {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : registeredRole === 'admin' ? 'Register Admin' : 'Register Contributor'}
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.form>
          )}

          {activeTab === 'forgot' && (
            <motion.form
              key="forgot-form"
              onSubmit={handlePasswordReset}
              className="space-y-3.5 text-xs font-sans"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <p className="text-[10px] text-slate-500 font-sans leading-normal">
                Reset your account password directly! Enter your email and desired new password below.
              </p>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="Enter email address"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">New Desired Password</label>
                <div className="relative">
                  <Key className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    placeholder="Create a new password"
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 pr-4 py-2.5 text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 transition placeholder-slate-400"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-500 transition flex items-center justify-center gap-1.5 cursor-pointer"
                disabled={isLoading}
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Override Password'}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );

  if (isGateMode) {
    return cardContent;
  }

  return (
    <div id="auth-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      {cardContent}
    </div>
  );
}
