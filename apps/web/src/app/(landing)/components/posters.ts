export type Poster = {
  id: string;
  name: string;
  genre: string;
  rating: string;
  year: string;
  runtime: string;
  /** Tailwind background utility (arbitrary gradient) used as placeholder art. */
  art: string;
};

export const POSTERS: Poster[] = [
  {
    id: "neon-harbor",
    name: "Neon Harbor",
    genre: "Sci-Fi Thriller",
    rating: "8.4",
    year: "2025",
    runtime: "2h 04m",
    art: "bg-[radial-gradient(120%_90%_at_30%_20%,#3b4a8f,#10142e_70%)]",
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    genre: "Romance",
    rating: "7.9",
    year: "2024",
    runtime: "1h 48m",
    art: "bg-[radial-gradient(120%_90%_at_70%_25%,#7a4a2c,#1a0f14_72%)]",
  },
  {
    id: "the-last-orbit",
    name: "The Last Orbit",
    genre: "Adventure",
    rating: "8.7",
    year: "2025",
    runtime: "2h 18m",
    art: "bg-[radial-gradient(120%_100%_at_40%_10%,#2f6a63,#08131a_72%)]",
  },
  {
    id: "velvet-static",
    name: "Velvet Static",
    genre: "Mystery",
    rating: "8.1",
    year: "2023",
    runtime: "1h 57m",
    art: "bg-[radial-gradient(120%_90%_at_60%_20%,#6b2f52,#140a18_72%)]",
  },
  {
    id: "paper-tigers",
    name: "Paper Tigers",
    genre: "Drama",
    rating: "7.6",
    year: "2024",
    runtime: "2h 02m",
    art: "bg-[radial-gradient(120%_90%_at_35%_15%,#4a5aa0,#0b1030_72%)]",
  },
];
