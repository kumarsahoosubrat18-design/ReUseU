import type { Listing, Notice, WantedPost } from "../types/app";

export const seedListings: Listing[] = [
  {
    id: "organic-chemistry",
    title: "Used study books",
    category: "Textbooks",
    condition: "Good",
    mode: "Sale",
    price: 18,
    image: `${import.meta.env.BASE_URL}images/old-books-01-1920.jpg`,
    imageWidth: 2400,
    imageHeight: 2466,
    imageAlt: "Antique books stacked on a light surface",
    description: "An example book listing showing where an owner can describe wear, included pages, and course relevance.",
    owner: "Verified student",
    availability: "Available",
  },
  {
    id: "scientific-calculator",
    title: "Pocket calculator",
    category: "Calculators",
    condition: "Very good",
    mode: "Sale",
    price: 12,
    image: `${import.meta.env.BASE_URL}images/texas-instruments-longines-symphonette-calculator-1st-versio-1920.jpg`,
    imageWidth: 2977,
    imageHeight: 2845,
    imageAlt: "Cream-colored pocket calculator with grey keys and an orange key",
    description: "An example calculator listing. Confirm the model and operation with the owner before arranging a handoff.",
    owner: "Verified student",
    availability: "Available",
  },
  {
    id: "art-materials-case",
    title: "Art materials case",
    category: "Project materials",
    condition: "Good",
    mode: "Exchange",
    image: `${import.meta.env.BASE_URL}images/suitcase-bw-2025-08-17-14-54-11-1920.jpg`,
    imageWidth: 4000,
    imageHeight: 4000,
    imageAlt: "An open vintage case fitted with brushes and small containers",
    description: "A sturdy case for keeping project supplies together. This example can be exchanged for another useful studio item.",
    owner: "Verified student",
    availability: "Available",
  },
];

export const seedWanted: WantedPost[] = [
  {
    id: "wanted-art-case",
    title: "A case for project materials",
    category: "Project materials",
    details: "Looking for a sturdy way to carry brushes and small supplies.",
    mode: "Exchange or borrow",
  },
  {
    id: "wanted-desk-light",
    title: "Small desk lamp",
    category: "Hostel essentials",
    details: "A compact lamp that fits on a shared-room desk would help.",
    mode: "Buy or exchange",
  },
  {
    id: "wanted-notes",
    title: "Calculus course notes",
    category: "Stationery",
    details: "Printed notes or a textbook from the previous course cohort.",
    mode: "Free or low cost",
  },
];

export const seedNotices: Notice[] = [
  {
    id: "notice-request",
    title: "A request has a new status",
    description: "Your sample request for the scientific calculator is waiting for a reply.",
    read: false,
  },
  {
    id: "notice-match",
    title: "A wanted post may match",
    description: "A project-materials request shares a category with a sample listing.",
    read: false,
  },
  {
    id: "notice-semester",
    title: "Semester Switch is ready",
    description: "See the checklist for passing useful items on to another student.",
    read: true,
  },
];

export const categories = [
  "All items",
  "Textbooks and academic books",
  "Calculators",
  "Electronics",
  "Laboratory equipment",
  "Stationery",
  "Hostel essentials",
  "Project materials",
  "Components and circuit materials",
  "Furniture",
  "Sports equipment",
  "Other",
];
