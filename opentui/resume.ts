/**
 * Resume content. Everything the TUI and the static glass paint
 * comes from this object (glass duplicates it in web/public/resume.js).
 */
export const resume = {
  name: "Cai Xin (BonHiver)",
  title: "Director of R&D",
  contact: {
    email: "Lemon_Rum@outlook.com",
    phone: "15850104586",
    github: "github.com/CrzMarvin",
  },
  overview: [
    "Aesthetic-driven Director of R&D at DCS.",
    "I earn abstractions: Unix-small parts,",
    "self-hosted infra, multi-agent systems.",
  ],
  experience: [
    {
      period: "2025-now",
      org: "DCS · 神州云服",
      desc: "Hotel NMS + HotelOS. Edge, identity, vendor clouds.",
    },
  ],
  projects: [
    { name: "pulsar   ", desc: "~1k-node hotel edge; agent rewritten in Go" },
    { name: "HotelOS  ", desc: "multi-agent ops for the hotel floor" },
    { name: "dcs-mono ", desc: "agentic template: docs as the interface" },
    { name: "pinecone ", desc: "home voice AI, local VAD/ASR + cloud TTS" },
  ],
  skills: ["Go", "TypeScript", "Bun", "distributed systems", "multi-agent", "self-hosted infra"],
  hobbies: ["film photography", "Bon Iver / Fleet Foxes", "3D print"],
}
