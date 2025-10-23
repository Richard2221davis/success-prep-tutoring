import React, { useState, useEffect, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, serverTimestamp, setLogLevel } from 'firebase/firestore';

// ===============================================================
// --- FIREBASE PRODUCTION CONFIGURATION (STEP 2: KEYS INTEGRATED) ---
// ===============================================================
// These are the actual keys from your Firebase project:
const PRODUCTION_APP_ID = "success-prep-tutoring"; 
const PRODUCTION_FIREBASE_CONFIG = {
    apiKey: "AIzaSyBBF0OgIOQnTWcE_jqgz9uetY2nhJX0rG0",
    authDomain: "success-prep-tutoring.firebaseapp.com",
    projectId: "success-prep-tutoring",
    storageBucket: "success-prep-tutoring.firebasestorage.app",
    messagingSenderId: "600400833715",
    appId: "1:600400833715:web:203abbcc29aa17e07154c6",
    measurementId: "G-RB0NTV53PT"
};
// ===============================================================

// --- Setup Variables ---
const appId = PRODUCTION_APP_ID;
const firebaseConfig = PRODUCTION_FIREBASE_CONFIG;
// Since we are deploying, we do not use the sandbox's initialAuthToken
const initialAuthToken = null; 

// Configure Tailwind for the pastel, friendly theme
const tailwindConfig = {
    theme: {
        extend: {
            colors: {
                'primary': '#ec4899', // Friendly Pink
                'secondary': '#06b6d4', // Vibrant Cyan
                'accent': '#f97316', // Orange for emphasis
                'bg-light': '#fff7ed', // Creamy background
                'text-dark': '#1e293b', // Slate 800
                'card-bg': '#fefce8', // Lighter cream for cards
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
            },
        }
    }
};

// Apply Tailwind configuration
if (typeof window !== 'undefined' && window.tailwind) {
    window.tailwind.config = tailwindConfig;
}

// Helper function to show notifications instead of alert()
const Notification = ({ message, type, onClose }) => {
    if (!message) return null;
    
    const baseClasses = "fixed top-4 right-4 p-4 rounded-lg shadow-xl z-[100] transition-transform duration-500 transform";
    const colorClasses = type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white';

    return (
        <div className={`${baseClasses} ${colorClasses} translate-y-0`}>
            <div className="flex justify-between items-start">
                <span>{message}</span>
                <button onClick={onClose} className="ml-4 font-bold">
                    &times;
                </button>
            </div>
        </div>
    );
};

// --- Custom Hook for Firebase Initialization ---
const useFirebase = () => {
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [userId, setUserId] = useState(null);
    const [user, setUser] = useState(null); // Full user object
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        setLogLevel('debug');

        try {
            const app = initializeApp(firebaseConfig);
            const firestoreDb = getFirestore(app);
            const authService = getAuth(app);
            
            setDb(firestoreDb);
            setAuth(authService);

            const unsubscribe = onAuthStateChanged(authService, async (authUser) => {
                if (authUser) {
                    setUserId(authUser.uid);
                    setUser(authUser);
                    setIsLoading(false);
                } else {
                    try {
                        // In a production environment, we sign in anonymously for simplicity
                        // to get a persistent user ID for storing form data.
                        await signInAnonymously(authService);
                    } catch (error) {
                        console.error("Firebase Auth Error:", error);
                        setIsLoading(false);
                    }
                }
            });

            return () => unsubscribe();
        } catch (error) {
            console.error("Firebase Initialization Failed:", error);
            setIsLoading(false);
        }
    }, []);

    const handleSignOut = useCallback(async () => {
        if (auth) {
            await signOut(auth);
            // After signing out, sign back in anonymously to maintain an active session for forms
            await signInAnonymously(auth);
        }
    }, [auth]);


    return { db, auth, userId, user, isLoading, handleSignOut };
};


// --- Booking Form Component (Used on 'Book Session' Page) ---
const subjects = [
    "Mathematics (All Levels)",
    "Reading & Comprehension",
    "Science (Primary & Secondary)",
    "PEP Help (Primary Exit Profile)",
    "CXC/CESEC Help (Caribbean Examinations Council)"
];

