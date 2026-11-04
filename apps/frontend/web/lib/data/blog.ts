/* ------------------------------------------------------------------
   Blog content from https://www.orlandowalters.com/blog

   Titles, dates and slugs are taken from the original site. Two articles
   carry their full body text; the remaining nine are listed with their
   real metadata and link out to the original article rather than having
   body copy invented for them.
   ------------------------------------------------------------------ */

export type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "quote"; text: string };

export type Post = {
  slug: string;
  title: string;
  subtitle?: string;
  excerpt: string;
  date: string;
  isoDate: string;
  category: string;
  author: string;
  readingMinutes: number;
  /** Full text where captured from the original site; null otherwise. */
  body: Block[] | null;
  /** Canonical article on orlandowalters.com, when the URL is known. */
  sourceUrl?: string;
};

export const BLOG_CATEGORIES = [
  "All",
  "Concierge Care",
  "Back & Sciatica",
  "Knee",
  "Neck",
  "Core & Exercise",
  "Wellness",
];

const SITE = "https://www.orlandowalters.com";

export const POSTS: Post[] = [
  {
    slug: "the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it",
    title: "The Importance of Investing in Your Health",
    subtitle: "Why Concierge Physical Therapy is Worth It",
    excerpt:
      "Investing in your health is one of the most important decisions you can make. Here is what concierge physical therapy actually offers, and why it is worth it.",
    date: "September 3, 2024",
    isoDate: "2024-09-03",
    category: "Concierge Care",
    author: "Dr. Orlando Walters",
    readingMinutes: 8,
    sourceUrl: `${SITE}/the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it`,
    body: [
      { type: "h2", text: "Why Concierge Physical Therapy is Worth It" },
      {
        type: "p",
        text: "In today's fast-paced world, it's easy to prioritize work, family, and other responsibilities over our own health. However, investing in your health is one of the most important decisions you can make for your overall well-being and quality of life. Concierge physical therapy, a personalized and convenient approach to physical therapy, offers a unique opportunity to prioritize your health in a way that fits seamlessly into your busy lifestyle. In this article, we will explore the long-term benefits and value of investing in concierge physical therapy and how it can lead to improved well-being and quality of life.",
      },
      { type: "h2", text: "The Concept of Concierge Physical Therapy" },
      {
        type: "p",
        text: "Concierge physical therapy is a tailored healthcare service that provides one-on-one physical therapy sessions at a time and location that is convenient for the client. This can include home visits, office visits, or any other preferred location. The individualized attention and customized treatment plans set concierge physical therapy apart from traditional physical therapy practices.",
      },
      { type: "h2", text: "Long-Term Benefits of Prioritizing Your Health" },
      {
        type: "p",
        text: "Investing in your health through concierge physical therapy offers numerous long-term benefits that extend far beyond immediate pain relief and injury recovery. Here are some of the key advantages:",
      },
      { type: "h3", text: "1. Preventing Future Injuries" },
      {
        type: "p",
        text: "One of the primary goals of physical therapy is to prevent future injuries by addressing the root causes of pain and dysfunction. Concierge physical therapists conduct comprehensive assessments to identify potential risk factors and develop personalized exercise and rehabilitation programs to mitigate these risks. By focusing on injury prevention, you can enjoy a more active and pain-free lifestyle in the long run.",
      },
      { type: "h3", text: "2. Enhancing Functional Mobility" },
      {
        type: "p",
        text: "Functional mobility is essential for performing daily activities with ease and confidence. Whether it's bending, lifting, walking, or reaching, maintaining optimal mobility is crucial for overall well-being. Concierge physical therapy focuses on improving functional mobility through targeted exercises and stretches, allowing you to move more freely and confidently in your everyday life.",
      },
      { type: "h3", text: "3. Managing Chronic Conditions" },
      {
        type: "p",
        text: "Chronic conditions such as arthritis, back pain, and diabetes can significantly impact quality of life. Concierge physical therapy provides ongoing support and personalized treatment plans to manage and alleviate the symptoms of chronic conditions. By addressing pain, improving strength, and promoting better movement patterns, physical therapy can help you maintain a higher quality of life despite chronic health issues.",
      },
      { type: "h3", text: "4. Improving Posture and Alignment" },
      {
        type: "p",
        text: "Poor posture and alignment can lead to various musculoskeletal issues, including neck pain, back pain, and headaches. Concierge physical therapists provide expert guidance on proper posture and body mechanics, helping you achieve and maintain optimal alignment. Improved posture not only reduces pain but also enhances overall physical appearance and self-confidence.",
      },
      { type: "h3", text: "5. Boosting Mental Health" },
      {
        type: "p",
        text: "Physical and mental health are closely interconnected. Regular physical activity and personalized care can have a positive impact on mental well-being. Concierge physical therapy offers a supportive and stress-free environment where you can focus on your health without the distractions and stressors of a busy clinic. The personalized attention and progress you make during sessions can boost your mood, reduce anxiety, and improve overall mental health.",
      },
      { type: "h2", text: "The Value of Concierge Physical Therapy" },
      {
        type: "p",
        text: "While the cost of concierge physical therapy may be higher than traditional physical therapy, the value it provides makes it a worthwhile investment. Here are some of the key reasons why concierge physical therapy is worth the investment:",
      },
      { type: "h3", text: "1. Personalized and Individualized Care" },
      {
        type: "p",
        text: "Concierge physical therapy offers a level of personalized and individualized care that is unmatched by traditional physical therapy practices. The one-on-one attention allows the therapist to fully understand your unique needs, goals, and challenges, and develop a customized treatment plan that maximizes your progress. This personalized approach ensures that you receive the highest quality of care tailored specifically to you.",
      },
      { type: "h3", text: "2. Convenience and Flexibility" },
      {
        type: "p",
        text: "One of the biggest barriers to receiving consistent physical therapy is the inconvenience of commuting to a clinic and fitting appointments into a busy schedule. Concierge physical therapy eliminates this barrier by providing care at a time and location that is convenient for you. This flexibility allows you to prioritize your health without sacrificing other important aspects of your life.",
      },
      { type: "h3", text: "3. Comprehensive Assessments and Holistic Care" },
      {
        type: "p",
        text: "Concierge physical therapists take a holistic approach to care, conducting comprehensive assessments that consider your lifestyle, work environment, and daily activities. This thorough understanding allows them to identify underlying issues and develop strategies to address them. The holistic approach ensures that all aspects of your health and well-being are considered in your treatment plan.",
      },
      { type: "h3", text: "4. Enhanced Outcomes and Faster Recovery" },
      {
        type: "p",
        text: "Research has shown that personalized and consistent care can lead to better outcomes and faster recovery times. With the dedicated attention and customized treatment plans offered by concierge physical therapy, you are likely to experience more significant improvements in your condition. The personalized approach ensures that treatment is adjusted as needed based on your progress, leading to more efficient and effective recovery.",
      },
      { type: "h3", text: "5. Long-Term Health and Wellness" },
      {
        type: "p",
        text: "Investing in concierge physical therapy is an investment in your long-term health and wellness. The benefits of improved mobility, pain relief, injury prevention, and enhanced mental health extend far beyond immediate results. By prioritizing your health now, you can enjoy a higher quality of life, increased independence, and reduced healthcare costs in the future.",
      },
      { type: "h2", text: "Conclusion" },
      {
        type: "p",
        text: "Investing in your health through concierge physical therapy is a decision that can have a profound and lasting impact on your well-being and quality of life. The long-term benefits of injury prevention, improved mobility, chronic condition management, better posture, and enhanced mental health make it a worthwhile investment. The personalized, convenient, and comprehensive care provided by concierge physical therapy ensures that you receive the highest quality of care tailored specifically to your needs. By making your health a priority, you are taking a proactive step towards a healthier, happier, and more fulfilling life.",
      },
      {
        type: "p",
        text: "If you are considering concierge physical therapy, take the time to explore the options available to you and consult with a qualified physical therapist to discuss how this personalized approach can benefit you.",
      },
      {
        type: "quote",
        text: "Investing in your health is one of the most important decisions you can make, and the rewards are well worth the investment.",
      },
    ],
  },
  {
    slug: "how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions",
    title:
      "How to Maintain Optimal Health and Wellness Between Physical Therapy Sessions",
    subtitle:
      "Practical Advice to Enhance Your Healing Journey Outside the Therapy Room",
    excerpt:
      "Practical advice to enhance your healing journey outside the therapy room — what to do in the days between appointments.",
    date: "August 15, 2024",
    isoDate: "2024-08-15",
    category: "Wellness",
    author: "Dr. Orlando Walters",
    readingMinutes: 6,
    sourceUrl: `${SITE}/how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions`,
    body: null,
  },
  {
    slug: "the-benefits-of-concierge-physical-therapy-for-busy-professionals",
    title: "The Benefits of Concierge Physical Therapy for Busy Professionals",
    subtitle: "How do you add health practices to your schedule?",
    excerpt:
      "How do you add health practices to an already full schedule? A look at concierge physical therapy for people who cannot build their week around a clinic.",
    date: "August 6, 2024",
    isoDate: "2024-08-06",
    category: "Concierge Care",
    author: "Dr. Orlando Walters",
    readingMinutes: 6,
    sourceUrl: `${SITE}/the-benefits-of-concierge-physical-therapy-for-busy-professionals`,
    body: null,
  },
  {
    slug: "causes-of-lower-back-pain-and-sciatica-part-1",
    title: "Causes of Lower Back Pain and Sciatica Part 1",
    excerpt:
      "Part one of a two-part look at what sits behind lower back pain and sciatica.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Back & Sciatica",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/causes-of-lower-back-pain-and-sciatica-part-1`,
    body: null,
  },
  {
    slug: "how-to-handle-lower-back-pain-sciatica",
    title: "How to Handle Lower Back Pain & Sciatica",
    excerpt:
      "What to do about lower back pain and sciatica once you understand where it is coming from.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Back & Sciatica",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/how-to-handle-lower-back-pain-sciatica`,
    body: null,
  },
  {
    slug: "know-your-pain-4-common-causes-of-knee-pain-part-1",
    title: "Know Your Pain: 4 Common Causes of Knee Pain Part 1",
    excerpt:
      "The knee problems that come through the door most often, and what is actually going on underneath them.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Knee",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/know-your-pain-4-common-causes-of-knee-pain-part-1`,
    body: null,
  },
  {
    slug: "know-your-pain-4-common-causes-of-knee-pain-part-2",
    title: "Know Your Pain: 4 Common Causes of Knee Pain Part 2",
    excerpt: "Part two of the look at common causes of knee pain.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Knee",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/know-your-pain-4-common-causes-of-knee-pain-part-2`,
    body: null,
  },
  {
    slug: "strengthen-a-weak-core-at-home-5-simple-exercises",
    title: "Strengthen a Weak Core at Home: 5 Simple Exercises",
    excerpt:
      "Five simple exercises you can do just about anywhere. All you need is a little knowledge and a little effort.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Core & Exercise",
    author: "Dr. Orlando Walters",
    readingMinutes: 9,
    sourceUrl: `${SITE}/strengthen-a-weak-core-at-home-5-simple-exercises`,
    body: [
      {
        type: "p",
        text: "Hello everyone! How you guys doing again? It's me, Dr. Orlando Walters, doctor of physical therapy. Today we're gonna show you five simple exercises to help strengthen a weak core at home.",
      },
      {
        type: "p",
        text: "Now we're using this beautiful scenic ground just to let you know that you can do these simple exercises just about any and everywhere. The only thing that you really need is just a little bit of knowledge and a little bit of effort.",
      },
      {
        type: "p",
        text: "So stick around, stay tuned, we're gonna show you the stuff that you're gonna need and we're gonna get into it to help you with your back pain.",
      },
      { type: "h2", text: "Exercise 1: 3 Step Core Contraction" },
      {
        type: "p",
        text: "Ok so here's what we're gonna do right now. The first step is the 3 step core contraction. When we're performing the 3 step core contraction, we want to think in our minds that we're creating a foundation from which to build everything.",
      },
      {
        type: "p",
        text: "So the first step is the belly button. What I want you guys to keep in mind is, you're taking your belly button and pushing it all the way down to your spine.",
      },
      {
        type: "quote",
        text: "Keep in mind that you always want to keep breathing. DO NOT HOLD YOUR BREATH. Push that belly button down and breathe.",
      },
      {
        type: "p",
        text: "The next step is while you're holding that belly button down, glide that belly button up onto the rib cage keeping it as tight as possible.",
      },
      {
        type: "p",
        text: "If you're doing this correctly you're probably going to feel a slight pull in the lower back region. If you feel that you know you're doing it right.",
      },
      {
        type: "p",
        text: "The third step is you're gonna put a slight pelvic tilt in your lower back. The purpose of that is to get a full contraction of the core. What we do when we perform these three steps is we get contractions of all four of the abdominal muscles.",
      },
      { type: "h2", text: "Exercise 2: Hip Bridge" },
      {
        type: "p",
        text: "What we're gonna start off with is the foundation which was the 3 step core contraction. Always maintain the abdominal contraction.",
      },
      {
        type: "p",
        text: "Next bend your knees and get into the core contraction. In order to maximize the core, we're gonna introduce the lower extremities.",
      },
      {
        type: "p",
        text: "Very gently try to raise your butt off the mat (or floor) and do 3 sets of 10 repetitions of these hip raises. Make sure you really feel those muscles in the back. And make sure you're breathing!",
      },
      {
        type: "p",
        text: "While you're doing this, keep in mind to keep that core as tight as possible. We want to make sure you're getting as full and complete a contraction as possible.",
      },
      { type: "h2", text: "Exercise 3: Hip Abduction" },
      {
        type: "p",
        text: "What we're gonna do now is focus on hip abduction. In order to perform this you're gonna need something that creates a little bit of resistance. In this case we're gonna use bands.",
      },
      {
        type: "p",
        text: "Put the bands around your legs somewhere around the knees. Just in case you don't have bands, you can use something as simple as your belt, a towel, or a sheet. Something to wrap around the legs to give you a little resistance.",
      },
      {
        type: "p",
        text: "When you do that it activates all the muscles in the hips and the muscles in the abdomen and lower back.",
      },
      {
        type: "p",
        text: "Start off with our foundation, the core contraction. Belly button down close to the spine and up over the rib cage. While you're holding that nice and tight, and remembering to breathe, open the knees. You should feel activation of all the muscles in your core as well as your lower extremities.",
      },
      {
        type: "p",
        text: "Just like before, we're going to do 3 sets of 10 reps. Nice and easy. While you're doing this, focus on the muscles in the core. That's the most important part.",
      },
      { type: "h2", text: "Exercise 4: Hip Bridge and Squeeze" },
      {
        type: "p",
        text: "For our 4th exercise to strengthen a weak core, what we're gonna do is find an external device. I'm using this ball but it can be something as simple as a cushion, a pillow, or maybe a towel rolled up.",
      },
      {
        type: "p",
        text: "All you want is a little resistance so that you can start engaging those core muscles. Start off with your strong core contraction from exercise one.",
      },
      {
        type: "p",
        text: "Next take the ball, or other object, and put it between the knees. You're going to squeeze the ball to activate those core muscles. You should feel this in the lower back, glutes, pelvis, and abdominals.",
      },
      {
        type: "p",
        text: "Squeeze the object and hold it for a 5 second count. Squeeze, 5, 4, 3, 2, 1, release. Repeat for 3 sets of 10 repetitions.",
      },
      {
        type: "p",
        text: "When you find this easy, we'll add some spice to it. Raise the hips like our hip bridge and continue squeezing the ball for the 5 count. This looks simple, but it's really activating your muscles. Do the same thing as before, 3 sets of 10 repetitions.",
      },
      { type: "h2", text: "Exercise 5: Baby Steps" },
      {
        type: "p",
        text: "Our 5th and final simple exercise to help strengthen a weak core! Start off with your core contraction foundation. Belly button down and up, and slight pelvis tilt.",
      },
      {
        type: "p",
        text: "Bend both knees while maintaining that core contraction as strong and firm as possible. Take one foot, raise it, and move it back just an inch or two.",
      },
      {
        type: "p",
        text: "This exercise focuses on small movements that may have a high degree of difficulty for some individuals. The magic happens when you do this movement while keeping your core muscles contracted.",
      },
      {
        type: "p",
        text: "Repeat the action with your other foot. Only move as much as you can with the core contracted. If you're doing this right you're going to start getting fatigued and sweating.",
      },
      {
        type: "p",
        text: "Someone on the outside might not think you're doing anything at all. Don't worry about it. Repeat the movement for 3 sets of 10 reps, alternating your feet. As this starts to get easier, increase the distance that you're moving your foot. From 1 inch to 2, 3, etc.",
      },
      {
        type: "p",
        text: "That's it! If you have any questions be sure to leave them below or reach out to me on Facebook and Instagram!",
      },
    ],
  },
  {
    slug: "4-ways-to-avoid-core-muscle-injury",
    title: "4 Ways to Avoid Core Muscle Injury",
    excerpt: "Four ways to keep the core strong and avoid injuring it in the first place.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Core & Exercise",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    body: null,
  },
  {
    slug: "what-happens-when-you-have-a-weak-core",
    title: "What Happens When You Have A Weak Core",
    excerpt:
      "What a weak core actually does to the rest of the body, and why it so often shows up as back pain.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Core & Exercise",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/what-happens-when-you-have-a-weak-core`,
    body: null,
  },
  {
    slug: "why-is-physical-therapy-good-for-neck-pain",
    title: "Why is Physical Therapy good for Neck pain?",
    excerpt:
      "How physical therapy compares with the alternatives when it comes to treating neck pain.",
    date: "May 15, 2024",
    isoDate: "2024-05-15",
    category: "Neck",
    author: "Dr. Orlando Walters",
    readingMinutes: 5,
    sourceUrl: `${SITE}/why-is-physical-therapy-good-for-neck-pain`,
    body: null,
  },
];

export const getPost = (slug: string) => POSTS.find((p) => p.slug === slug);

export const relatedPosts = (slug: string, limit = 3) => {
  const post = getPost(slug);
  if (!post) return POSTS.slice(0, limit);
  const sameCategory = POSTS.filter(
    (p) => p.slug !== slug && p.category === post.category,
  );
  const rest = POSTS.filter(
    (p) => p.slug !== slug && p.category !== post.category,
  );
  return [...sameCategory, ...rest].slice(0, limit);
};
