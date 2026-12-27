// Fictional demo data. All people, organisations, ratings and reviews are invented.
// Prices are illustrative, in USD.

export type SportId = "powerlifting" | "cricket" | "badminton" | "yoga" | "tennis";

export type Sport = { id: SportId; name: string; status: "live" | "soon"; blurb: string };

export const SPORTS: Sport[] = [
  { id: "powerlifting", name: "Powerlifting", status: "live", blurb: "Squat analysis live today: depth, knee and hip angles, torso lean, rep count." },
  { id: "cricket", name: "Cricket", status: "soon", blurb: "Batting stance and bowling action support for coaches." },
  { id: "badminton", name: "Badminton", status: "soon", blurb: "Footwork and stroke preparation cues." },
  { id: "yoga", name: "Yoga", status: "soon", blurb: "Pose alignment hints during guided sessions." },
  { id: "tennis", name: "Tennis", status: "soon", blurb: "Serve and groundstroke preparation cues." },
];

export const sportName = (id: SportId) => SPORTS.find((s) => s.id === id)?.name ?? id;

export type Review = { author: string; rating: number; text: string };

export type Coach = {
  id: string;
  name: string;
  initials: string;
  sport: SportId;
  headline: string;
  city: string;
  country: string;
  timezone: string;
  years: number;
  rating: number;
  reviewCount: number;
  price30: number;
  price60: number;
  languages: string[];
  specialties: string[];
  bio: string;
  reviews: Review[];
};

export const COACHES: Coach[] = [
  {
    id: "marcus-hale", name: "Marcus Hale", initials: "MH", sport: "powerlifting",
    headline: "Strength coach for first-time lifters and masters athletes",
    city: "Austin", country: "USA", timezone: "US Central", years: 9, rating: 4.9, reviewCount: 41,
    price30: 30, price60: 50, languages: ["English"],
    specialties: ["Squat technique", "Beginner programming", "Masters lifters"],
    bio: "Marcus coaches lifters who want clean, repeatable technique before they chase heavier weights. Sessions focus on one lift at a time, with clear cues you can take into your next training day.",
    reviews: [
      { author: "J. P.", rating: 5, text: "Fixed my squat depth in two sessions. Clear and patient." },
      { author: "R. S.", rating: 5, text: "Great cues, and the rep report made it easy to see what changed." },
    ],
  },
  {
    id: "sofia-lindqvist", name: "Sofia Lindqvist", initials: "SL", sport: "powerlifting",
    headline: "Competition prep and technique for intermediate lifters",
    city: "Stockholm", country: "Sweden", timezone: "Central European", years: 7, rating: 4.8, reviewCount: 29,
    price30: 32, price60: 55, languages: ["English", "Swedish"],
    specialties: ["Competition prep", "Squat and deadlift", "Women in strength"],
    bio: "Sofia works with intermediate lifters preparing for their first meet. She pairs live technique work with simple weekly targets.",
    reviews: [
      { author: "A. K.", rating: 5, text: "Very structured. I knew exactly what to work on." },
      { author: "M. L.", rating: 4, text: "Helpful feedback on bracing and depth." },
    ],
  },
  {
    id: "daniel-oconnor", name: "Daniel O'Connor", initials: "DO", sport: "cricket",
    headline: "Batting technique for club and school players",
    city: "Melbourne", country: "Australia", timezone: "AEDT", years: 11, rating: 4.9, reviewCount: 52,
    price30: 35, price60: 60, languages: ["English"],
    specialties: ["Batting stance", "Front-foot play", "Junior players"],
    bio: "Daniel has coached club and school cricketers for over a decade. His sessions break batting down into stance, trigger movement and shot selection.",
    reviews: [
      { author: "T. W.", rating: 5, text: "My son's footwork improved a lot over the term." },
      { author: "N. B.", rating: 5, text: "Knows how to explain technique simply." },
    ],
  },
  {
    id: "amelia-clarke", name: "Amelia Clarke", initials: "AC", sport: "tennis",
    headline: "Serve and groundstrokes for adult improvers",
    city: "Manchester", country: "UK", timezone: "GMT", years: 8, rating: 4.7, reviewCount: 23,
    price30: 30, price60: 52, languages: ["English", "French"],
    specialties: ["Serve mechanics", "Adult improvers", "Match tactics"],
    bio: "Amelia helps adult players build a reliable serve and consistent groundstrokes, with short drills between sessions.",
    reviews: [
      { author: "C. H.", rating: 5, text: "Finally have a second serve I trust." },
      { author: "D. F.", rating: 4, text: "Good drills, friendly and focused." },
    ],
  },
  {
    id: "lucas-tan", name: "Lucas Tan", initials: "LT", sport: "badminton",
    headline: "Footwork and doubles play for club players",
    city: "Sydney", country: "Australia", timezone: "AEDT", years: 6, rating: 4.8, reviewCount: 18,
    price30: 28, price60: 48, languages: ["English", "Mandarin"],
    specialties: ["Footwork", "Doubles rotation", "Smash technique"],
    bio: "Lucas coaches club players who want faster court coverage and better doubles positioning.",
    reviews: [
      { author: "S. Y.", rating: 5, text: "Footwork drills made a big difference in two weeks." },
      { author: "E. M.", rating: 5, text: "Clear explanations of doubles rotation." },
    ],
  },
  {
    id: "elena-rossi", name: "Elena Rossi", initials: "ER", sport: "yoga",
    headline: "Mobility-focused yoga for athletes and desk workers",
    city: "Milan", country: "Italy", timezone: "Central European", years: 10, rating: 4.9, reviewCount: 37,
    price30: 25, price60: 40, languages: ["English", "Italian"],
    specialties: ["Mobility", "Recovery", "Corporate groups"],
    bio: "Elena designs short mobility sessions for athletes and teams who sit for long hours. She also runs group classes for workplaces.",
    reviews: [
      { author: "G. R.", rating: 5, text: "My hips and lower back feel much better." },
      { author: "L. V.", rating: 5, text: "Our team loves the weekly group class." },
    ],
  },
];

export const getCoach = (id: string) => COACHES.find((c) => c.id === id);

/** Demo athlete profile (played by a teammate). */
export const DEMO_ATHLETE = { id: "sam-taylor", name: "Sam Taylor", initials: "ST", sport: "powerlifting" as SportId, coachId: "marcus-hale" };

/** Bookable slots for the next 3 days, generated from the current date so the demo always looks current. */
export function upcomingSlots(coachId: string, now = new Date()): { day: string; iso: string; label: string }[] {
  const seed = coachId.length;
  const hours = [[8, 12, 17], [9, 13, 18], [7, 11, 19]];
  const out: { day: string; iso: string; label: string }[] = [];
  for (let d = 1; d <= 3; d++) {
    const date = new Date(now);
    date.setDate(now.getDate() + d);
    for (const h of hours[(seed + d) % 3]) {
      const s = new Date(date);
      s.setHours(h, 0, 0, 0);
      out.push({
        day: s.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        iso: s.toISOString(),
        label: s.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      });
    }
  }
  return out;
}

export const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