const BookingForm = ({ db, userId }) => {
    const [formData, setFormData] = useState({ name: '', email: '', subject: subjects[0], message: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [notification, setNotification] = useState({ message: '', type: '' });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleCloseNotification = () => setNotification({ message: '', type: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!db || !userId) {
            setNotification({ message: 'Error: Database connection not ready. Please try again.', type: 'error' });
            return;
        }

        setIsSubmitting(true);
        handleCloseNotification();

        // Save inquiry as public data
        // NOTE: In production, the path will use your PRODUCTION_APP_ID
        const collectionPath = `/artifacts/${appId}/public/data/bookings`;

        try {
            const bookingRef = collection(db, collectionPath);
            await addDoc(bookingRef, {
                ...formData,
                userId: userId,
                type: 'Booking Inquiry',
                timestamp: serverTimestamp(),
            });
            
            setNotification({ message: 'Success! Your booking inquiry has been sent.', type: 'success' });
            setFormData({ name: '', email: '', subject: subjects[0], message: '' });

        } catch (error) {
            console.error("Error submitting booking:", error);
            setNotification({ message: `Failed to submit inquiry: ${error.message}`, type: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-card-bg p-8 md:p-12 rounded-2xl shadow-2xl border-b-4 border-primary/70 max-w-2xl mx-auto">
            <h2 className="text-4xl font-extrabold text-primary mb-2 text-center">Book Your First Session</h2>
            <p className="text-center text-text-dark/70 mb-8">Ready to see results? Fill out the form below to secure your personalized tutoring time. We will contact you within 24 hours.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <input
                        type="text"
                        name="name"
                        placeholder="Your Full Name (Parent/Guardian)"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full p-3 rounded-lg bg-white border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                        required
                    />
                </div>
                <div>
                    <input
                        type="email"
                        name="email"
                        placeholder="Your Best Contact Email"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full p-3 rounded-lg bg-white border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                        required
                    />
                </div>
                <div>
                    <select
                        name="subject"
                        value={formData.subject}
                        onChange={handleChange}
                        className="w-full p-3 rounded-lg bg-white border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                        required
                    >
                        {subjects.map(sub => (
                            <option key={sub} value={sub}>{sub}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <textarea
                        name="message"
                        placeholder="Student's Grade Level, Specific struggles, and desired session days/times."
                        rows="5"
                        value={formData.message}
                        onChange={handleChange}
                        className="w-full p-3 rounded-lg bg-white border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                        required
                    ></textarea>
                </div>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full px-6 py-3 text-xl font-bold text-white bg-accent rounded-xl hover:bg-orange-600 transition duration-300 transform hover:scale-[1.02] shadow-xl shadow-accent/50 disabled:bg-gray-400"
                >
                    {isSubmitting ? 'Submitting Request...' : 'Secure Your Spot!'}
                </button>
            </form>
            <Notification message={notification.message} type={notification.type} onClose={handleCloseNotification} />
        </div>
    );
};

// --- Contact Form Component (Used on 'Contact Me' Page) ---
const ContactMeForm = ({ db, userId }) => {
    const [formData, setFormData] = useState({ name: '', email: '', message: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [notification, setNotification] = useState({ message: '', type: '' });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleCloseNotification = () => setNotification({ message: '', type: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!db || !userId) {
            setNotification({ message: 'Error: Database connection not ready. Please try again.', type: 'error' });
            return;
        }

        setIsSubmitting(true);
        handleCloseNotification();

        // Save general contact inquiry as public data
        const collectionPath = `/artifacts/${appId}/public/data/contact_inquiries`;

        try {
            const contactRef = collection(db, collectionPath);
            await addDoc(contactRef, {
                ...formData,
                userId: userId,
                type: 'General Contact',
                timestamp: serverTimestamp(),
            });
            
            setNotification({ message: 'Success! Your message has been sent.', type: 'success' });
            setFormData({ name: '', email: '', message: '' });

        } catch (error) {
            console.error("Error submitting contact form:", error);
            setNotification({ message: `Failed to send message: ${error.message}`, type: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-lg mx-auto border-t-4 border-secondary">
            <h3 className="text-2xl font-bold text-secondary mb-4">Send a Quick Message</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
                <input
                    type="text"
                    name="name"
                    placeholder="Your Name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full p-3 rounded-lg bg-gray-50 border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                    required
                />
                <input
                    type="email"
                    name="email"
                    placeholder="Your Email"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full p-3 rounded-lg bg-gray-50 border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                    required
                />
                <textarea
                    name="message"
                    placeholder="Your question or comment..."
                    rows="3"
                    value={formData.message}
                    onChange={handleChange}
                    className="w-full p-3 rounded-lg bg-gray-50 border border-gray-300 focus:ring-secondary focus:border-secondary transition text-text-dark"
                    required
                ></textarea>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full px-6 py-3 font-semibold text-white bg-secondary rounded-lg hover:bg-cyan-600 transition duration-300 disabled:bg-gray-400"
                >
                    {isSubmitting ? 'Sending...' : 'Send Message'}
                </button>
            </form>
            <Notification message={notification.message} type={notification.type} onClose={handleCloseNotification} />
        </div>
    );
};

// --- Page Components ---

const HomePage = ({ setCurrentPage }) => (
    <div className="text-center py-20 bg-primary/10 rounded-b-3xl">
        <div className="max-w-4xl mx-auto px-4">
            <h1 className="text-5xl md:text-6xl font-extrabold text-primary mb-6">
                Unlocking Your Child's <span className="text-accent">Full Potential</span>
            </h1>
            <p className="text-xl text-text-dark/90 mb-8">
                I'm an experienced, dedicated teacher specializing in building student **confidence** and driving **grade improvement** in core subjects.
            </p>
            <button 
                onClick={() => setCurrentPage('Book Session')}
                className="inline-block px-10 py-4 text-lg font-semibold text-white bg-accent rounded-full shadow-lg shadow-accent/40 hover:bg-orange-600 transition duration-300 transform hover:scale-105"
            >
                Start Succeeding Today!
            </button>
        </div>
        
        {/* Value Propositions */}
        <div className="max-w-6xl mx-auto mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 px-4">
            <FeatureCard title="Personalized Plans" icon="🧠" description="Every session is tailored to the student's unique learning style and pace, ensuring maximum retention." />
            <FeatureCard title="Proven Results" icon="📈" description="Focus on foundational knowledge and exam techniques to consistently improve scores in Math, Reading, and Science." />
            <FeatureCard title="Flexible Learning" icon="💻" description="Choose between convenient online sessions or in-person teaching available right in the Kingston area." />
        </div>
    </div>
);

const FeatureCard = ({ title, icon, description }) => (
    <div className="bg-card-bg p-6 rounded-xl shadow-lg border border-gray-200 text-left">
        <div className="text-4xl mb-3">{icon}</div>
        <h3 className="text-xl font-bold text-text-dark mb-2">{title}</h3>
        <p className="text-text-dark/70 text-sm">{description}</p>
    </div>
);

const ServicesPage = () => (
    <div className="max-w-5xl mx-auto py-16 px-4">
        <h2 className="text-4xl font-extrabold text-text-dark text-center mb-12">Our Specialized Tutoring Services</h2>

        <div className="space-y-12">
            
            {/* Subject Area 1: Mathematics */}
            <ServiceBlock title="Mathematics (Primary to Secondary)" iconColor="text-primary" iconPath="M9 12h6m-3-6v12m4.5-9v-1a2 2 0 00-2-2h-10a2 2 0 00-2 2v1m14 0a2 2 0 012 2v10a2 2 0 01-2 2h-10a2 2 0 01-2-2v-10a2 2 0 012-2h10z" details={[
                "Arithmetic, Algebra, Geometry, and Trigonometry fundamentals.",
                "Focus on conceptual clarity over rote memorization.",
                "Suitable for all levels seeking to overcome math anxiety and build mastery."
            ]} />
            
            {/* Subject Area 2: Reading & Comprehension */}
            <ServiceBlock title="Reading & Comprehension" iconColor="text-secondary" iconPath="M12 6.253v13m0-13C10.832 5.466 9.563 5 8 5a2.5 2.5 0 00-2.5 2.5c0 1.25.75 2.3 1.875 2.75M12 6.253C13.168 5.466 14.437 5 16 5a2.5 2.5 0 012.5 2.5c0 1.25-.75 2.3-1.875 2.75M10 12h4m-4 4h4" details={[
                "Decoding skills, fluency, and vocabulary expansion.",
                "Critical reading and effective comprehension strategies for essays and reports.",
                "Targeted work for students struggling with literacy and retention."
            ]} />

            {/* Subject Area 3: Science */}
            <ServiceBlock title="Science (Primary & Secondary)" iconColor="text-accent" iconPath="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4 4 0 003 15z" details={[
                "Biology, Chemistry, and Physics introductions for secondary students.",
                "Interactive lessons for primary science concepts and hands-on understanding.",
                "Preparation for lab reports and scientific reasoning."
            ]} />
            
            {/* Exam Prep Block */}
            <div className="bg-primary/10 p-8 rounded-xl border-l-8 border-primary shadow-inner">
                <h3 className="text-3xl font-bold text-primary mb-4">Dedicated Exam Preparation</h3>
                <p className="text-lg text-text-dark/80 mb-4">
                    Specialized coaching is **Available** for critical regional examinations:
                </p>
                <ul className="list-disc list-inside space-y-2 text-text-dark/70 ml-4">
                    <li>**PEP Help (Primary Exit Profile):** Focused review of the curriculum, simulated exams, and time management skills.</li>
                    <li>**CXC/CESEC Help:** Subject-specific tutoring and strategy sessions to master the syllabus and achieve passing grades.</li>
                </ul>
            </div>
        </div>
    </div>
);

const ServiceBlock = ({ title, iconColor, iconPath, details }) => (
    <div className="md:flex md:space-x-8 bg-white p-6 rounded-xl shadow-lg border-l-4 border-gray-300 hover:border-l-4 hover:border-primary transition duration-300">
        <div className="flex-shrink-0 mb-4 md:mb-0">
            <svg className={`w-10 h-10 ${iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={iconPath}></path></svg>
        </div>
        <div>
            <h3 className="text-2xl font-bold text-text-dark mb-3">{title}</h3>
            <ul className="list-disc list-inside space-y-2 text-text-dark/70 ml-4">
                {details.map((detail, index) => <li key={index}>{detail}</li>)}
            </ul>
        </div>
    </div>
);


const ContactMePage = ({ db, userId }) => (
    <div className="max-w-5xl mx-auto py-16 px-4">
        <h2 className="text-4xl font-extrabold text-text-dark text-center mb-12">Get In Touch</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            
            {/* Contact Details Column */}
            <div className="bg-card-bg p-8 rounded-xl shadow-xl space-y-6">
                <h3 className="text-2xl font-bold text-primary mb-4">Direct Contact Information</h3>
                
                <div className="flex items-center space-x-4">
                    <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-10a2 2 0 01-2-2v-10z"></path></svg>
                    <div>
                        <p className="font-semibold">Phone (Call/WhatsApp)</p>
                        <a href="tel:8763345134" className="text-text-dark hover:text-secondary">876-334-5134</a>
                    </div>
                </div>

                <div className="flex items-center space-x-4">
                    <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m-2 4v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7"></path></svg>
                    <div>
                        <p className="font-semibold">Email Address</p>
                        <a href="mailto:kelishakelly6@gmail.com" className="text-text-dark hover:text-secondary">kelishakelly6@gmail.com</a>
                    </div>
                </div>

                <div className="flex items-center space-x-4">
                    <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                    <div>
                        <p className="font-semibold">Location</p>
                        <p className="text-text-dark/70">Available in **Kingston** or **Online**</p>
                    </div>
                </div>
                
                <p className="pt-4 text-text-dark/70 text-sm">
                    We prioritize quick responses! Expect a reply to your email or message within 24 hours.
                </p>
            </div>
            
            {/* Contact Form Column */}
            <ContactMeForm db={db} userId={userId} />

        </div>
    </div>
);

const UserStatusPage = ({ userId, handleSignOut }) => (
    <div className="max-w-3xl mx-auto py-16 px-4 text-center">
        <h2 className="text-4xl font-extrabold text-text-dark mb-4">Your Session Status</h2>
        <p className="text-lg text-text-dark/70 mb-12">
            This page shows the status of your current, private session in this application. For this environment, your identity is secured through a unique, anonymous ID.
        </p>

        <div className="bg-white p-10 rounded-2xl shadow-2xl border-t-4 border-secondary/70 inline-block text-left">
            <h3 className="text-2xl font-bold text-secondary mb-4">Current User ID</h3>
            <div className="bg-gray-100 p-4 rounded-lg font-mono break-all text-sm mb-6">
                **{userId}**
            </div>
            
            <p className="text-text-dark/70 mb-6">
                This ID ensures your booking inquiries and messages are kept separate and secure from other users. You are currently logged into an anonymous session.
            </p>

            <button 
                onClick={handleSignOut} 
                className="w-full px-6 py-3 font-semibold text-white bg-primary rounded-lg hover:bg-pink-600 transition duration-300"
            >
                Sign Out & Start New Session
            </button>
        </div>
        
        <p className="text-sm text-gray-500 mt-8">
            *In a full-scale commercial application, this page would include options for email/password sign-up and password management.*
        </p>
    </div>
);


// --- Main App Component ---
export default function App() {
    const { db, userId, isLoading, handleSignOut } = useFirebase();
    const [currentPage, setCurrentPage] = useState('Home');

    const navItems = [
        { name: 'Home', page: 'Home' },
        { name: 'Services', page: 'Services' },
        { name: 'Book Session', page: 'Book Session' },
        { name: 'Contact Me', page: 'Contact Me' },
        { name: 'User Status', page: 'User Status' }, // Renamed from Signup/Login
    ];

    const renderPage = () => {
        switch (currentPage) {
            case 'Home':
                return <HomePage setCurrentPage={setCurrentPage} />;
            case 'Services':
                return <ServicesPage />;
            case 'Book Session':
                return <BookingForm db={db} userId={userId} />;
            case 'Contact Me':
                return <ContactMePage db={db} userId={userId} />;
            case 'User Status':
                return <UserStatusPage userId={userId} handleSignOut={handleSignOut} />;
            default:
                return <HomePage setCurrentPage={setCurrentPage} />;
        }
    };
    
    // Function to handle smooth navigation click
    const handleNavClick = (page) => {
        setCurrentPage(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-bg-light">
                <div className="text-xl text-primary font-semibold animate-pulse">
                    Loading Application & Authenticating...
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-bg-light text-text-dark font-sans">
            <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm shadow-md">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <button onClick={() => handleNavClick('Home')} className="text-2xl font-extrabold text-primary hover:opacity-80 transition">
                        Success Prep Tutoring
                    </button>
                    
                    <nav className="hidden md:flex space-x-6 items-center">
                        {navItems.map((item) => (
                            <button
                                key={item.page}
                                onClick={() => handleNavClick(item.page)}
                                className={`font-medium transition duration-300 ${currentPage === item.page 
                                    ? 'text-accent border-b-2 border-accent font-bold' 
                                    : 'text-text-dark hover:text-primary'}`}
                            >
                                {item.name}
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center space-x-4">
                        <span className="hidden sm:inline text-xs text-gray-500 truncate" title={`Current User ID: ${userId}`}>
                            ID: {userId.substring(0, 8)}...
                        </span>
                        <button 
                            onClick={() => handleNavClick('Book Session')} 
                            className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-pink-600 transition duration-300 shadow-md hidden sm:block"
                        >
                            Book Now
                        </button>
                    </div>
                    
                    {/* Mobile Menu Icon (Placeholder for dropdown logic) */}
                    <button className="md:hidden p-2 rounded-md hover:bg-gray-200 transition duration-300">
                        <svg className="w-6 h-6 text-text-dark" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7"></path></svg>
                    </button>
                </div>
            </header>

            <main className="min-h-[70vh]">
                {/* Render the current page content */}
                <div className="max-w-7xl mx-auto">
                    {renderPage()}
                </div>
            </main>

            {/* Footer */}
            <footer className="mt-16 py-8 border-t border-gray-300 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-gray-500">
                    <p className="mb-2 text-text-dark font-semibold">&copy; 2025 Success Prep Tutoring. All rights reserved.</p>
                    <p className="text-sm">
                        Contact: <a href="tel:8763345134" className="text-primary hover:underline">876-334-5134</a> | Email: <a href="mailto:kelishakelly6@gmail.com" className="text-primary hover:underline">kelishakelly6@gmail.com</a>
                    </p>
                </div>
            </footer>
        </div>
    );
}
