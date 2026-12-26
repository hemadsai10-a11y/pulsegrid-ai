export const TERMS = {
  anpr: {
    title: "ANPR (Automatic Number Plate Recognition)",
    plain: "Cameras that automatically read vehicle number plates.",
  },
  trajectory: {
    title: "Trajectory Tracking",
    plain: "Tracing a car's path across multiple city junctions.",
  },
  bolo: {
    title: "BOLO Alert",
    plain: "Be On The Lookout. An instant police alert for stolen vehicles.",
  },
  watchlist: {
    title: "BOLO Watchlist",
    plain: "The list of stolen vehicles that every camera is told to look out for.",
  },
  fastag: {
    title: "FASTag",
    plain: "A prepaid digital tag on a vehicle. It pays tolls and fines straight from a linked wallet, with no cash.",
  },
  wallet: {
    title: "FASTag Wallet",
    plain: "The prepaid money linked to your vehicle. Fines are taken from here.",
  },
  autodebit: {
    title: "FASTag Auto-Debit",
    plain: "Instant fine deduction from the owner's linked digital wallet.",
  },
  echallan: {
    title: "e-Challan",
    plain: "An electronic traffic fine. No paper ticket and no police stop needed.",
  },
  flagged: {
    title: "Flagged Challan",
    plain: "A fine that could not be auto-debited, for example because the wallet is too low or auto-debit is switched off. It waits for manual payment.",
  },
  speed: {
    title: "Speed = Distance / Time",
    plain: "Two cameras know how far apart they are and when a car passed each one. Dividing distance by time tells us how fast it travelled.",
  },
  limit: {
    title: "Speed Limit",
    plain: "The fastest legal speed on a road stretch. This demo uses 60 km/h on OMR.",
  },
  junction: {
    title: "Junction Camera",
    plain: "An ANPR camera fixed at a road junction. PulseGrid AI has six along OMR, Chennai.",
  },
  congestion: {
    title: "Congestion Colours",
    plain: "Green means traffic is flowing, amber means busy, red means heavy traffic on that stretch of road.",
  },
  confidence: {
    title: "Confidence Score",
    plain: "How sure the AI is that it read the plate correctly. 90% means very sure.",
  },
  ocr: {
    title: "OCR (Optical Character Recognition)",
    plain: "Software that reads letters and numbers out of a picture.",
  },
  livefeed: {
    title: "Live Feed (WebSocket)",
    plain: "An always-open connection, so new events appear on screen instantly without refreshing the page.",
  },
  predicted: {
    title: "Predicted Next Junction",
    plain: "Where a tracked car will probably appear next, based on the direction it is travelling.",
  },
  peak: {
    title: "Peak Hour",
    plain: "The busiest hour of the day for traffic, usually the morning and evening rush.",
  },
  roles: {
    title: "User Roles",
    plain: "Police Command watches the live city, the Planner studies traffic patterns, and the Owner manages their own vehicle wallet.",
  },
};
