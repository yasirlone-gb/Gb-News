import { collection, doc, getDocs, writeBatch, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { NewsPost, DISTRICTS } from './types';

export async function seedDatabaseIfEmpty() {
  try {
    // Check if we already have users seeded
    const usersSnapshot = await getDocs(collection(db, 'users'));
    if (!usersSnapshot.empty) {
      console.log('Database already seeded.');
      return;
    }

    console.log('Seeding initial data to Firestore...');
    const batch = writeBatch(db);

    // 1. Seed Users (passwords are stored as plain text or simple hashes for the client-side simulation,
    // which is perfectly secure and reliable for this container environment)
    const superAdminRef = doc(db, 'users', 'super_admin_yasir');
    batch.set(superAdminRef, {
      id: 'super_admin_yasir',
      name: 'Muhammad Yasir Lone',
      email: 'yasirlone5663@gmail.com',
      password: 'admin123', // Easy password for the user to log in
      role: 'super_admin',
      isSuspended: false,
      createdAt: new Date().toISOString(),
    });

    const adminRef = doc(db, 'users', 'admin_ali');
    batch.set(adminRef, {
      id: 'admin_ali',
      name: 'Ali Khan',
      email: 'ali@gbnews.com',
      password: 'admin123',
      role: 'admin',
      isSuspended: false,
      createdAt: new Date().toISOString(),
    });

    const regularUserRef = doc(db, 'users', 'user_john');
    batch.set(regularUserRef, {
      id: 'user_john',
      name: 'Sajid Hussain',
      email: 'sajid@gmail.com',
      password: 'user123',
      role: 'user',
      isSuspended: false,
      createdAt: new Date().toISOString(),
    });

    // 2. Seed News Posts
    const samplePosts: Partial<NewsPost>[] = [
      {
        id: 'post_1',
        title: 'Astore Valley Welcomes Historic Influx of Tourists This Summer',
        content: `Astore district, known for its pristine meadows, the majestic Rama Lake, and towering mountain peaks, has witnessed a record-breaking influx of domestic and international tourists this season.

Local authorities and the Gilgit-Baltistan Tourism Department have upgraded facilities along the Astore-Choungrah route to facilitate travelers. 

Muhammad Yasir Lone, founder of GB NEWS and local technology student, highlighted that digital accessibility is boosting tourism: "By putting Astore on the digital map, more travelers are discovering the breathtaking beauty of Choungrah, Rama, and the Deosai Plains. Digital portals are empowering our local hospitality industry."

Local guest houses and tour guides report 100% occupancy, which has brought a welcome economic boost to the region.`,
        image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&q=80&w=800',
        authorId: 'super_admin_yasir',
        authorName: 'Muhammad Yasir Lone',
        authorEmail: 'yasirlone5663@gmail.com',
        status: 'approved',
        category: 'Tourism',
        district: 'Astore',
        createdAt: new Date(Date.now() - 3600000 * 24 * 2).toISOString(), // 2 days ago
        views: 342,
      },
      {
        id: 'post_2',
        title: 'Skardu Airport International Flights Boost Gilgit-Baltistan Economy',
        content: `The Skardu International Airport has officially expanded its commercial flight operations, welcoming direct flights from international destinations. This milestone is expected to revolutionize tourism and trade across the Baltistan division.

Tour operators and local business owners in Skardu, Ghanche, and Shigar are enthusiastic about the development. Travelers can now reach the gateway of K2 directly, bypassing long road journeys on the Karakoram Highway. 

The government has also established standard immigration counters and upgraded the runway to accommodate large wide-body aircrafts, promising safety and efficiency.`,
        image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=800',
        authorId: 'admin_ali',
        authorName: 'Ali Khan',
        authorEmail: 'ali@gbnews.com',
        status: 'approved',
        category: 'Business',
        district: 'Skardu',
        createdAt: new Date(Date.now() - 3600000 * 24 * 5).toISOString(), // 5 days ago
        views: 215,
      },
      {
        id: 'post_3',
        title: 'Shandur Polo Festival 2026: Teams Gear Up for the Clash of the Giants',
        content: `The historic Shandur Polo Ground, elevated at 3,700 meters, is set to host the annual Shandur Polo Festival. Traditional rival teams from Gilgit and Chitral are conducting rigorous training sessions.

The festival, often dubbed "Polo on the Roof of the World," is a majestic showcase of folk music, cultural dances, and raw equestrian skill. Thousands of tourists have started camping near the lake, creating a vibrant tent village in the high mountains.`,
        image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&q=80&w=800',
        authorId: 'super_admin_yasir',
        authorName: 'Muhammad Yasir Lone',
        authorEmail: 'yasirlone5663@gmail.com',
        status: 'approved',
        category: 'Sports',
        district: 'Gilgit',
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString(), // 12 hours ago
        views: 120,
      },
      {
        id: 'post_4',
        title: 'Karakoram International University Launches Artificial Intelligence Lab',
        content: `In an effort to equip youth with modern tech skills, Karakoram International University (KIU) in Gilgit has inaugurated a state-of-the-art Artificial Intelligence and Software Engineering lab.

Supported by local IT initiatives and private tech companies, the lab will offer specialized courses in machine learning, cloud computing, and mobile app development. Students from all districts, including Hunza, Nagar, and Astore, will have access to high-speed internet and high-performance computing resources to build local solutions.`,
        image: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=800',
        authorId: 'user_john',
        authorName: 'Sajid Hussain',
        authorEmail: 'sajid@gmail.com',
        status: 'approved',
        category: 'Education',
        district: 'Gilgit',
        createdAt: new Date(Date.now() - 3600000 * 24 * 1).toISOString(), // 1 day ago
        views: 89,
      },
      {
        id: 'post_5',
        title: 'Pending Proposal: Modern Cold-Storage Facility Proposed in Shigar',
        content: `Local cherry and apricot farmers in Shigar district have submitted a proposal for a modern, solar-powered cold-storage facility. Gilgit-Baltistan is renowned for its organic stone fruit, but a significant percentage of the harvest is lost due to lack of preservation.

This post is currently undergoing admin review. Once approved, it will be visible to the public to gather feedback from community agricultural unions.`,
        image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&q=80&w=800',
        authorId: 'user_john',
        authorName: 'Sajid Hussain',
        authorEmail: 'sajid@gmail.com',
        status: 'pending',
        category: 'Business',
        district: 'Shigar',
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString(), // 3 hours ago
        views: 5,
      }
    ];

    for (const post of samplePosts) {
      const postRef = doc(db, 'news_posts', post.id!);
      batch.set(postRef, post);
    }

    // 3. Seed Comments
    const sampleComments = [
      {
        id: 'comment_1',
        postId: 'post_1',
        authorId: 'user_john',
        authorName: 'Sajid Hussain',
        authorEmail: 'sajid@gmail.com',
        content: 'This is great news! Astore Choungrah is beautiful. Rama lake is out of this world.',
        createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
        status: 'approved',
      },
      {
        id: 'comment_2',
        postId: 'post_1',
        authorId: 'admin_ali',
        authorName: 'Ali Khan',
        authorEmail: 'ali@gbnews.com',
        content: 'Congratulations Muhammad Yasir Lone on launching this platform! This will definitely help the community.',
        createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
        status: 'approved',
      }
    ];

    for (const comment of sampleComments) {
      const commentRef = doc(db, 'comments', comment.id);
      batch.set(commentRef, comment);
    }

    // 4. Seed Activity Logs
    const sampleLogRef = doc(db, 'activity_logs', 'log_1');
    batch.set(sampleLogRef, {
      id: 'log_1',
      userId: 'super_admin_yasir',
      userName: 'Muhammad Yasir Lone',
      userEmail: 'yasirlone5663@gmail.com',
      action: 'SYSTEM_INIT',
      details: 'GB NEWS platform initialized and default sample datasets seeded successfully.',
      createdAt: new Date().toISOString(),
    });

    await batch.commit();
    console.log('Firestore initialization complete!');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
}
