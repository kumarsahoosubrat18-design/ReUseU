export type ExchangeMode = "Sale" | "Free" | "Lend" | "Exchange";

export type Listing = {
  id: string;
  title: string;
  category: string;
  condition: string;
  mode: ExchangeMode;
  price?: number;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  description: string;
  owner: string;
  availability: string;
};

export type WantedPost = {
  id: string;
  title: string;
  category: string;
  details: string;
  mode: string;
};

export type DemoRequest = {
  id: string;
  listingId: string;
  status: "Waiting for a reply" | "Accepted" | "Declined" | "Cancelled";
  direction: "Sent" | "Received";
  message?: string;
};

export type Notice = {
  id: string;
  title: string;
  description: string;
  read: boolean;
};
