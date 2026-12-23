import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Indian Foods",
    short_name: "Indian Foods",
    description: "Frozen foods and groceries. Order on WhatsApp.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f6",
    theme_color: "#1f6b4a",
    lang: "en-IN",
    categories: ["food", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
