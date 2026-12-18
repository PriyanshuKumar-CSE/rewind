import type { MetadataRoute } from "next";

/** Lets students add Rewind to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rewind",
    short_name: "Rewind",
    description:
      "Your notes, past papers and syllabus in one place, with a study plan for your exams.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#fafbfc",
    theme_color: "#fafbfc",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
